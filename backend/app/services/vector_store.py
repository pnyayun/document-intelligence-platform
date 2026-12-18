import logging
from dataclasses import dataclass
from typing import Callable, Protocol, Sequence

from ..errors import ServiceUnavailableError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class VectorRecord:
    id: str
    vector: list[float]
    payload: dict


@dataclass(frozen=True)
class SearchHit:
    payload: dict
    score: float


class VectorStore(Protocol):
    def upsert(self, records: Sequence[VectorRecord]) -> None: ...

    def search(
        self, vector: list[float], limit: int, document_id: str | None = None
    ) -> list[SearchHit]: ...

    def delete_document(self, document_id: str) -> None: ...


class QdrantVectorStore:
    """Stores chunk embeddings in a Qdrant collection, one point per chunk."""

    def __init__(self, url: str, collection: str, dimension: Callable[[], int]):
        from qdrant_client import QdrantClient

        self._client = QdrantClient(url=url)
        self._collection = collection
        self._dimension = dimension
        self._collection_ready = False

    def _ensure_collection(self) -> None:
        if self._collection_ready:
            return
        from qdrant_client import models

        if not self._client.collection_exists(self._collection):
            self._client.create_collection(
                collection_name=self._collection,
                vectors_config=models.VectorParams(
                    size=self._dimension(), distance=models.Distance.COSINE
                ),
            )
            self._client.create_payload_index(
                collection_name=self._collection,
                field_name="document_id",
                field_schema=models.PayloadSchemaType.KEYWORD,
            )
        self._collection_ready = True

    @staticmethod
    def _document_filter(document_id: str):
        from qdrant_client import models

        return models.Filter(
            must=[
                models.FieldCondition(
                    key="document_id", match=models.MatchValue(value=document_id)
                )
            ]
        )

    def _call(self, operation: Callable):
        from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

        try:
            self._ensure_collection()
            return operation()
        except (ResponseHandlingException, UnexpectedResponse) as error:
            logger.exception("Qdrant request failed", exc_info=error)
            raise ServiceUnavailableError(
                "The search index is unavailable. Check that Qdrant is running."
            ) from error

    def upsert(self, records: Sequence[VectorRecord]) -> None:
        from qdrant_client import models

        if not records:
            return
        points = [models.PointStruct(id=r.id, vector=r.vector, payload=r.payload) for r in records]
        self._call(lambda: self._client.upsert(collection_name=self._collection, points=points))

    def search(
        self, vector: list[float], limit: int, document_id: str | None = None
    ) -> list[SearchHit]:
        query_filter = self._document_filter(document_id) if document_id else None
        response = self._call(
            lambda: self._client.query_points(
                collection_name=self._collection,
                query=vector,
                query_filter=query_filter,
                limit=limit,
                with_payload=True,
            )
        )
        return [SearchHit(payload=point.payload or {}, score=point.score) for point in response.points]

    def delete_document(self, document_id: str) -> None:
        from qdrant_client import models

        selector = models.FilterSelector(filter=self._document_filter(document_id))
        self._call(
            lambda: self._client.delete(
                collection_name=self._collection, points_selector=selector
            )
        )
