import uuid
from dataclasses import asdict, dataclass

from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import Document, QueryRecord
from .embeddings import Embedder
from .llm import AnswerGenerator
from .vector_store import VectorStore

MAX_QUESTION_LENGTH = 2000


@dataclass(frozen=True)
class Source:
    number: int
    chunk_id: str | None
    document_id: str
    document_name: str
    page: int | None
    text: str
    score: float


class QuestionAnsweringService:
    """Retrieves the passages most similar to a question and answers from them."""

    def __init__(
        self,
        embedder: Embedder,
        vector_store: VectorStore,
        generator: AnswerGenerator,
        top_k: int = 5,
    ):
        self._embedder = embedder
        self._vector_store = vector_store
        self._generator = generator
        self._top_k = top_k

    def ask(self, question: str, document_id: uuid.UUID | None = None) -> QueryRecord:
        question = (question or "").strip()
        if not question:
            raise ValidationError("Type a question first.")
        if len(question) > MAX_QUESTION_LENGTH:
            raise ValidationError(f"Questions can be up to {MAX_QUESTION_LENGTH} characters.")
        if document_id and db.session.get(Document, document_id) is None:
            raise NotFoundError("That document no longer exists.")

        sources = self._retrieve(question, document_id)
        if not sources:
            raise NotFoundError("There's nothing to search yet. Upload a document first.")

        answer = self._generator.generate(question, [source.text for source in sources])

        record = QueryRecord(
            document_id=document_id,
            question=question,
            answer=answer,
            chunks_used=[asdict(source) for source in sources],
        )
        db.session.add(record)
        db.session.commit()
        return record

    def _retrieve(self, question: str, document_id: uuid.UUID | None) -> list[Source]:
        [vector] = self._embedder.embed([question])
        hits = self._vector_store.search(
            vector, self._top_k, str(document_id) if document_id else None
        )

        names = self._document_names({hit.payload.get("document_id") for hit in hits})
        # Hits whose document is gone (vectors left behind by an older version that
        # didn't clean up on delete) are skipped rather than cited.
        live_hits = [hit for hit in hits if hit.payload.get("document_id") in names]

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
            for number, hit in enumerate(live_hits, start=1)
        ]

    @staticmethod
    def _document_names(document_ids: set) -> dict[str, str]:
        ids = []
        for value in document_ids:
            try:
                ids.append(uuid.UUID(str(value)))
            except ValueError:
                continue
        if not ids:
            return {}
        rows = db.session.execute(
            db.select(Document.id, Document.filename).where(Document.id.in_(ids))
        )
        return {str(row.id): row.filename for row in rows}
