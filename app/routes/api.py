from flask import Blueprint, jsonify, abort, request, session
import app.services.scenarios as scens
import app.repositories.scenarios as repo_scens
from http import HTTPStatus as status

api = Blueprint("api", __name__, url_prefix="/api")

# Session key for this user's {scenario_id: option_id} answers
ANSWERS_KEY = "sens_completed" # Adding global so it's not a magic word or whatever it's called for strings (search magic numbers if you don't know why I'm doing this)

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