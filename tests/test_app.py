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