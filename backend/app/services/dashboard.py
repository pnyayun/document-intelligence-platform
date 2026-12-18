"""Aggregates for the personal and admin dashboards.

Daily series are bucketed in Python so the same code runs on PostgreSQL and
SQLite. At this app's scale that is a few thousand rows per request at most.
"""

import uuid
from collections import Counter
from datetime import date, datetime, timedelta, timezone

from ..extensions import db
from ..models import ActivityEvent, Collection, Conversation, Document, Message, User, utcnow
from .activity import ActivityType


def _as_utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def _day_keys(days: int, today: date) -> list[str]:
    return [(today - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)]


def _bucket(timestamps, days: int, today: date) -> list[int]:
    counts = Counter(_as_utc(ts).date().isoformat() for ts in timestamps)
    return [counts.get(key, 0) for key in _day_keys(days, today)]


def _helpful_rate(up: int, down: int) -> float | None:
    return round(up / (up + down), 3) if up + down else None


class DashboardService:
    def __init__(self, days: int = 30):
        self._days = days

    def _since(self) -> datetime:
        today = utcnow().date()
        return datetime.combine(today - timedelta(days=self._days - 1), datetime.min.time(), timezone.utc)

    def personal(self, user: User) -> dict:
        since = self._since()
        today = utcnow().date()
        scalar = db.session.scalar
        count = db.func.count

        user_messages = (
            db.select(Message)
            .join(Conversation, Message.conversation_id == Conversation.id)
            .where(Conversation.user_id == user.id)
        )
        recent_messages = list(db.session.scalars(user_messages.where(Message.created_at >= since)))
        questions = [m for m in recent_messages if m.role == Message.ROLE_USER]
        answers = [m for m in recent_messages if m.role == Message.ROLE_ASSISTANT]
        latencies = [m.latency_ms for m in answers if m.latency_ms]
        up = sum(1 for m in answers if m.feedback == 1)
        down = sum(1 for m in answers if m.feedback == -1)

        uploads = db.session.scalars(
            db.select(ActivityEvent.created_at).where(
                ActivityEvent.user_id == user.id,
                ActivityEvent.type == ActivityType.DOCUMENT_UPLOADED,
                ActivityEvent.created_at >= since,
            )
        )

        return {
            "totals": {
                "documents": scalar(db.select(count(Document.id)).where(Document.user_id == user.id)),
                "collections": scalar(db.select(count(Collection.id)).where(Collection.user_id == user.id)),
                "conversations": scalar(db.select(count(Conversation.id)).where(Conversation.user_id == user.id)),
                "storage_bytes": scalar(
                    db.select(db.func.coalesce(db.func.sum(Document.size_bytes), 0)).where(Document.user_id == user.id)
                ),
                "questions_30d": len(questions),
                "avg_latency_ms": int(sum(latencies) / len(latencies)) if latencies else None,
                "helpful_rate": _helpful_rate(up, down),
                "rated_answers": up + down,
            },
            "daily": {
                "days": _day_keys(self._days, today),
                "questions": _bucket((m.created_at for m in questions), self._days, today),
                "uploads": _bucket(uploads, self._days, today),
            },
            "top_documents": self._top_documents(answers, user.id),
            "recent_activity": [
                event.to_dict()
                for event in db.session.scalars(
                    db.select(ActivityEvent)
                    .where(ActivityEvent.user_id == user.id)
                    .order_by(ActivityEvent.created_at.desc())
                    .limit(12)
                )
            ],
        }

    @staticmethod
    def _top_documents(answers: list[Message], user_id: uuid.UUID, limit: int = 5) -> list[dict]:
        citations = Counter(
            source["document_id"] for message in answers for source in (message.sources or [])
        )
        if not citations:
            return []
        documents = db.session.execute(
            db.select(Document.id, Document.filename).where(
                Document.user_id == user_id,
                Document.id.in_([uuid.UUID(doc_id) for doc_id in citations]),
            )
        )
        names = {str(row.id): row.filename for row in documents}
        ranked = [(doc_id, n) for doc_id, n in citations.most_common() if doc_id in names]
        return [{"id": doc_id, "filename": names[doc_id], "citations": n} for doc_id, n in ranked[:limit]]

    def admin_overview(self) -> dict:
        since = self._since()
        today = utcnow().date()
        scalar = db.session.scalar
        count = db.func.count
        week_ago = utcnow() - timedelta(days=7)

        events = list(
            db.session.execute(
                db.select(ActivityEvent.user_id, ActivityEvent.type, ActivityEvent.created_at).where(
                    ActivityEvent.created_at >= since
                )
            )
        )
        active_by_day: dict[str, set] = {key: set() for key in _day_keys(self._days, today)}
        for event in events:
            key = _as_utc(event.created_at).date().isoformat()
            if key in active_by_day:
                active_by_day[key].add(event.user_id)

        questions = [e.created_at for e in events if e.type == ActivityType.QUESTION_ASKED]
        signups = [e.created_at for e in events if e.type == ActivityType.ACCOUNT_CREATED]

        return {
            "totals": {
                "users": scalar(db.select(count(User.id))),
                "active_users_7d": scalar(db.select(count(User.id)).where(User.last_seen_at >= week_ago)),
                "documents": scalar(db.select(count(Document.id))),
                "questions_30d": len(questions),
            },
            "daily": {
                "days": list(active_by_day),
                "questions": _bucket(questions, self._days, today),
                "active_users": [len(users) for users in active_by_day.values()],
                "signups": _bucket(signups, self._days, today),
            },
            "users": self._user_rows(),
        }

    @staticmethod
    def _user_rows() -> list[dict]:
        documents = dict(
            db.session.execute(db.select(Document.user_id, db.func.count(Document.id)).group_by(Document.user_id)).all()
        )
        questions = dict(
            db.session.execute(
                db.select(Conversation.user_id, db.func.count(Message.id))
                .join(Message, Message.conversation_id == Conversation.id)
                .where(Message.role == Message.ROLE_USER)
                .group_by(Conversation.user_id)
            ).all()
        )
        users = db.session.scalars(db.select(User).order_by(User.created_at))
        return [
            {**user.to_dict(), "documents": documents.get(user.id, 0), "questions": questions.get(user.id, 0)}
            for user in users
        ]
