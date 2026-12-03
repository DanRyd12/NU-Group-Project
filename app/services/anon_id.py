import secrets
from flask import request
COOKIE = "anon_id"

def get_anon_id():
    # Creating a 16 byte secret to keep people anoymous. Will need to see how they can select a team.
    anon_id = request.cookies.get(COOKIE) or secrets.token_urlsafe(16)

    return anon_id