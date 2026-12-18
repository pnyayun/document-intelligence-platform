import logging
from typing import Protocol, Sequence

from ..errors import ServiceUnavailableError

logger = logging.getLogger(__name__)

NOT_FOUND_REPLY = "I couldn't find that in the selected documents."

SYSTEM_PROMPT = (
    "You answer questions using only the numbered passages provided. "
    "Cite the passages that support each statement with their number in square "
    "brackets, for example [2] or [1][3]. Do not use outside knowledge. "
    f"If the passages do not contain the answer, reply exactly: {NOT_FOUND_REPLY}"
)


def build_user_prompt(question: str, passages: Sequence[str]) -> str:
    numbered = "\n\n".join(f"[{number}] {text}" for number, text in enumerate(passages, start=1))
    return f"Passages:\n{numbered}\n\nQuestion: {question}"


class AnswerGenerator(Protocol):
    def generate(self, question: str, passages: Sequence[str]) -> str: ...


class GroqAnswerGenerator:
    def __init__(self, api_key: str | None, model: str, max_tokens: int = 1024):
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

    def generate(self, question: str, passages: Sequence[str]) -> str:
        from groq import GroqError

        client = self._get_client()
        try:
            response = client.chat.completions.create(
                model=self._model,
                max_tokens=self._max_tokens,
                temperature=0.2,
                messages=[
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": build_user_prompt(question, passages)},
                ],
            )
        except GroqError as error:
            logger.exception("Groq request failed", exc_info=error)
            raise ServiceUnavailableError(
                "The answer service did not respond. Try again in a moment."
            ) from error
        return (response.choices[0].message.content or "").strip()
