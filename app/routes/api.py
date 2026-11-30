from flask import Blueprint, jsonify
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