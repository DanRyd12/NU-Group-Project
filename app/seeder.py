import json
from pathlib import Path

import click

from app.db import db_session as session
from app.models import Scenario, AnswerOption


def reg_command(app):
    @app.cli.command("init-db-data")
    def init_db_data():

        path = Path(app.root_path) / "quiz_questions.json"
        with path.open(encoding="utf-8") as f:
            scenario_data = json.load(f)

        for data in scenario_data:
            scenario = Scenario(
                question=data["question"],
                context=data.get("context", ""),
                scenario_options=[AnswerOption(**o) for o in data["options"]]
            )
            session.add(scenario)

        session.commit()
        click.echo(f"Added {len(scenario_data)} Scenarios")