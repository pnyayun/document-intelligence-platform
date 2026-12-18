import logging
import time
import uuid
from dataclasses import asdict, dataclass
from typing import Iterator

from ..errors import AppError, NotFoundError, ValidationError
from ..extensions import db
from ..models import Conversation, Document, Message, utcnow
from .activity import ActivityLog, ActivityType
from .embeddings import Embedder
from .llm import AnswerGenerator, ChatTurn
from .vector_store import VectorStore

logger = logging.getLogger(__name__)

MAX_QUESTION_LENGTH = 2000
TITLE_LENGTH = 60


@dataclass(frozen=True)
class Source:
    number: int
    chunk_id: str | None
    document_id: str
    document_name: str
    page: int | None
    text: str
    score: float


class PendingReply:
    """A validated question whose answer is produced lazily as a stream of events.

    Events are dicts with a "type" of "sources", "token", "done" or "error".
    """

    def __init__(self, service: "ChatService", conversation: Conversation, question: Message):
        # Only ids are kept: the stream runs after the request's database session has
        # been closed, so the objects loaded during the request are detached by then.
        self._service = service
        self._conversation_id = conversation.id
        self._question_id = question.id

    def events(self) -> Iterator[dict]:
        try:
            conversation = db.session.get(Conversation, self._conversation_id)
            question = db.session.get(Message, self._question_id)
            if conversation is None or question is None:
                raise NotFoundError("This chat no longer exists.")
            yield from self._service._answer(conversation, question)
        except AppError as error:
            db.session.rollback()
            yield {"type": "error", "message": error.message}
        except Exception:
            db.session.rollback()
            logger.exception("Answer stream failed")
            yield {"type": "error", "message": "Something went wrong while answering. Try again."}


class ChatService:
    def __init__(
        self,
        embedder: Embedder,
        vector_store: VectorStore,
        generator: AnswerGenerator,
        activity: ActivityLog,
        top_k: int = 5,
        history_limit: int = 6,
    ):
        self._embedder = embedder
        self._vector_store = vector_store
        self._generator = generator
        self._activity = activity
        self._top_k = top_k
        self._history_limit = history_limit

    def start(self, user_id: uuid.UUID, document_id=None, collection_id=None) -> Conversation:
        conversation = Conversation(
            user_id=user_id, document_id=document_id, collection_id=collection_id, title="New chat"
        )
        db.session.add(conversation)
        db.session.commit()
        return conversation

    def ask(self, conversation: Conversation, content: str) -> PendingReply:
        """Validates and stores the question. Errors here are raised before any streaming starts."""
        content = (content or "").strip()
        if not content:
            raise ValidationError("Type a question first.")
        if len(content) > MAX_QUESTION_LENGTH:
            raise ValidationError(f"Questions can be up to {MAX_QUESTION_LENGTH} characters.")
        if not self._scope_document_ids(conversation):
            raise NotFoundError("There's nothing to search yet. Upload a document first.")

        question = Message(conversation_id=conversation.id, role=Message.ROLE_USER, content=content)
        db.session.add(question)
        if conversation.title == "New chat":
            conversation.title = content if len(content) <= TITLE_LENGTH else content[: TITLE_LENGTH - 1] + "…"
        conversation.updated_at = utcnow()
        db.session.commit()
        return PendingReply(self, conversation, question)

    def rate(self, message: Message, value: int) -> Message:
        if value not in (-1, 0, 1) or message.role != Message.ROLE_ASSISTANT:
            raise ValidationError("Rate an answer with 1, -1 or 0.")
        message.feedback = value or None
        if value:
            self._activity.record(
                message.conversation.user_id, ActivityType.ANSWER_RATED,
                conversation_id=str(message.conversation_id), value=value,
            )
        db.session.commit()
        return message

    def _answer(self, conversation: Conversation, question: Message) -> Iterator[dict]:
        started = time.monotonic()
        history = self._history(conversation, before=question)

        sources = self._retrieve(conversation, question.content, history)
        yield {"type": "sources", "sources": [asdict(source) for source in sources]}
        if not sources:
            raise NotFoundError("No passages in the selected documents match this question.")

        parts = []
        for piece in self._generator.stream(question.content, [s.text for s in sources], history):
            parts.append(piece)
            yield {"type": "token", "text": piece}

        latency_ms = int((time.monotonic() - started) * 1000)
        answer = Message(
            conversation_id=conversation.id,
            role=Message.ROLE_ASSISTANT,
            content="".join(parts).strip(),
            sources=[asdict(source) for source in sources],
            latency_ms=latency_ms,
        )
        db.session.add(answer)
        conversation.updated_at = utcnow()
        self._activity.record(
            conversation.user_id, ActivityType.QUESTION_ASKED,
            conversation_id=str(conversation.id), latency_ms=latency_ms, sources=len(sources),
        )
        db.session.commit()
        yield {"type": "done", "message": answer.to_dict(), "conversation": conversation.to_dict()}

    def _history(self, conversation: Conversation, before: Message) -> list[ChatTurn]:
        earlier = [m for m in conversation.messages if m.id != before.id and m.content]
        return [{"role": m.role, "content": m.content} for m in earlier[-self._history_limit:]]

    def _scope_document_ids(self, conversation: Conversation) -> list[str]:
        query = db.select(Document.id).where(Document.user_id == conversation.user_id)
        if conversation.document_id:
            query = query.where(Document.id == conversation.document_id)
        elif conversation.collection_id:
            query = query.where(Document.collection_id == conversation.collection_id)
        return [str(document_id) for document_id in db.session.scalars(query)]

    def _retrieve(self, conversation: Conversation, question: str, history: list[ChatTurn]) -> list[Source]:
        # A follow-up like "what about the second one?" means little on its own,
        # so the previous question is included in the search text.
        previous = next((t["content"] for t in reversed(history) if t["role"] == Message.ROLE_USER), "")
        search_text = f"{previous}\n{question}" if previous else question

        document_ids = self._scope_document_ids(conversation)
        [vector] = self._embedder.embed([search_text])
        hits = self._vector_store.search(vector, self._top_k, document_ids)

        names = dict(
            db.session.execute(
                db.select(Document.id, Document.filename).where(
                    Document.id.in_([uuid.UUID(d) for d in document_ids])
                )
            ).all()
        )
        names = {str(key): value for key, value in names.items()}
        # Vectors whose document is gone (left behind by an older version that
        # didn't clean up on delete) are skipped rather than cited.
        live = [hit for hit in hits if hit.payload.get("document_id") in names]
        return [
            Source(
                number=number,
                chunk_id=hit.payload.get("chunk_id"),
                document_id=hit.payload["document_id"],
                document_name=names[hit.payload["document_id"]],
                page=hit.payload.get("page"),
                text=hit.payload.get("text", ""),
                score=round(hit.score, 4),
            )
            for number, hit in enumerate(live, start=1)
        ]
