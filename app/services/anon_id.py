import secrets
from flask import make_response, request

COOKIE = "anon_id"
YEAR = 60 * 60 * 24 * 365

# Creating a 16 byte secret to keep people anoymous. Will need to see how they can select a team.
ref = request.cookies.get(COOKIE) or secrets.token_urlsafe(16)

user_score = make_response({"Score Total": total})

user_score.set_cookie(COOKIE, ref, max_age=YEAR, httponly=True, samesite="Lax", secure=current_app.config["SESSION_COOKIE_SESSION"])
return response