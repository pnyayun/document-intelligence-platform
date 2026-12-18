import uuid

from flask import Blueprint, jsonify, request

from ..container import get_services
from ..errors import ValidationError
from ..extensions import db
from ..models import Chunk, Document
from ..security import current_user, login_required
from ._helpers import json_body, optional_uuid, owned_collection, owned_document

documents_bp = Blueprint("documents", __name__)


@documents_bp.get("/documents")
@login_required
def list_documents():
    query = db.select(Document).where(Document.user_id == current_user().id)

    collection = request.args.get("collection")
    if collection == "none":
        query = query.where(Document.collection_id.is_(None))
    elif collection:
        query = query.where(Document.collection_id == owned_collection(optional_uuid(collection, "collection")).id)

    search = (request.args.get("q") or "").strip()
    if search:
        query = query.where(Document.filename.ilike(f"%{search}%"))

    documents = db.session.scalars(query.order_by(Document.uploaded_at.desc()))
    return jsonify([document.to_dict() for document in documents])


@documents_bp.post("/documents")
@login_required
def upload_document():
    upload = request.files.get("file")
    if upload is None:
        raise ValidationError("Choose a file to upload.")
    collection_id = optional_uuid(request.form.get("collection_id"), "collection_id")
    if collection_id:
        owned_collection(collection_id)

    document = get_services().ingestion.ingest(upload, current_user().id, collection_id)
    return jsonify(document.to_dict()), 201


@documents_bp.get("/documents/<uuid:document_id>")
@login_required
def get_document(document_id: uuid.UUID):
    """The document's text, passage by passage, for the reader view."""
    document = owned_document(document_id)
    chunks = db.session.scalars(
        db.select(Chunk).where(Chunk.document_id == document.id).order_by(Chunk.page, Chunk.position)
    )
    return jsonify({**document.to_dict(), "chunks": [chunk.to_dict() for chunk in chunks]})


@documents_bp.patch("/documents/<uuid:document_id>")
@login_required
def update_document(document_id: uuid.UUID):
    document = owned_document(document_id)
    body = json_body()
    if "collection_id" in body:
        collection_id = optional_uuid(body["collection_id"], "collection_id")
        document.collection_id = owned_collection(collection_id).id if collection_id else None
    db.session.commit()
    return jsonify(document.to_dict())


@documents_bp.delete("/documents/<uuid:document_id>")
@login_required
def delete_document(document_id: uuid.UUID):
    get_services().ingestion.delete(owned_document(document_id))
    return "", 204
