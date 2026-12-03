import secrets
from flask import request
COOKIE = "anon_id"
MAX_LEN = 64  # matches QuizAttempts.participant_id String(64)

def get_anon_id():
    # Creating a 16 byte secret to keep people anoymous. Will need to see how they can select a team.
    anon_id = request.cookies.get(COOKIE, "")
    if 0 < len(anon_id) <= MAX_LEN:
        return anon_id

    return secrets.token_urlsafe(16)