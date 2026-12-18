"""Cookie sessions, CSRF protection and the login/admin route decorators."""

import secrets
import uuid
from datetime import timedelta
from functools import wraps

from flask import Flask, Response, current_app, g, request, session

from .errors import ForbiddenError, UnauthorizedError
from .extensions import db
from .models import User, utcnow

CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "X-CSRF-Token"
_SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
_LAST_SEEN_RESOLUTION = timedelta(minutes=5)


def start_session(user: User) -> None:
    session.clear()
    session.permanent = True
    session["uid"] = str(user.id)
    session["csrf"] = secrets.token_urlsafe(32)


def end_session() -> None:
    session.clear()


def current_user() -> User | None:
    # Cached per session id, so a reused app context can never serve another user.
    uid = session.get("uid")
    cached = g.get("_auth_cache")
    if cached is None or cached[0] != uid:
        g._auth_cache = (uid, _load_user(uid))
    return g._auth_cache[1]


def _load_user(uid: str | None) -> User | None:
    if not uid:
        return None
    try:
        user = db.session.get(User, uuid.UUID(uid))
    except ValueError:
        return None
    # Deactivated accounts lose access immediately, not when the cookie expires.
    return user if user and user.is_active else None


def _touch(user: User) -> None:
    now = utcnow()
    last = user.last_seen_at
    if last is not None and last.tzinfo is None:
        last = last.replace(tzinfo=now.tzinfo)
    if last is None or now - last > _LAST_SEEN_RESOLUTION:
        user.last_seen_at = now
        db.session.commit()


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        user = current_user()
        if user is None:
            raise UnauthorizedError("Sign in to continue.")
        _touch(user)
        return view(*args, **kwargs)

    return wrapper


def admin_required(view):
    @wraps(view)
    @login_required
    def wrapper(*args, **kwargs):
        if not current_user().is_admin:
            raise ForbiddenError("Only admins can do that.")
        return view(*args, **kwargs)

    return wrapper


def init_security(app: Flask) -> None:
    @app.before_request
    def check_csrf():
        if request.method in _SAFE_METHODS or not session.get("uid"):
            return
        sent = request.headers.get(CSRF_HEADER, "")
        if not secrets.compare_digest(sent, session.get("csrf", "")):
            raise ForbiddenError("Your session has expired. Refresh the page and try again.")

    @app.after_request
    def set_csrf_cookie(response: Response) -> Response:
        token = session.get("csrf")
        if token:
            response.set_cookie(
                CSRF_COOKIE,
                token,
                max_age=int(current_app.permanent_session_lifetime.total_seconds()),
                secure=current_app.config["SESSION_COOKIE_SECURE"],
                samesite="Lax",
                httponly=False,  # the frontend reads it to send the header
            )
        elif request.cookies.get(CSRF_COOKIE):
            response.delete_cookie(CSRF_COOKIE)
        return response
