import logging
import tempfile
import uuid
from dataclasses import dataclass
from pathlib import Path

from werkzeug.datastructures import FileStorage

from ..errors import UnprocessableDocumentError, ValidationError
from ..extensions import db
from ..models import Chunk, Document
from .activity import ActivityLog, ActivityType
from .chunking import Chunker
from .embeddings import Embedder
from .extraction import ExtractedDocument, ExtractorRegistry, file_extension
from .vector_store import VectorRecord, VectorStore

logger = logging.getLogger(__name__)

MAX_FILENAME_LENGTH = 255


@dataclass(frozen=True)
class _SavedUpload:
    extracted: ExtractedDocument
    size_bytes: int


def display_name(raw_filename: str) -> str:
    """The name shown in the library.

    werkzeug's secure_filename() drops non-ASCII characters (a file called
    "報告.pdf" becomes "pdf"), so the original name is kept for display. It is
    never used as a filesystem path.
    """
    name = Path(raw_filename.replace("\\", "/")).name.strip()
    return name[-MAX_FILENAME_LENGTH:]


class DocumentIngestionService:
    """Turns an uploaded file into stored chunks and searchable vectors."""

    def __init__(
        self,
        extractors: ExtractorRegistry,
        chunker: Chunker,
        embedder: Embedder,
        vector_store: VectorStore,
        activity: ActivityLog,
    ):
        self._extractors = extractors
        self._chunker = chunker
        self._embedder = embedder
        self._vector_store = vector_store
        self._activity = activity

    def ingest(
        self, upload: FileStorage, owner_id: uuid.UUID, collection_id: uuid.UUID | None = None
    ) -> Document:
        filename = display_name(upload.filename or "")
        if not filename:
            raise ValidationError("Choose a file to upload.")
        if not self._extractors.is_supported(filename):
            supported = ", ".join(self._extractors.supported_extensions)
            raise ValidationError(f"Files of this type can't be read. Supported types: {supported}.")

        saved = self._extract(upload, filename)
        chunks = self._chunker.chunk(saved.extracted.segments)
        if not chunks:
            raise UnprocessableDocumentError(
                "No text was found in this file. Scanned PDFs need OCR before they can be searched."
            )

        document = Document(
            filename=filename,
            page_count=saved.extracted.page_count,
            size_bytes=saved.size_bytes,
            user_id=owner_id,
            collection_id=collection_id,
        )
        db.session.add(document)
        db.session.flush()

        rows = [
            Chunk(
                document_id=document.id,
                page=chunk.page,
                position=position,
                text=chunk.text,
                token_count=chunk.token_count,
                vector_id=str(uuid.uuid4()),
            )
            for position, chunk in enumerate(chunks)
        ]
        db.session.add_all(rows)
        db.session.flush()

        vectors = self._embedder.embed([row.text for row in rows])
        records = [
            VectorRecord(
                id=row.vector_id,
                vector=vector,
                payload={
                    "document_id": str(document.id),
                    "chunk_id": str(row.id),
                    "page": row.page,
                    "text": row.text,
                },
            )
            for row, vector in zip(rows, vectors)
        ]

        self._activity.record(
            owner_id, ActivityType.DOCUMENT_UPLOADED,
            document_id=str(document.id), filename=filename, chunks=len(rows),
        )
        try:
            self._vector_store.upsert(records)
            db.session.commit()
        except Exception:
            db.session.rollback()
            self._discard_vectors(str(document.id))
            raise
        return document

    def _extract(self, upload: FileStorage, filename: str) -> _SavedUpload:
        # The original file is only needed during extraction, so it lives in a
        # temporary directory instead of piling up in an uploads folder.
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / f"upload.{file_extension(filename)}"
            upload.save(path)
            try:
                return _SavedUpload(self._extractors.extract(path, filename), path.stat().st_size)
            except Exception as error:
                logger.warning("Could not extract %s: %s", filename, error)
                raise UnprocessableDocumentError(
                    "This file couldn't be read. It may be damaged or password-protected."
                ) from error

    def _discard_vectors(self, document_id: str) -> None:
        try:
            self._vector_store.delete_document(document_id)
        except Exception:
            logger.exception("Could not remove vectors for failed upload %s", document_id)

    def delete(self, document: Document) -> None:
        # Remove vectors first: if this fails the document stays listed and the
        # user can retry, instead of leaving unreachable vectors in search results.
        self._vector_store.delete_document(str(document.id))
        self._activity.record(
            document.user_id, ActivityType.DOCUMENT_DELETED,
            document_id=str(document.id), filename=document.filename,
        )
        db.session.delete(document)
        db.session.commit()
