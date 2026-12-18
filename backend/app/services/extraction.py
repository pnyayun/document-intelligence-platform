"""Text extraction from uploaded files.

Each file format has its own extractor class. Supporting a new format means writing
one class and registering it in `default_registry()`; nothing else changes.
"""

from dataclasses import dataclass
from pathlib import Path
from typing import Protocol


@dataclass(frozen=True)
class Segment:
    """A run of text and the page or slide it came from, when the format has pages."""

    text: str
    page: int | None = None


@dataclass(frozen=True)
class ExtractedDocument:
    segments: list[Segment]
    page_count: int | None = None

    @property
    def text(self) -> str:
        return "\n\n".join(segment.text for segment in self.segments)


class TextExtractor(Protocol):
    def extract(self, path: Path) -> ExtractedDocument: ...


def _single_segment(text: str) -> ExtractedDocument:
    text = text.strip()
    return ExtractedDocument(segments=[Segment(text)] if text else [])


def _read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="ignore")


class PdfExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        import fitz  # PyMuPDF

        with fitz.open(path) as pdf:
            segments = [
                Segment(text, page=number)
                for number, page in enumerate(pdf, start=1)
                if (text := page.get_text().strip())
            ]
            return ExtractedDocument(segments=segments, page_count=len(pdf))


class DocxExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        from docx import Document

        doc = Document(path)
        lines = [p.text for p in doc.paragraphs if p.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                cells = [cell.text.strip() for cell in row.cells]
                if any(cells):
                    lines.append(" | ".join(cells))
        return _single_segment("\n".join(lines))


class PlainTextExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        return _single_segment(_read_text(path))


class RtfExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        from striprtf.striprtf import rtf_to_text

        return _single_segment(rtf_to_text(_read_text(path)))


class PptxExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        from pptx import Presentation

        presentation = Presentation(path)
        segments = []
        for number, slide in enumerate(presentation.slides, start=1):
            texts = [
                shape.text.strip()
                for shape in slide.shapes
                if getattr(shape, "has_text_frame", False) and shape.text.strip()
            ]
            if texts:
                segments.append(Segment("\n".join(texts), page=number))
        return ExtractedDocument(segments=segments, page_count=len(presentation.slides))


class XlsxExtractor:
    def extract(self, path: Path) -> ExtractedDocument:
        import openpyxl

        workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
        try:
            segments = []
            for sheet in workbook.worksheets:
                rows = [
                    " | ".join(str(cell) for cell in row if cell is not None)
                    for row in sheet.iter_rows(values_only=True)
                ]
                rows = [row for row in rows if row.strip()]
                if rows:
                    segments.append(Segment(f"Sheet: {sheet.title}\n" + "\n".join(rows)))
            return ExtractedDocument(segments=segments)
        finally:
            workbook.close()


class HtmlExtractor:
    _NOISE_TAGS = ["script", "style", "nav", "footer", "noscript"]

    def extract(self, path: Path) -> ExtractedDocument:
        from bs4 import BeautifulSoup

        soup = BeautifulSoup(_read_text(path), "html.parser")
        for tag in soup(self._NOISE_TAGS):
            tag.decompose()
        lines = (line.strip() for line in soup.get_text(separator="\n").splitlines())
        return _single_segment("\n".join(line for line in lines if line))


def file_extension(filename: str) -> str:
    return Path(filename).suffix.lower().lstrip(".")


class ExtractorRegistry:
    """Maps file extensions to extractors."""

    def __init__(self) -> None:
        self._extractors: dict[str, TextExtractor] = {}

    def register(self, extractor: TextExtractor, *extensions: str) -> None:
        for extension in extensions:
            self._extractors[extension.lower()] = extractor

    @property
    def supported_extensions(self) -> list[str]:
        return sorted(self._extractors)

    def is_supported(self, filename: str) -> bool:
        return file_extension(filename) in self._extractors

    def extract(self, path: Path, filename: str) -> ExtractedDocument:
        extension = file_extension(filename)
        extractor = self._extractors.get(extension)
        if extractor is None:
            raise KeyError(extension)
        return extractor.extract(path)


def default_registry() -> ExtractorRegistry:
    registry = ExtractorRegistry()
    registry.register(PdfExtractor(), "pdf")
    registry.register(DocxExtractor(), "docx")
    registry.register(PlainTextExtractor(), "txt", "md", "csv")
    registry.register(RtfExtractor(), "rtf")
    registry.register(PptxExtractor(), "pptx")
    registry.register(XlsxExtractor(), "xlsx")
    registry.register(HtmlExtractor(), "html", "htm")
    return registry
