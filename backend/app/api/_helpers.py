"""Request parsing and ownership lookups shared by the route modules."""

import uuid

from flask import request

from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import Collection, Conversation, Document
from ..security import current_user


def json_body() -> dict:
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ValidationError("Send the request body as a JSON object.")
    return payload


def optional_uuid(value, field: str) -> uuid.UUID | None:
    if value in (None, ""):
        return None
    try:
        return uuid.UUID(str(value))
    except ValueError as error:
        raise ValidationError(f"{field} must be a valid id.") from error


def _owned(model, object_id: uuid.UUID, message: str):
    # Another user's record gets the same 404 as a missing one, so ids can't be probed.
    record = db.session.get(model, object_id)
    if record is None or record.user_id != current_user().id:
        raise NotFoundError(message)
    return record


def owned_document(document_id: uuid.UUID) -> Document:
    return _owned(Document, document_id, "That document no longer exists.")


def owned_collection(collection_id: uuid.UUID) -> Collection:
    return _owned(Collection, collection_id, "That collection no longer exists.")


def owned_conversation(conversation_id: uuid.UUID) -> Conversation:
    return _owned(Conversation, conversation_id, "That chat no longer exists.")
