import uuid

from flask import Blueprint, jsonify

from ..container import get_services
from ..errors import ConflictError, ValidationError
from ..extensions import db
from ..models import Collection, Document
from ..security import current_user, login_required
from ..services.activity import ActivityType
from ._helpers import json_body, owned_collection

collections_bp = Blueprint("collections", __name__)

MAX_NAME_LENGTH = 80


def _clean_name(raw, user_id, exclude_id=None) -> str:
    name = (raw or "").strip()
    if not name:
        raise ValidationError("Give the collection a name.")
    if len(name) > MAX_NAME_LENGTH:
        raise ValidationError(f"Collection names can be up to {MAX_NAME_LENGTH} characters.")
    clash = db.select(Collection.id).where(
        Collection.user_id == user_id, db.func.lower(Collection.name) == name.lower()
    )
    if exclude_id:
        clash = clash.where(Collection.id != exclude_id)
    if db.session.scalar(clash):
        raise ConflictError("You already have a collection with that name.")
    return name


@collections_bp.get("/collections")
@login_required
def list_collections():
    user_id = current_user().id
    counts = dict(
        db.session.execute(
            db.select(Document.collection_id, db.func.count(Document.id))
            .where(Document.user_id == user_id)
            .group_by(Document.collection_id)
        ).all()
    )
    collections = db.session.scalars(
        db.select(Collection).where(Collection.user_id == user_id).order_by(db.func.lower(Collection.name))
    )
    return jsonify([c.to_dict(document_count=counts.get(c.id, 0)) for c in collections])


@collections_bp.post("/collections")
@login_required
def create_collection():
    user = current_user()
    collection = Collection(user_id=user.id, name=_clean_name(json_body().get("name"), user.id))
    db.session.add(collection)
    db.session.flush()
    get_services().activity.record(
        user.id, ActivityType.COLLECTION_CREATED, collection_id=str(collection.id), name=collection.name
    )
    db.session.commit()
    return jsonify(collection.to_dict(document_count=0)), 201


@collections_bp.patch("/collections/<uuid:collection_id>")
@login_required
def rename_collection(collection_id: uuid.UUID):
    collection = owned_collection(collection_id)
    collection.name = _clean_name(json_body().get("name"), collection.user_id, exclude_id=collection.id)
    db.session.commit()
    return jsonify(collection.to_dict())


@collections_bp.delete("/collections/<uuid:collection_id>")
@login_required
def delete_collection(collection_id: uuid.UUID):
    """Deletes the collection only; its documents stay in the library, unfiled."""
    collection = owned_collection(collection_id)
    db.session.execute(
        db.update(Document).where(Document.collection_id == collection.id).values(collection_id=None)
    )
    db.session.delete(collection)
    db.session.commit()
    return "", 204
