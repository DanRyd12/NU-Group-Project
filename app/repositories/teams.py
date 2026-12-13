from sqlalchemy import func, select

from app.db import db_session as session
from app.models import QuizAttempts, Team


def get_by_id(team_id):
    return session.get(Team, team_id)


def list_teams():
    return session.scalars(select(Team).order_by(Team.id)).all()


def get_team_averages():
    # One row per team: id, name, average score (None if no attempts) and attempt count
    stmt = (
        select(
            Team.id,
            Team.name,
            func.avg(QuizAttempts.score).label("average"),
            func.count(QuizAttempts.id).label("attempts"),
        )
        .select_from(Team)
        .outerjoin(QuizAttempts, QuizAttempts.team_id == Team.id)
        .group_by(Team.id)
        .order_by(Team.id)
    )
    return session.execute(stmt).all()
