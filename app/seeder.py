import json
from pathlib import Path

import click
from flask import current_app
from sqlalchemy import func, select

from app.db import db_session as session
from app.models import Scenario, AnswerOption


def reg_command(app):
    @app.cli.command("init_db_data")
    def init_db_data():

        path = Path(app.root_path) / "app" / "quiz_questions.json"
        with path.open(encoding="utf-8") as f:
            scenario_data = json.load(f)

        for scenario in scenario_data:
            scenario = scenario(
                question=scenario["question"],
                context=scenario.get["context", ""]
                scenario_options=[Options(**o) for o in scenario[Options]]
            )
            session.add(scenario)