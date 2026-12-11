from app.db import db_session as session

from sqlalchemy import select
from app.models import QuizAttempts

def add_attempt(attempt):
    session.add(attempt)
    session.commit()
    return attempt


def get_past_two_attempts(participant_id):
    stmt = (
        select(QuizAttempts)
        .where(QuizAttempts.participant_id == participant_id)
        .order_by(QuizAttempts.date_completed.desc(), QuizAttempts.id.desc())
        .limit(2)
    )
    return session.scalars(stmt).all()