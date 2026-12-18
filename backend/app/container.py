"""Builds the concrete services from configuration.

This is the only module that knows which implementations are used (Qdrant,
sentence-transformers, Groq, Google). Routes and services depend on interfaces.
"""

import logging
import threading
import time
from dataclasses import dataclass, field
from typing import Callable

from flask import current_app

from .services.activity import ActivityLog
from .services.auth import AuthService, GoogleTokenVerifier
from .services.chat import ChatService
from .services.chunking import TokenTextChunker
from .services.dashboard import DashboardService
from .services.embeddings import SentenceTransformerEmbedder
from .services.extraction import ExtractorRegistry, default_registry
from .services.ingestion import DocumentIngestionService
from .services.llm import GroqAnswerGenerator
from .services.vector_store import QdrantVectorStore

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Services:
    extractors: ExtractorRegistry
    activity: ActivityLog
    auth: AuthService
    ingestion: DocumentIngestionService
    chat: ChatService
    dashboard: DashboardService
    # Slow one-time loads (embedding model, tokenizer) that can run before the first request.
    warmers: tuple[Callable[[], None], ...] = field(default=())

    def warm_up_in_background(self) -> None:
        """Starts the slow loads in a background thread so the server answers requests meanwhile."""
        if self.warmers:
            threading.Thread(target=self._warm_up, name="warm-up", daemon=True).start()

    def _warm_up(self) -> None:
        started = time.monotonic()
        for warm in self.warmers:
            try:
                warm()
            except Exception:  # a failed warm-up only means the first request loads it instead
                logger.exception("Warm-up step failed")
        logger.info("Models ready after %.0f s", time.monotonic() - started)


def build_services(config) -> Services:
    extractors = default_registry()
    activity = ActivityLog()
    embedder = SentenceTransformerEmbedder(config["EMBEDDING_MODEL"])
    vector_store = QdrantVectorStore(
        url=config["QDRANT_URL"],
        path=config["QDRANT_PATH"],
        collection=config["QDRANT_COLLECTION"],
        dimension=lambda: embedder.dimension,
    )
    chunker = TokenTextChunker(config["CHUNK_SIZE_TOKENS"], config["CHUNK_OVERLAP_TOKENS"])
    generator = GroqAnswerGenerator(
        api_key=config["GROQ_API_KEY"],
        model=config["GROQ_MODEL"],
        max_tokens=config["LLM_MAX_TOKENS"],
    )
    google = GoogleTokenVerifier(config["GOOGLE_CLIENT_ID"]) if config["GOOGLE_CLIENT_ID"] else None

    return Services(
        extractors=extractors,
        activity=activity,
        auth=AuthService(activity, google),
        ingestion=DocumentIngestionService(extractors, chunker, embedder, vector_store, activity),
        chat=ChatService(
            embedder, vector_store, generator, activity,
            top_k=config["RETRIEVAL_TOP_K"], history_limit=config["CHAT_HISTORY_MESSAGES"],
        ),
        dashboard=DashboardService(),
        warmers=(chunker.warm_up, embedder.warm_up),
    )


def get_services() -> Services:
    return current_app.extensions["services"]
