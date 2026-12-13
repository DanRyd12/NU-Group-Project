from app.db import db_session as session
from app.models import Team

def get_by_id(team_id):
    return session.get(Team, team_id)