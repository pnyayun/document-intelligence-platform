import logging
from typing import Iterator, Protocol, Sequence, TypedDict

from ..errors import ServiceUnavailableError

logger = logging.getLogger(__name__)

NOT_FOUND_REPLY = "I couldn't find that in the selected documents."

SYSTEM_PROMPT = (
    "You answer questions using only the numbered passages provided. "
    "Cite the passages that support each statement with their number in square "
    "brackets, for example [2] or [1][3]. Do not use outside knowledge. "
    "Earlier messages in the conversation are context for follow-up questions only. "
    f"If the passages do not contain the answer, reply exactly: {NOT_FOUND_REPLY}"
)


class ChatTurn(TypedDict):
    role: str  # "user" or "assistant"
    content: str


def build_user_prompt(question: str, passages: Sequence[str]) -> str:
    numbered = "\n\n".join(f"[{number}] {text}" for number, text in enumerate(passages, start=1))
    return f"Passages:\n{numbered}\n\nQuestion: {question}"


class AnswerGenerator(Protocol):
    def stream(
        self, question: str, passages: Sequence[str], history: Sequence[ChatTurn] = ()
    ) -> Iterator[str]:
        """Yields the answer in pieces as it is generated."""


class GroqAnswerGenerator:
    def __init__(self, api_key: str | None, model: str, max_tokens: int = 2048):
        self._api_key = api_key
        self._model = model
        self._max_tokens = max_tokens
        self._client = None

    def _get_client(self):
        if not self._api_key:
            raise ServiceUnavailableError("GROQ_API_KEY is not set on the server.")
        if self._client is None:
            from groq import Groq

            self._client = Groq(api_key=self._api_key)
        return self._client

    def stream(
        self, question: str, passages: Sequence[str], history: Sequence[ChatTurn] = ()
    ) -> Iterator[str]:
        from groq import GroqError

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            *({"role": turn["role"], "content": turn["content"]} for turn in history),
            {"role": "user", "content": build_user_prompt(question, passages)},
        ]
        try:
            response = self._get_client().chat.completions.create(
                model=self._model,
                max_tokens=self._max_tokens,
                temperature=0.2,
                messages=messages,
                stream=True,
            )
            for chunk in response:
                delta = chunk.choices[0].delta.content if chunk.choices else None
                if delta:
                    yield delta
        except GroqError as error:
            logger.exception("Groq request failed", exc_info=error)
            raise ServiceUnavailableError(
                "The answer service did not respond. Try again in a moment."
            ) from error
