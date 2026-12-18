import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import column_property

from .extensions import db


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _isoformat(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


class Chunk(db.Model):
    __tablename__ = "chunks"

    id = db.Column(db.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = db.Column(db.UUID(as_uuid=True), db.ForeignKey("documents.id"), nullable=False)
    page = db.Column(db.Integer, nullable=True)
    text = db.Column(db.Text, nullable=False)
    token_count = db.Column(db.Integer, nullable=True)
    vector_id = db.Column(db.Text, nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "document_id": str(self.document_id),
            "page": self.page,
            "text": self.text,
            "token_count": self.token_count,
        }


class Document(db.Model):
    __tablename__ = "documents"

    id = db.Column(db.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    filename = db.Column(db.Text, nullable=False)
    page_count = db.Column(db.Integer, nullable=True)
    uploaded_at = db.Column(db.DateTime(timezone=True), default=_utcnow)
    user_id = db.Column(db.UUID(as_uuid=True), nullable=True)

    chunks = db.relationship("Chunk", backref="document", lazy=True, cascade="all, delete-orphan")
    queries = db.relationship(
        "QueryRecord", backref="document", lazy=True, cascade="all, delete-orphan"
    )

    chunk_count = column_property(
        select(func.count(Chunk.id))
        .where(Chunk.document_id == id)
        .correlate_except(Chunk)
        .scalar_subquery()
    )

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "filename": self.filename,
            "page_count": self.page_count,
            "chunk_count": self.chunk_count,
            "uploaded_at": _isoformat(self.uploaded_at),
        }


class QueryRecord(db.Model):
    """A question asked by the user, with the generated answer and the sources used."""

    __tablename__ = "queries"

    id = db.Column(db.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    document_id = db.Column(db.UUID(as_uuid=True), db.ForeignKey("documents.id"), nullable=True)
    question = db.Column(db.Text, nullable=False)
    answer = db.Column(db.Text, nullable=True)
    chunks_used = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=_utcnow)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "document_id": str(self.document_id) if self.document_id else None,
            "question": self.question,
            "answer": self.answer,
            "sources": self.chunks_used or [],
            "created_at": _isoformat(self.created_at),
        }
