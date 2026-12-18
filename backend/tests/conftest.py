import hashlib
import io
import json
import math
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app  # noqa: E402
from app.container import Services  # noqa: E402
from app.errors import UnauthorizedError  # noqa: E402
from app.extensions import db  # noqa: E402
from app.services.activity import ActivityLog  # noqa: E402
from app.services.auth import AuthService, GoogleProfile  # noqa: E402
from app.services.chat import ChatService  # noqa: E402
from app.services.chunking import TextChunk  # noqa: E402
from app.services.dashboard import DashboardService  # noqa: E402
from app.services.extraction import default_registry  # noqa: E402
from app.services.ingestion import DocumentIngestionService  # noqa: E402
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

    def search(self, vector, limit, document_ids):
        allowed = set(document_ids)
        scored = [
            SearchHit(payload=r.payload, score=sum(a * b for a, b in zip(vector, r.vector)))
            for r in self.records.values()
            if r.payload["document_id"] in allowed
        ]
        return sorted(scored, key=lambda hit: hit.score, reverse=True)[:limit]

    def delete_document(self, document_id):
        self.records = {k: r for k, r in self.records.items() if r.payload["document_id"] != document_id}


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

    def stream(self, question, passages, history=()):
        self.calls.append({"question": question, "passages": list(passages), "history": list(history)})
        yield "Answer based "
        yield "on the passages [1]."


class FakeGoogle:
    def verify(self, credential):
        if not credential.startswith("valid:"):
            raise UnauthorizedError("Google sign-in failed. Try again.")
        email = credential.split(":", 1)[1]
        return GoogleProfile(sub=f"sub-{email}", email=email, name="Google User", email_verified=True)


class Api:
    """Test client that sends the CSRF header the way the frontend does."""

    def __init__(self, client):
        self.client = client

    def _with_csrf(self, kwargs):
        cookie = self.client.get_cookie("csrf_token")
        if cookie:
            kwargs.setdefault("headers", {})["X-CSRF-Token"] = cookie.value
        return kwargs

    def get(self, url, **kwargs):
        return self.client.get(url, **kwargs)

    def post(self, url, **kwargs):
        return self.client.post(url, **self._with_csrf(kwargs))

    def patch(self, url, **kwargs):
        return self.client.patch(url, **self._with_csrf(kwargs))

    def put(self, url, **kwargs):
        return self.client.put(url, **self._with_csrf(kwargs))

    def delete(self, url, **kwargs):
        return self.client.delete(url, **self._with_csrf(kwargs))

    def register(self, email, name="Test User", password="correct horse"):
        return self.post("/api/auth/register", json={"email": email, "name": name, "password": password})

    def upload(self, name="notes.txt", content=b"Alpha paragraph about VPN tunnels.\n\nBeta paragraph about firewalls.", **form):
        return self.post(
            "/api/documents",
            data={"file": (io.BytesIO(content), name), **form},
            content_type="multipart/form-data",
        )

    def new_chat(self, **scope):
        return self.post("/api/conversations", json=scope).get_json()

    def ask(self, conversation_id, content):
        response = self.post(f"/api/conversations/{conversation_id}/messages", json={"content": content})
        return response, parse_events(response)


def parse_events(response):
    if response.mimetype != "text/event-stream":
        return []
    body = response.get_data(as_text=True)
    return [json.loads(line[len("data: "):]) for line in body.split("\n\n") if line.startswith("data: ")]


@pytest.fixture
def fakes():
    embedder = FakeEmbedder()
    store = InMemoryVectorStore()
    generator = FakeGenerator()
    extractors = default_registry()
    activity = ActivityLog()
    services = Services(
        extractors=extractors,
        activity=activity,
        auth=AuthService(activity, FakeGoogle()),
        ingestion=DocumentIngestionService(extractors, ParagraphChunker(), embedder, store, activity),
        chat=ChatService(embedder, store, generator, activity, top_k=3, history_limit=6),
        dashboard=DashboardService(),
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
def api(app):
    return Api(app.test_client())


@pytest.fixture
def alice(app):
    """The first account, which becomes the admin."""
    client = Api(app.test_client())
    assert client.register("alice@example.com", "Alice").status_code == 201
    return client


@pytest.fixture
def bob(app, alice):
    client = Api(app.test_client())
    assert client.register("bob@example.com", "Bob").status_code == 201
    return client
