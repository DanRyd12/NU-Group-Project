import json
from pathlib import Path

import click

from sqlalchemy import func, select

from app.db import db_session as session
from app.models import Scenario, AnswerOption
from app.services.admin import register_admin

def reg_command(app):
    @app.cli.command("init-db-data")
    def init_db_data():

        count = session.scalar(select(func.count()).select_from(Scenario))
        if count:
            click.echo(f"Database has data. Amount of Scenarios: {count}")
            return
        
        path = Path(app.root_path) / "quiz_questions.json"
        with path.open(encoding="utf-8") as f:
            scenario_data = json.load(f)

        for data in scenario_data:
            scenario = Scenario(
                question=data["question"],
                context=data.get("context", ""),
                options=[AnswerOption(**o) for o in data["options"]]
            )
            session.add(scenario)

        session.commit()
        click.echo(f"Added {len(scenario_data)} Scenarios")

    @app.cli.command("init-dev-user")
    def seed_dev_user():
        if not app.config.get("DEBUG"): # If it's not debug then it's prodcution
            return

        try:
            register_admin("devAdmin", "DevOnlyChangeMe123!!") # This is only for testing
        except ValueError as e:
            click.echo(f"Skipped: {e}")
            return
        app.logger.warning("Created DEV ONLY admin 'devAdmin'. Do not deploy.")