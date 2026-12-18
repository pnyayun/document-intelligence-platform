import uuid

from flask import Blueprint, jsonify

from ..container import get_services
from ..errors import NotFoundError, ValidationError
from ..extensions import db
from ..models import User
from ..security import admin_required, current_user, login_required
from ._helpers import json_body

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.get("/dashboard")
@login_required
def personal_dashboard():
    return jsonify(get_services().dashboard.personal(current_user()))


@dashboard_bp.get("/admin/overview")
@admin_required
def admin_overview():
    return jsonify(get_services().dashboard.admin_overview())


@dashboard_bp.patch("/admin/users/<uuid:user_id>")
@admin_required
def update_user(user_id: uuid.UUID):
    user = db.session.get(User, user_id)
    if user is None:
        raise NotFoundError("That user no longer exists.")
    if user.id == current_user().id:
        raise ValidationError("You can't change your own role or access.")

    body = json_body()
    if "role" in body:
        if body["role"] not in (User.ROLE_USER, User.ROLE_ADMIN):
            raise ValidationError("Role must be user or admin.")
        user.role = body["role"]
    if "is_active" in body:
        user.is_active = bool(body["is_active"])
    db.session.commit()
    return jsonify(user.to_dict())
