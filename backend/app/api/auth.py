from flask import Blueprint, jsonify

from ..container import get_services
from ..errors import UnauthorizedError
from ..security import current_user, end_session, login_required, start_session
from ._helpers import json_body

auth_bp = Blueprint("auth", __name__)


def _signed_in(user, status=200):
    start_session(user)
    return jsonify(user.to_dict()), status


@auth_bp.post("/auth/register")
def register():
    body = json_body()
    user = get_services().auth.register(body.get("email"), body.get("name"), body.get("password"))
    return _signed_in(user, 201)


@auth_bp.post("/auth/login")
def login():
    body = json_body()
    return _signed_in(get_services().auth.login(body.get("email"), body.get("password")))


@auth_bp.post("/auth/google")
def google():
    return _signed_in(get_services().auth.login_with_google(json_body().get("credential", "")))


@auth_bp.post("/auth/logout")
def logout():
    end_session()
    return "", 204


@auth_bp.get("/auth/me")
def me():
    user = current_user()
    if user is None:
        raise UnauthorizedError("Sign in to continue.")
    return jsonify(user.to_dict())


@auth_bp.patch("/auth/me")
@login_required
def update_me():
    user = get_services().auth.update_profile(current_user(), json_body().get("name"))
    return jsonify(user.to_dict())


@auth_bp.post("/auth/password")
@login_required
def change_password():
    body = json_body()
    get_services().auth.change_password(current_user(), body.get("current_password"), body.get("new_password"))
    return "", 204
