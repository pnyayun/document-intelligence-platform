import logging
import threading
from typing import Protocol, Sequence

logger = logging.getLogger(__name__)


class Embedder(Protocol):
    @property
    def dimension(self) -> int: ...

    def embed(self, texts: Sequence[str]) -> list[list[float]]: ...


class SentenceTransformerEmbedder:
    """Local embedding model, loaded on first use rather than at import time.

    Loading lazily keeps `flask db upgrade` and app start-up fast, and avoids
    loading the model in processes that never embed anything.
    """

    def __init__(self, model_name: str):
        self._model_name = model_name
        self._model = None
        self._lock = threading.Lock()

    def _get_model(self):
        if self._model is None:
            with self._lock:
                if self._model is None:
                    from sentence_transformers import SentenceTransformer

                    logger.info("Loading embedding model %s", self._model_name)
                    try:
                        # Use the cached copy without asking the Hub for updates: that check
                        # adds a slow network round trip to every start.
                        self._model = SentenceTransformer(self._model_name, local_files_only=True)
                    except OSError:
                        logger.info("Embedding model not cached yet; downloading it")
                        self._model = SentenceTransformer(self._model_name)
        return self._model

    def warm_up(self) -> None:
        """Loads the model now, so the first upload or question doesn't wait for it."""
        self._get_model()

    @property
    def dimension(self) -> int:
        model = self._get_model()
        # Newer sentence-transformers releases rename this method.
        getter = getattr(model, "get_embedding_dimension", None) or model.get_sentence_embedding_dimension
        return getter()

    def embed(self, texts: Sequence[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors = self._get_model().encode(
            list(texts), show_progress_bar=False, normalize_embeddings=True
        )
        return vectors.tolist()
