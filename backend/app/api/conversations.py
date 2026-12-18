import json
import uuid

from flask import Blueprint, Response, jsonify, stream_with_context

from ..container import get_services
from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import Conversation, Message
from ..security import current_user, login_required
from ._helpers import json_body, optional_uuid, owned_collection, owned_conversation, owned_document

conversations_bp = Blueprint("conversations", __name__)


@conversations_bp.get("/conversations")
@login_required
def list_conversations():
    conversations = db.session.scalars(
        db.select(Conversation)
        .where(Conversation.user_id == current_user().id)
        .order_by(Conversation.updated_at.desc())
    )
    return jsonify([conversation.to_dict() for conversation in conversations])


@conversations_bp.post("/conversations")
@login_required
def create_conversation():
    body = json_body()
    document_id = optional_uuid(body.get("document_id"), "document_id")
    collection_id = optional_uuid(body.get("collection_id"), "collection_id")
    if document_id and collection_id:
        raise ValidationError("Choose a document or a collection, not both.")
    if document_id:
        owned_document(document_id)
    if collection_id:
        owned_collection(collection_id)

    conversation = get_services().chat.start(current_user().id, document_id, collection_id)
    return jsonify(conversation.to_dict(with_messages=True)), 201


@conversations_bp.get("/conversations/<uuid:conversation_id>")
@login_required
def get_conversation(conversation_id: uuid.UUID):
    return jsonify(owned_conversation(conversation_id).to_dict(with_messages=True))


@conversations_bp.patch("/conversations/<uuid:conversation_id>")
@login_required
def rename_conversation(conversation_id: uuid.UUID):
    conversation = owned_conversation(conversation_id)
    title = (json_body().get("title") or "").strip()
    if not title:
        raise ValidationError("Give the chat a title.")
    conversation.title = title[:200]
    db.session.commit()
    return jsonify(conversation.to_dict())


@conversations_bp.delete("/conversations/<uuid:conversation_id>")
@login_required
def delete_conversation(conversation_id: uuid.UUID):
    db.session.delete(owned_conversation(conversation_id))
    db.session.commit()
    return "", 204


@conversations_bp.post("/conversations/<uuid:conversation_id>/messages")
@login_required
def send_message(conversation_id: uuid.UUID):
    """Streams the answer as server-sent events: sources, then tokens, then done (or error)."""
    reply = get_services().chat.ask(owned_conversation(conversation_id), json_body().get("content"))

    def stream():
        for event in reply.events():
            yield f"data: {json.dumps(event)}\n\n"

    return Response(
        stream_with_context(stream()),
        mimetype="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@conversations_bp.put("/conversations/<uuid:conversation_id>/messages/<uuid:message_id>/feedback")
@login_required
def rate_message(conversation_id: uuid.UUID, message_id: uuid.UUID):
    conversation = owned_conversation(conversation_id)
    message = db.session.get(Message, message_id)
    if message is None or message.conversation_id != conversation.id:
        raise NotFoundError("That answer no longer exists.")
    value = json_body().get("value")
    if not isinstance(value, int):
        raise ValidationError("Rate an answer with 1, -1 or 0.")
    return jsonify(get_services().chat.rate(message, value).to_dict())
