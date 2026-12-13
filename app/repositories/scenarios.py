from sqlalchemy import select, case, func
from sqlalchemy.orm import selectinload

from app.db import db_session as session
from app.models import Scenario, AnswerOption, AnswerAttempts

def list_scenarios():
    stmt = (
        select(Scenario)
        .where(Scenario.is_active.is_(True))
        .options(selectinload(Scenario.options))
        .order_by(Scenario.id)
        .limit(10)
    )
    return session.scalars(stmt).all()

def list_all_scenarios():
    stmt = select(Scenario).options(selectinload(Scenario.options)).order_by(Scenario.id)
    return session.scalars(stmt).all()

def get_by_id(id):
    return session.get(Scenario, id)

def get_option_by_id(option_id):
    return session.get(AnswerOption, option_id)

def get_answers_by_ids(ids):
    stmt = select(AnswerOption).where(AnswerOption.id.in_(ids))
    return session.scalars(stmt).all()

def add(scenario):
    session.add(scenario)
    session.commit()
    return scenario

def toggle_active(scenario_id):
    scenario = session.get(Scenario, scenario_id)

    if scenario is None:
        return None

    scenario.is_active = not scenario.is_active

    session.commit()

    return scenario

# Helped by Claude
def get_miss_counts():
    stmt = (
        select(
            Scenario.id,
            Scenario.question,
            func.count(AnswerAttempts.id).label("total"),
            func.count(case((AnswerOption.score == 0, AnswerAttempts.id))).label("missed"),
        )
        .select_from(Scenario)
        .join(AnswerOption, AnswerOption.scenario_id == Scenario.id)
        .outerjoin(AnswerAttempts, AnswerAttempts.answer_option_id == AnswerOption.id)
        .group_by(Scenario.id)
        .order_by(Scenario.id)
    )
    return session.execute(stmt).all()
