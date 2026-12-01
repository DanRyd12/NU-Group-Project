from flask import Blueprint, jsonify, abort, request, session
import app.services.scenarios as scens
import app.repositories.scenarios as repo_scens

api = Blueprint("api", __name__, url_prefix="/api")


@api.route("/test")
def test():
    return jsonify(status="ok")

@api.route("/quiz/test")
def quiz():
    return jsonify(status="ok")

@api.post("/quiz/reset")
def reset_quiz():
    session.pop["sens_completed", None]
    return {"status": "restarted"}, 201

@api.get("/quiz")
def get_quiz():
    scenarios = repo_scens.list_scenarios()
    return jsonify([scens.db_to_dict(s) for s in scenarios])



@api.post("/quiz/answer")
def post_quiz():
    data = request.get_json(silent=True) or {}
    option_id = data.get("option_id")

    if not isinstance(option_id, int) or isinstance(option_id, bool):
        abort(400)

    option = repo_scens.get_option_by_id(option_id)
    if option is None or not option.scenario.is_active:
        abort(404)

    scenarios_completed = session.get("sens_completed", {})
    key = str(option.scenario_id)

    if (key in scenarios_completed):
        return {"error": "already answered"}, 409
    else:
        scenarios_completed[key] = option.id
        session["sens_completed"] = scenarios_completed

    return {"score": option.score, "feedback": option.feedback}