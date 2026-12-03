from app.db import db_session as session

def add_attempt(attempt):
    session.add(attempt)
    session.commit()
    return attempt