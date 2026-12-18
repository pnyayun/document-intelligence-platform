import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import column_property

from .extensions import db


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _isoformat(value: datetime | None) -> str | None:
    if value is None:
        return None
    # SQLite drops the timezone; everything is stored in UTC.
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.isoformat()


def _uuid_column(*args, **kwargs):
    return db.Column(db.UUID(as_uuid=True), *args, **kwargs)


class User(db.Model):
    __tablename__ = "users"

    ROLE_USER = "user"
    ROLE_ADMIN = "admin"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    email = db.Column(db.String(320), nullable=False, unique=True, index=True)
    name = db.Column(db.String(120), nullable=False)
    password_hash = db.Column(db.String(255), nullable=True)
    google_sub = db.Column(db.String(255), nullable=True, unique=True)
    role = db.Column(db.String(20), nullable=False, default=ROLE_USER)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    last_seen_at = db.Column(db.DateTime(timezone=True), nullable=True)

    @property
    def is_admin(self) -> bool:
        return self.role == self.ROLE_ADMIN

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "email": self.email,
            "name": self.name,
            "role": self.role,
            "is_active": self.is_active,
            "has_password": self.password_hash is not None,
            "has_google": self.google_sub is not None,
            "created_at": _isoformat(self.created_at),
            "last_seen_at": _isoformat(self.last_seen_at),
        }


class Collection(db.Model):
    __tablename__ = "collections"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    user_id = _uuid_column(db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(80), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self, document_count: int | None = None) -> dict:
        data = {"id": str(self.id), "name": self.name, "created_at": _isoformat(self.created_at)}
        if document_count is not None:
            data["document_count"] = document_count
        return data


class Chunk(db.Model):
    __tablename__ = "chunks"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    document_id = _uuid_column(db.ForeignKey("documents.id"), nullable=False, index=True)
    page = db.Column(db.Integer, nullable=True)
    position = db.Column(db.Integer, nullable=True)
    text = db.Column(db.Text, nullable=False)
    token_count = db.Column(db.Integer, nullable=True)
    vector_id = db.Column(db.Text, nullable=True)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "document_id": str(self.document_id),
            "page": self.page,
            "position": self.position,
            "text": self.text,
            "token_count": self.token_count,
        }


class Document(db.Model):
    __tablename__ = "documents"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    filename = db.Column(db.Text, nullable=False)
    page_count = db.Column(db.Integer, nullable=True)
    size_bytes = db.Column(db.BigInteger, nullable=True)
    uploaded_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    user_id = _uuid_column(db.ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    collection_id = _uuid_column(db.ForeignKey("collections.id", ondelete="SET NULL"), nullable=True)

    chunks = db.relationship("Chunk", backref="document", lazy=True, cascade="all, delete-orphan")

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
            "size_bytes": self.size_bytes,
            "chunk_count": self.chunk_count,
            "collection_id": str(self.collection_id) if self.collection_id else None,
            "uploaded_at": _isoformat(self.uploaded_at),
        }


class Conversation(db.Model):
    __tablename__ = "conversations"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    user_id = _uuid_column(db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(200), nullable=False, default="New chat")
    document_id = _uuid_column(db.ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    collection_id = _uuid_column(db.ForeignKey("collections.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)
    updated_at = db.Column(db.DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    messages = db.relationship(
        "Message",
        backref="conversation",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="Message.created_at",
    )

    def to_dict(self, with_messages: bool = False) -> dict:
        data = {
            "id": str(self.id),
            "title": self.title,
            "document_id": str(self.document_id) if self.document_id else None,
            "collection_id": str(self.collection_id) if self.collection_id else None,
            "created_at": _isoformat(self.created_at),
            "updated_at": _isoformat(self.updated_at),
        }
        if with_messages:
            data["messages"] = [message.to_dict() for message in self.messages]
        return data


class Message(db.Model):
    __tablename__ = "messages"

    ROLE_USER = "user"
    ROLE_ASSISTANT = "assistant"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    conversation_id = _uuid_column(
        db.ForeignKey("conversations.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role = db.Column(db.String(20), nullable=False)
    content = db.Column(db.Text, nullable=False, default="")
    sources = db.Column(db.JSON, nullable=True)
    latency_ms = db.Column(db.Integer, nullable=True)
    feedback = db.Column(db.SmallInteger, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "role": self.role,
            "content": self.content,
            "sources": self.sources or [],
            "latency_ms": self.latency_ms,
            "feedback": self.feedback,
            "created_at": _isoformat(self.created_at),
        }


class ActivityEvent(db.Model):
    """One row per meaningful user action; feeds the dashboards."""

    __tablename__ = "activity_events"

    id = _uuid_column(primary_key=True, default=uuid.uuid4)
    user_id = _uuid_column(db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    type = db.Column(db.String(40), nullable=False, index=True)
    detail = db.Column(db.JSON, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "type": self.type,
            "detail": self.detail or {},
            "created_at": _isoformat(self.created_at),
        }
