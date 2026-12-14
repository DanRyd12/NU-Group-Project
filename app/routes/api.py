from flask import Blueprint, jsonify, abort, request, session, request, current_app, make_response
from http import HTTPStatus as status

import app.services.scenarios as scens
import app.repositories.scenarios as repo_scens
import app.routes.anon_id as ser_id
import app.repositories.quiz_attempt as repo_qa
import app.repositories.teams as repo_teams
from app.models import QuizAttempts, AnswerAttempts

api = Blueprint("api", __name__, url_prefix="/api")

# Session key for this user's {scenario_id: option_id} answers
ANSWERS_KEY = "sens_completed" # Adding global so it's not a magic word or whatever it's called for strings (search magic numbers if you don't know why I'm doing this)
TEAM_KEY = "team_id"
COOKIE = "anon_id"
YEAR = 60 * 60 * 24 * 365
#Same with error codes. use the HTTPStatus ones. Only thought of now that I did the answer key thing. If unsure which one to use either ask ai or search


@api.route("/test")
def test():
    return jsonify(status="ok")

@api.route("/quiz/test")
def quiz():
    return jsonify(status="ok")

@api.post("/quiz/reset")
def reset_quiz():
    session.pop(ANSWERS_KEY, None)
    return {"status": "restarted"}, status.OK

@api.get("/quiz")
def get_quiz():
    scenarios = repo_scens.list_scenarios()
    return jsonify([scens.db_to_dict(s) for s in scenarios])



@api.post("/quiz/answer")
def post_quiz():
    data = request.get_json(silent=True) or {}
    option_id = data.get("option_id")

    if not isinstance(option_id, int) or isinstance(option_id, bool):
        abort(status.BAD_REQUEST)

    option = repo_scens.get_option_by_id(option_id)
    if option is None or not option.scenario.is_active:
        abort(status.NOT_FOUND)

    scenarios_completed = session.get(ANSWERS_KEY, {})
    key = str(option.scenario_id)

    if (key in scenarios_completed):
        return {"error": "already answered"}, status.CONFLICT
    else:
        scenarios_completed[key] = option.id
        session[ANSWERS_KEY] = scenarios_completed

    return {"score": option.score, "feedback": option.feedback}


@api.post("/quiz/finish")
def post_results():
    user_answers = session.get(ANSWERS_KEY, {})

    if len(user_answers) != len(repo_scens.list_scenarios()):
        return {"error": "quiz not complete"}, status.BAD_REQUEST

    results = repo_scens.get_answers_by_ids(list(user_answers.values()))

    if len(results) != len(user_answers):
        return {"error": "quiz changed, please restart"}, status.CONFLICT

    total_score = sum(i.score for i in results)

    anon_id = ser_id.get_anon_id()
    team_id=session.get(TEAM_KEY)
    response = make_response({"score": total_score})
    response.set_cookie(
        COOKIE, anon_id, 
        max_age=YEAR, 
        httponly=True, 
        samesite="Lax", 
        secure=current_app.config["SESSION_COOKIE_SECURE"]
        )

    QuizAttempt = QuizAttempts(
        participant_id = anon_id,
        team_id=session.get(TEAM_KEY),
        score=total_score,
        answers=[AnswerAttempts(answer_option_id=a.id) for a in results]        
    )

    repo_qa.add_attempt(QuizAttempt)

    session.pop(ANSWERS_KEY, None)

    return response

@api.post("/team")
def set_team():
    data = request.get_json(silent=True) or {}
    team_id = data.get("team_id")

    if not isinstance(team_id, int) or isinstance(team_id, bool):
        abort(status.BAD_REQUEST)
    if repo_teams.get_by_id(team_id) is None:
        abort(status.NOT_FOUND)

    session[TEAM_KEY] = team_id
    return {"team_id": team_id}

@api.get("/team")
def get_team():
    return {"current": session.get(TEAM_KEY)}

@api.get("/teams")
def list_teams():
    return jsonify([{"id": t.id, "name": t.name} for t in repo_teams.list_teams()])
