import re
from dataclasses import dataclass
from typing import Protocol

from werkzeug.security import check_password_hash, generate_password_hash

from ..errors import ConflictError, ForbiddenError, UnauthorizedError, ValidationError
from ..extensions import db
from ..models import Document, User
from .activity import ActivityLog, ActivityType

MIN_PASSWORD_LENGTH = 8
_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@dataclass(frozen=True)
class GoogleProfile:
    sub: str
    email: str
    name: str
    email_verified: bool


class GoogleIdentity(Protocol):
    def verify(self, credential: str) -> GoogleProfile: ...


class GoogleTokenVerifier:
    """Checks a Google Identity Services ID token against our client ID."""

    def __init__(self, client_id: str):
        self._client_id = client_id

    def verify(self, credential: str) -> GoogleProfile:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token

        try:
            claims = id_token.verify_oauth2_token(credential, google_requests.Request(), self._client_id)
        except ValueError as error:
            raise UnauthorizedError("Google sign-in failed. Try again.") from error
        return GoogleProfile(
            sub=claims["sub"],
            email=claims.get("email", "").lower(),
            name=claims.get("name") or claims.get("email", "").split("@")[0],
            email_verified=bool(claims.get("email_verified")),
        )


def _normalise_email(email: str) -> str:
    email = (email or "").strip().lower()
    if not _EMAIL.match(email):
        raise ValidationError("Enter a valid email address.")
    return email


def _validate_password(password: str) -> str:
    if len(password or "") < MIN_PASSWORD_LENGTH:
        raise ValidationError(f"Use at least {MIN_PASSWORD_LENGTH} characters for your password.")
    return password


def _validate_name(name: str) -> str:
    name = (name or "").strip()
    if not name:
        raise ValidationError("Enter your name.")
    return name[:120]


class AuthService:
    def __init__(self, activity: ActivityLog, google: GoogleIdentity | None = None):
        self._activity = activity
        self._google = google

    @property
    def google_enabled(self) -> bool:
        return self._google is not None

    def register(self, email: str, name: str, password: str) -> User:
        email = _normalise_email(email)
        user = User(email=email, name=_validate_name(name), password_hash=generate_password_hash(_validate_password(password)))
        return self._create(user)

    def login(self, email: str, password: str) -> User:
        user = db.session.scalar(db.select(User).where(User.email == (email or "").strip().lower()))
        if user is None or not user.password_hash or not check_password_hash(user.password_hash, password or ""):
            raise UnauthorizedError("That email and password don't match an account.")
        return self._signed_in(user, method="password")

    def login_with_google(self, credential: str) -> User:
        if self._google is None:
            raise ForbiddenError("Google sign-in isn't set up on this server.")
        profile = self._google.verify(credential)
        if not profile.email_verified:
            raise UnauthorizedError("Verify your Google email address first.")

        user = db.session.scalar(db.select(User).where(User.google_sub == profile.sub))
        if user is None:
            user = db.session.scalar(db.select(User).where(User.email == profile.email))
            if user is not None:
                user.google_sub = profile.sub  # link Google to an existing account
            else:
                return self._create(User(email=profile.email, name=profile.name[:120], google_sub=profile.sub))
        return self._signed_in(user, method="google")

    def update_profile(self, user: User, name: str) -> User:
        user.name = _validate_name(name)
        db.session.commit()
        return user

    def change_password(self, user: User, current: str, new: str) -> None:
        if user.password_hash and not check_password_hash(user.password_hash, current or ""):
            raise UnauthorizedError("Your current password is incorrect.")
        user.password_hash = generate_password_hash(_validate_password(new))
        db.session.commit()

    def _create(self, user: User) -> User:
        if db.session.scalar(db.select(User.id).where(User.email == user.email)):
            raise ConflictError("An account with this email already exists. Sign in instead.")

        first_user = db.session.scalar(db.select(db.func.count(User.id))) == 0
        if first_user:
            user.role = User.ROLE_ADMIN
        db.session.add(user)
        db.session.flush()

        if first_user:
            # Documents uploaded before accounts existed belong to the first account.
            db.session.execute(
                db.update(Document).where(Document.user_id.is_(None)).values(user_id=user.id)
            )
        self._activity.record(user.id, ActivityType.ACCOUNT_CREATED)
        db.session.commit()
        return user

    def _signed_in(self, user: User, method: str) -> User:
        if not user.is_active:
            raise ForbiddenError("This account has been deactivated. Contact an admin.")
        self._activity.record(user.id, ActivityType.SIGNED_IN, method=method)
        db.session.commit()
        return user
