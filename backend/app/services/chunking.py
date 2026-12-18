from dataclasses import dataclass
from typing import Protocol, Sequence

from .extraction import Segment


@dataclass(frozen=True)
class TextChunk:
    text: str
    token_count: int
    page: int | None = None


class Tokenizer(Protocol):
    def encode(self, text: str) -> list: ...


class Chunker(Protocol):
    def chunk(self, segments: Sequence[Segment]) -> list[TextChunk]: ...


class TokenTextChunker:
    """Splits text into overlapping chunks measured in model tokens.

    It tries the coarsest separator first (paragraphs, then lines, sentences and
    words) and only falls back to a finer one for pieces that are still too long,
    so chunks end on natural boundaries where possible. Splitting happens per
    segment, so a chunk never spans two pages and keeps its page number.
    """

    _SEPARATORS = ("\n\n", "\n", ". ", "! ", "? ", ", ", " ", "")

    def __init__(
        self,
        chunk_size: int = 500,
        chunk_overlap: int = 50,
        encoding: str = "cl100k_base",
        tokenizer: Tokenizer | None = None,
    ):
        if chunk_overlap >= chunk_size:
            raise ValueError("chunk_overlap must be smaller than chunk_size")
        self._chunk_size = chunk_size
        self._chunk_overlap = chunk_overlap
        self._encoding_name = encoding
        self._tokenizer = tokenizer

    def _get_tokenizer(self) -> Tokenizer:
        if self._tokenizer is None:
            # tiktoken downloads its vocabulary on first use, so it is loaded lazily.
            import tiktoken

            self._tokenizer = tiktoken.get_encoding(self._encoding_name)
        return self._tokenizer

    def warm_up(self) -> None:
        self._get_tokenizer()

    def count_tokens(self, text: str) -> int:
        return len(self._get_tokenizer().encode(text))

    def chunk(self, segments: Sequence[Segment]) -> list[TextChunk]:
        chunks = []
        for segment in segments:
            for piece in self._split(segment.text, self._SEPARATORS):
                piece = piece.strip()
                if piece:
                    chunks.append(TextChunk(piece, self.count_tokens(piece), segment.page))
        return chunks

    def _split(self, text: str, separators: Sequence[str]) -> list[str]:
        if self.count_tokens(text) <= self._chunk_size:
            return [text]

        index = next(i for i, sep in enumerate(separators) if sep == "" or sep in text)
        separator, finer = separators[index], separators[index + 1:]
        pieces = text.split(separator) if separator else list(text)

        chunks: list[str] = []
        fitting: list[str] = []
        for piece in pieces:
            if self.count_tokens(piece) <= self._chunk_size:
                fitting.append(piece)
                continue
            chunks.extend(self._merge(fitting, separator))
            fitting = []
            chunks.extend(self._split(piece, finer) if finer else [piece])
        chunks.extend(self._merge(fitting, separator))
        return chunks

    def _merge(self, pieces: list[str], separator: str) -> list[str]:
        """Packs small pieces into chunks, carrying the last few into the next one as overlap."""
        separator_tokens = self.count_tokens(separator) if separator else 0
        chunks: list[str] = []
        window: list[tuple[str, int]] = []
        total = 0

        for piece in pieces:
            size = self.count_tokens(piece)
            joiner = separator_tokens if window else 0
            if window and total + joiner + size > self._chunk_size:
                chunks.append(separator.join(text for text, _ in window))
                while window and (
                    total > self._chunk_overlap or total + separator_tokens + size > self._chunk_size
                ):
                    _, dropped = window.pop(0)
                    total -= dropped + (separator_tokens if window else 0)
                joiner = separator_tokens if window else 0
            window.append((piece, size))
            total += joiner + size

        if window:
            chunks.append(separator.join(text for text, _ in window))
        return chunks
