import pytest

from app import create_app
from config import TestingConfig


@pytest.fixture
def app(tmp_path):
    class Config(TestingConfig):
        DATABASE_URI = "sqlite:///" + str(tmp_path / "test.db")

    app = create_app(Config)
    yield app
    app.extensions["db_engine"].dispose()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def seeded_client(app):
    """A client whose database holds the 10 scenarios from quiz_questions.json."""
    result = app.test_cli_runner().invoke(args=["init-db-data"])
    assert result.exit_code == 0, result.output
    return app.test_client()


ADMIN_USERNAME = "admin"
ADMIN_PASSWORD = "correct_password"


@pytest.fixture
def admin_user(app):
    from app.models import AdminUser
    from app.repositories import admin_users
    from app.services.passwords import hash_password

    with app.app_context():
        user = admin_users.add(AdminUser(username=ADMIN_USERNAME, password_hash=hash_password(ADMIN_PASSWORD)))
        return user.id
