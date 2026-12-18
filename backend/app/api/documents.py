import uuid

from flask import Blueprint, jsonify, request

from ..container import get_services
from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import Chunk, Document

documents_bp = Blueprint("documents", __name__)


@documents_bp.get("/documents")
def list_documents():
    documents = db.session.scalars(db.select(Document).order_by(Document.uploaded_at.desc()))
    return jsonify([document.to_dict() for document in documents])


@documents_bp.post("/documents")
def upload_document():
    upload = request.files.get("file")
    if upload is None:
        raise ValidationError("Choose a file to upload.")

    result = get_services().ingestion.ingest(upload)
    return jsonify(result.document.to_dict()), 201


@documents_bp.get("/documents/<uuid:document_id>")
def get_document(document_id: uuid.UUID):
    document = db.session.get(Document, document_id)
    if document is None:
        raise NotFoundError("That document no longer exists.")
    chunks = db.session.scalars(
        db.select(Chunk).where(Chunk.document_id == document_id).order_by(Chunk.page)
    )
    return jsonify({**document.to_dict(), "chunks": [chunk.to_dict() for chunk in chunks]})


@documents_bp.delete("/documents/<uuid:document_id>")
def delete_document(document_id: uuid.UUID):
    get_services().ingestion.delete(document_id)
    return "", 204
