"""Builds the concrete services from configuration.

This is the only module that knows which implementations are used (Qdrant,
sentence-transformers, Groq). Routes and services depend on the interfaces.
"""

from dataclasses import dataclass

from flask import current_app

from .services.chunking import TokenTextChunker
from .services.embeddings import SentenceTransformerEmbedder
from .services.extraction import ExtractorRegistry, default_registry
from .services.ingestion import DocumentIngestionService
from .services.llm import GroqAnswerGenerator
from .services.question_answering import QuestionAnsweringService
from .services.vector_store import QdrantVectorStore


@dataclass(frozen=True)
class Services:
    extractors: ExtractorRegistry
    ingestion: DocumentIngestionService
    question_answering: QuestionAnsweringService


def build_services(config) -> Services:
    extractors = default_registry()
    embedder = SentenceTransformerEmbedder(config["EMBEDDING_MODEL"])
    vector_store = QdrantVectorStore(
        url=config["QDRANT_URL"],
        collection=config["QDRANT_COLLECTION"],
        dimension=lambda: embedder.dimension,
    )
    chunker = TokenTextChunker(config["CHUNK_SIZE_TOKENS"], config["CHUNK_OVERLAP_TOKENS"])
    generator = GroqAnswerGenerator(
        api_key=config["GROQ_API_KEY"],
        model=config["GROQ_MODEL"],
        max_tokens=config["LLM_MAX_TOKENS"],
    )

    return Services(
        extractors=extractors,
        ingestion=DocumentIngestionService(extractors, chunker, embedder, vector_store),
        question_answering=QuestionAnsweringService(
            embedder, vector_store, generator, top_k=config["RETRIEVAL_TOP_K"]
        ),
    )


def get_services() -> Services:
    return current_app.extensions["services"]
