from flask import Blueprint, jsonify, abort, request
import app.repositories.scenarios as scens

api = Blueprint("api", __name__, url_prefix="/api")


@api.route("/test")
def test():
    return jsonify(status="ok")

@api.route("/quiz")
def quiz():
    return jsonify(status="ok")

@api.get("/quiz")
def get_quiz():
    scenarios = scens.list_scenarios()
    return jsonify([scens.db_to_dict(s) for s in scenarios])

@api.post("/quiz/answer")
def post_quiz():
    data = request.get_json(silent=True) or {}
    scen_id = data.get("id")

    if not isinstance(scen_id, int) or isinstance(scen_id, bool):
        abort(400)

    scenario = scens.get_by_id(scen_id)
    if scenario is None or not scenario.is_published:
        abort(404)

    return {"points": scenario.points, "comment": scenario.comment}