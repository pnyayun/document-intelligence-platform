import pytest

from app.services.chunking import TokenTextChunker
from app.services.extraction import Segment, default_registry
from app.services.llm import build_user_prompt


@pytest.fixture
def registry():
    return default_registry()


def test_supported_extensions(registry):
    assert registry.is_supported("report.PDF")
    assert not registry.is_supported("archive.zip")
    assert not registry.is_supported("no_extension")


def test_html_drops_scripts_and_navigation(registry, tmp_path):
    path = tmp_path / "page.html"
    path.write_text("<nav>Menu</nav><p>Body text</p><script>alert(1)</script>", encoding="utf-8")

    assert registry.extract(path, "page.html").text == "Body text"


def test_docx_includes_tables(registry, tmp_path):
    from docx import Document

    path = tmp_path / "doc.docx"
    doc = Document()
    doc.add_paragraph("Intro")
    table = doc.add_table(rows=1, cols=2)
    table.rows[0].cells[0].text = "Key"
    table.rows[0].cells[1].text = "Value"
    doc.save(path)

    assert registry.extract(path, "doc.docx").text == "Intro\nKey | Value"


def test_pdf_keeps_page_numbers(registry, tmp_path):
    import fitz

    path = tmp_path / "two.pdf"
    with fitz.open() as pdf:
        pdf.new_page().insert_text((72, 72), "First page")
        pdf.new_page()
        pdf.new_page().insert_text((72, 72), "Third page")
        pdf.save(str(path))

    extracted = registry.extract(path, "two.pdf")

    assert extracted.page_count == 3
    assert [(s.page, s.text) for s in extracted.segments] == [(1, "First page"), (3, "Third page")]


class WordTokenizer:
    def encode(self, text):
        return text.split()


def test_chunker_keeps_page_and_respects_size():
    chunker = TokenTextChunker(chunk_size=20, chunk_overlap=0, tokenizer=WordTokenizer())
    text = " ".join(f"word{i}." for i in range(100))

    chunks = chunker.chunk([Segment(text, page=4)])

    assert len(chunks) > 1
    assert all(chunk.page == 4 and chunk.token_count <= 20 for chunk in chunks)


def test_chunker_overlaps_consecutive_chunks():
    chunker = TokenTextChunker(chunk_size=10, chunk_overlap=3, tokenizer=WordTokenizer())
    text = " ".join(f"w{i}" for i in range(30))

    chunks = [c.text.split() for c in chunker.chunk([Segment(text)])]

    assert all(len(words) <= 10 for words in chunks)
    assert all(set(a[-2:]) <= set(b) for a, b in zip(chunks, chunks[1:]))
    assert sorted({w for words in chunks for w in words}) == sorted(text.split())


def test_chunker_keeps_short_text_whole():
    chunker = TokenTextChunker(chunk_size=50, chunk_overlap=5, tokenizer=WordTokenizer())
    assert [c.text for c in chunker.chunk([Segment("One short paragraph.")])] == ["One short paragraph."]


def test_chunker_rejects_overlap_larger_than_size():
    with pytest.raises(ValueError):
        TokenTextChunker(chunk_size=10, chunk_overlap=10)


def test_prompt_numbers_passages():
    prompt = build_user_prompt("Why?", ["alpha", "beta"])
    assert "[1] alpha" in prompt and "[2] beta" in prompt
