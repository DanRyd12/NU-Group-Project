import json
from pathlib import Path

import pytest

from tests.conftest import ADMIN_PASSWORD, ADMIN_USERNAME


def test_index_renders(client):
    response = client.get("/")
    assert response.status_code == 200
    assert b"vendor/bootstrap/css/bootstrap.min.css" in response.data


def test_security_headers(client):
    response = client.get("/")
    assert "default-src 'self'" in response.headers["Content-Security-Policy"]
    assert response.headers["X-Content-Type-Options"] == "nosniff"


def test_bootstrap_served_locally(client):
    for path in ("css/bootstrap.min.css", "js/bootstrap.bundle.min.js"):
        with client.get("/static/vendor/bootstrap/" + path) as response:
            assert response.status_code == 200


def test_api(client):
    response = client.get("/api/test")
    assert response.get_json() == {"status": "ok"}


#------------------- QUIZ TESTS -------------------#

def test_quiz_api(seeded_client):
    """Returns every active scenario with its options, but not the answers."""
    response = seeded_client.get("/api/quiz")
    assert response.status_code == 200
    scenarios = response.get_json()
    assert len(scenarios) == 10
    for scenario in scenarios:
        assert set(scenario) == {"id", "question", "context", "options"}
        assert len(scenario["options"]) == 3
        for option in scenario["options"]:
            assert set(option) == {"id", "text"}
    assert b"score" not in response.data
    assert b"feedback" not in response.data


def test_quiz_api_content_type_is_json(client):
    """The response declares itself as JSON so clients (e.g. fetch().json()) can parse it."""
    response = client.get("/api/quiz")
    assert response.mimetype == "application/json"


def test_quiz_api_ignores_query_string(seeded_client):
    """Unexpected query parameters do not change or break the response."""
    plain = seeded_client.get("/api/quiz")
    response = seeded_client.get("/api/quiz?foo=bar&status=error")
    assert response.status_code == 200
    assert response.get_json() == plain.get_json()


def test_quiz_api_rejects_put(client):
    """PUT is not allowed on this read-only endpoint."""
    response = client.put("/api/quiz")
    assert response.status_code == 405


def test_quiz_api_rejects_patch(client):
    """PATCH is not allowed on this read-only endpoint."""
    response = client.patch("/api/quiz")
    assert response.status_code == 405


def test_quiz_api_rejects_delete(client):
    """DELETE is not allowed on this read-only endpoint."""
    response = client.delete("/api/quiz")
    assert response.status_code == 405


def test_quiz_api_does_not_require_login(client):
    """The endpoint is public: an anonymous client gets 200, not 401 or a redirect."""
    response = client.get("/api/quiz")
    assert response.status_code == 200
    assert "Location" not in response.headers


#------------------- ADMIN TESTS -------------------#

def test_admin_requires_login(client):
    """Anonymous users are sent to the login page instead of seeing admin pages."""
    response = client.get("/admin/")
    assert response.status_code == 302
    assert response.headers["Location"].startswith("/admin/login")


# Correct Login details
def test_admin_login(client, admin_user):
    """Valid credentials log the admin in and redirect to the admin home page."""
    response = client.post("/admin/login", data={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD})
    assert response.status_code == 302
    assert response.headers["Location"] == "/admin/"
    with client.session_transaction() as session:
        assert session["_user_id"] == str(admin_user)


# Incorrect Login details
@pytest.mark.parametrize("username, password", [
    (ADMIN_USERNAME, "wrong_password"),
    ("not_a_user", ADMIN_PASSWORD),
    ("", ""),
    ("' OR '1'='1", "' OR '1'='1"),
])
def test_admin_garbage_login(client, admin_user, username, password):
    """Bad credentials re-show the login page with an error and don't log anyone in."""
    response = client.post("/admin/login", data={"username": username, "password": password})
    assert response.status_code == 200
    assert b"Admin Login" in response.data
    with client.session_transaction() as session:
        assert "_user_id" not in session
    assert client.get("/admin/").status_code == 302


def test_admin_access(client, admin_user):
    """Once logged in, the admin can reach admin pages and is not sent back to login."""
    client.post("/admin/login", data={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD})
    response = client.get("/admin/")
    assert response.status_code == 200
    assert b"<h1>Admin</h1>" in response.data
    assert client.get("/admin/login").headers["Location"] == "/admin/"

#------------------- QUIZ ANSWER / RESET / FINISH TESTS -------------------#

def answer_all(client, pick=0):
    """Answer every scenario, choosing the option at index `pick` each time."""
    for scenario in client.get("/api/quiz").get_json():
        client.post("/api/quiz/answer", json={"option_id": scenario["options"][pick]["id"]})


def first_option_id(client):
    return client.get("/api/quiz").get_json()[0]["options"][0]["id"]


def test_answer_returns_score_and_feedback(seeded_client):
    response = seeded_client.post("/api/quiz/answer", json={"option_id": first_option_id(seeded_client)})
    assert response.status_code == 200
    assert "score" in response.get_json()
    assert "feedback" in response.get_json()


@pytest.mark.parametrize("body", [{}, {"option_id": "abc"}, {"option_id": True}])
def test_answer_bad_input(seeded_client, body):
    response = seeded_client.post("/api/quiz/answer", json=body)
    assert response.status_code == 400


def test_answer_unknown_option(seeded_client):
    response = seeded_client.post("/api/quiz/answer", json={"option_id": 99999})
    assert response.status_code == 404


def test_answer_same_scenario_twice(seeded_client):
    option_id = first_option_id(seeded_client)
    seeded_client.post("/api/quiz/answer", json={"option_id": option_id})
    response = seeded_client.post("/api/quiz/answer", json={"option_id": option_id})
    assert response.status_code == 409


def test_reset_allows_answering_again(seeded_client):
    option_id = first_option_id(seeded_client)
    seeded_client.post("/api/quiz/answer", json={"option_id": option_id})
    assert seeded_client.post("/api/quiz/reset").status_code == 200
    response = seeded_client.post("/api/quiz/answer", json={"option_id": option_id})
    assert response.status_code == 200


def test_finish_full_quiz(seeded_client, app):
    answer_all(seeded_client, pick=0)
    response = seeded_client.post("/api/quiz/finish")
    assert response.status_code == 200
    assert "anon_id" in response.headers["Set-Cookie"]

    # Expected total comes from the question file, not a hard-coded number
    with open(Path(app.root_path) / "quiz_questions.json") as f:
        questions = json.load(f)
    expected = sum(q["options"][0]["score"] for q in questions)
    assert response.get_json()["score"] == expected


def test_finish_empty_quiz(seeded_client):
    response = seeded_client.post("/api/quiz/finish")
    assert response.status_code == 400


def test_finish_part_quiz(seeded_client):
    seeded_client.post("/api/quiz/answer", json={"option_id": first_option_id(seeded_client)})
    response = seeded_client.post("/api/quiz/finish")
    assert response.status_code == 400


def test_finish_twice(seeded_client):
    answer_all(seeded_client)
    seeded_client.post("/api/quiz/finish")
    response = seeded_client.post("/api/quiz/finish")
    assert response.status_code == 400


#------------------- RESULTS PAGE TESTS -------------------#

def test_results_without_attempt_redirects(seeded_client):
    response = seeded_client.get("/results")
    assert response.status_code == 302


def test_results_after_finish(seeded_client):
    answer_all(seeded_client)
    seeded_client.post("/api/quiz/finish")
    response = seeded_client.get("/results")
    assert response.status_code == 200


#------------------- SEED COMMAND TESTS -------------------#

def test_seed_twice_does_not_duplicate(seeded_client, app):
    # seeded_client has already run the seed once
    result = app.test_cli_runner().invoke(args=["init-db-data"])
    assert result.exit_code == 0

    # Count rows directly: /api/quiz is limited to 10 so it would hide duplicates
    from sqlalchemy import func, select
    from app.db import db_session
    from app.models import Scenario
    with app.app_context():
        assert db_session.scalar(select(func.count()).select_from(Scenario)) == 10


#------------------- ADMIN SCENARIO TESTS -------------------#

def scenario_form(question="A question?", scores=(3, 1, 0), active=True):
    """Form data the way a browser sends it. An unticked checkbox sends nothing."""
    data = {"question": question, "context": ""}
    if active:
        data["is_active"] = "y"
    for i, score in enumerate(scores):
        data[f"options-{i}-text"] = f"Option {i}"
        data[f"options-{i}-score"] = score
        data[f"options-{i}-feedback"] = f"Feedback {i}"
    return data


def get_scenario(app, scenario_id):
    """Load a scenario fresh from the database and return its values as a dict.
    (Returning the object itself fails once the app context closes.)"""
    from app.db import db_session
    from app.repositories import scenarios as scen_repo
    with app.app_context():
        db_session.remove()
        s = scen_repo.get_by_id(scenario_id)
        return {
            "question": s.question,
            "is_active": s.is_active,
            "option_ids": [o.id for o in s.options],
            "scores": [o.score for o in s.options],
        }


def count_scenarios(app):
    from app.db import db_session
    from app.repositories import scenarios as scen_repo
    with app.app_context():
        db_session.remove()
        return len(scen_repo.list_all_scenarios())


@pytest.fixture
def admin_client(seeded_client, admin_user):
    """A seeded client that is already logged in as the admin."""
    seeded_client.post("/admin/login", data={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD})
    return seeded_client


@pytest.mark.parametrize("method, url", [
    ("get", "/admin/scenarios"),
    ("get", "/admin/scenario/new"),
    ("post", "/admin/scenario/new"),
    ("get", "/admin/scenario/1/edit"),
    ("post", "/admin/scenario/1/edit"),
])
def test_scenario_pages_require_login(seeded_client, method, url):
    response = getattr(seeded_client, method)(url)
    assert response.status_code == 302
    assert response.headers["Location"].startswith("/admin/login")


def test_scenario_list(admin_client):
    assert admin_client.get("/admin/scenarios").status_code == 200


def test_create_scenario(admin_client, app):
    response = admin_client.post("/admin/scenario/new", data=scenario_form("New question?"))
    assert response.status_code == 302
    assert response.headers["Location"] == "/admin/scenarios"
    assert count_scenarios(app) == 11
    assert get_scenario(app, 11)["question"] == "New question?"


def test_create_scenario_bad_scores(admin_client, app):
    response = admin_client.post("/admin/scenario/new", data=scenario_form(scores=(3, 3, 3)))
    assert response.status_code == 200          # form shown again
    assert count_scenarios(app) == 10           # nothing saved


def test_create_scenario_unticked_is_inactive(admin_client, app):
    admin_client.post("/admin/scenario/new", data=scenario_form(active=False))
    assert get_scenario(app, 11)["is_active"] is False


def test_edit_scenario(admin_client, app):
    ids_before = get_scenario(app, 1)["option_ids"]
    response = admin_client.post("/admin/scenario/1/edit", data=scenario_form("Edited?", scores=(0, 3, 1)))
    assert response.status_code == 302

    scenario = get_scenario(app, 1)
    assert scenario["question"] == "Edited?"
    assert scenario["scores"] == [0, 3, 1]
    assert scenario["option_ids"] == ids_before     # edited in place, not replaced


def test_edit_scenario_bad_scores(admin_client, app):
    before = get_scenario(app, 1)["question"]
    response = admin_client.post("/admin/scenario/1/edit", data=scenario_form("Should not save", scores=(1, 1, 1)))
    assert response.status_code == 200
    assert get_scenario(app, 1)["question"] == before


def test_edit_missing_scenario(admin_client):
    assert admin_client.get("/admin/scenario/9999/edit").status_code == 404


def test_edit_untick_hides_from_quiz(admin_client):
    admin_client.post("/admin/scenario/1/edit", data=scenario_form(active=False))
    ids = [s["id"] for s in admin_client.get("/api/quiz").get_json()]
    assert 1 not in ids
