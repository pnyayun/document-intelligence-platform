import uuid

from flask import Blueprint, jsonify, request

from ..container import get_services
from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import QueryRecord

queries_bp = Blueprint("queries", __name__)


def _optional_uuid(value) -> uuid.UUID | None:
    if value in (None, ""):
        return None
    try:
        return uuid.UUID(str(value))
    except ValueError as error:
        raise ValidationError("document_id must be a valid id.") from error


@queries_bp.post("/queries")
def ask_question():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ValidationError("Send the question as a JSON object.")

    record = get_services().question_answering.ask(
        question=str(payload.get("question") or ""),
        document_id=_optional_uuid(payload.get("document_id")),
    )
    return jsonify(record.to_dict()), 201


@queries_bp.get("/queries")
def list_queries():
    records = db.session.scalars(db.select(QueryRecord).order_by(QueryRecord.created_at.desc()))
    return jsonify([record.to_dict() for record in records])


@queries_bp.delete("/queries/<uuid:query_id>")
def delete_query(query_id: uuid.UUID):
    record = db.session.get(QueryRecord, query_id)
    if record is None:
        raise NotFoundError("That question is no longer in your history.")
    db.session.delete(record)
    db.session.commit()
    return "", 204
