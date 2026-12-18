import hashlib
import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app  # noqa: E402
from app.container import Services  # noqa: E402
from app.extensions import db  # noqa: E402
from app.services.chunking import TextChunk  # noqa: E402
from app.services.extraction import default_registry  # noqa: E402
from app.services.ingestion import DocumentIngestionService  # noqa: E402
from app.services.question_answering import QuestionAnsweringService  # noqa: E402
from app.services.vector_store import SearchHit  # noqa: E402
from config import TestConfig  # noqa: E402


class FakeEmbedder:
    """Deterministic bag-of-words vectors: texts sharing words score higher."""

    dimension = 64

    def embed(self, texts):
        vectors = []
        for text in texts:
            vector = [0.0] * self.dimension
            for word in text.lower().split():
                bucket = int(hashlib.md5(word.encode()).hexdigest(), 16) % self.dimension
                vector[bucket] += 1.0
            norm = math.sqrt(sum(v * v for v in vector)) or 1.0
            vectors.append([v / norm for v in vector])
        return vectors


class InMemoryVectorStore:
    def __init__(self):
        self.records = {}

    def upsert(self, records):
        for record in records:
            self.records[record.id] = record

    def search(self, vector, limit, document_id=None):
        candidates = [
            r for r in self.records.values()
            if document_id is None or r.payload["document_id"] == document_id
        ]
        scored = [
            SearchHit(payload=r.payload, score=sum(a * b for a, b in zip(vector, r.vector)))
            for r in candidates
        ]
        return sorted(scored, key=lambda hit: hit.score, reverse=True)[:limit]

    def delete_document(self, document_id):
        self.records = {
            key: r for key, r in self.records.items() if r.payload["document_id"] != document_id
        }


class ParagraphChunker:
    def chunk(self, segments):
        return [
            TextChunk(part.strip(), len(part.split()), segment.page)
            for segment in segments
            for part in segment.text.split("\n\n")
            if part.strip()
        ]


class FakeGenerator:
    def __init__(self):
        self.calls = []

    def generate(self, question, passages):
        self.calls.append((question, list(passages)))
        return "Answer based on the passages [1]."


@pytest.fixture
def fakes():
    embedder = FakeEmbedder()
    store = InMemoryVectorStore()
    generator = FakeGenerator()
    extractors = default_registry()
    services = Services(
        extractors=extractors,
        ingestion=DocumentIngestionService(extractors, ParagraphChunker(), embedder, store),
        question_answering=QuestionAnsweringService(embedder, store, generator, top_k=3),
    )
    return {"services": services, "store": store, "generator": generator}


@pytest.fixture
def app(fakes):
    app = create_app(TestConfig, services=fakes["services"])
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()
