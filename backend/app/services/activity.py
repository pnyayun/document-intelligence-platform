import uuid

from ..extensions import db
from ..models import ActivityEvent


class ActivityType:
    ACCOUNT_CREATED = "account_created"
    SIGNED_IN = "signed_in"
    DOCUMENT_UPLOADED = "document_uploaded"
    DOCUMENT_DELETED = "document_deleted"
    COLLECTION_CREATED = "collection_created"
    QUESTION_ASKED = "question_asked"
    ANSWER_RATED = "answer_rated"


class ActivityLog:
    """Records user actions for the dashboards. The caller commits the session."""

    def record(self, user_id: uuid.UUID, type_: str, **detail) -> ActivityEvent:
        event = ActivityEvent(user_id=user_id, type=type_, detail=detail or None)
        db.session.add(event)
        return event
