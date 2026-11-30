from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db import db_session as session
from app.models import Scenario

def list_scenarios():
    stmt = (
        select(Scenario)
        .where(Scenario.is_published.is_(True))
        .options(selectinload(Scenario.question))
        .order_by(Scenario.id)
    )
    return session.scalars(stmt).all()


def db_to_dict(Scenario):
    return {
        "id": Scenario.id,
        "title": Scenario.title,
        "Context": Scenario.context,
        "options": [
            {"id": c.id, "text": c.text, "score": c.score, "feedback": c.feedback}
            for c in Scenario.options
        ],
    }


def get_by_id(id):
    return session.get(Scenario, id)
