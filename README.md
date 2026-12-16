# NU-Group-Project
Northumbria University, Group LB5, Final year Group Project

## Getting started

Requires Python 3.12+ (3.13 recommended).

```bash
python3.13 -m venv .venv
source .venv\Scripts\activate    # Linux: .venv/bin/activate 
pip install -e ".[dev]"          # If you're getting errors it could be down to pip not being in your PATH.
flask --app wsgi init-db-data    # This will set up the database by using the seeder
flask --app wsgi init-dev-user
flask --app wsgi run --debug
```

'''bash
For admin login
Username: devAdmin
Password: DevOnlyChangeMe123!!

Then open http://127.0.0.1:5000. The SQLite database is created at `instance/app.db`.

## Tests and security checks

```bash
pytest --cov=app        # May need to run 'unset PYTHONPATH' if an error occurs
bandit -c pyproject.toml -r app
```

## Layout

- Presentation - `app/templates/` (Jinja, `template.html` is the base layout), `app/static/` (Bootstrap in `static/vendor/`, our CSS/JS modules)
- Routing - `app/routes/`: `public.py` (pages), `api.py` (`/api`, JSON), `admin.py` (`/admin`, login required)
- Validation - `app/forms/`: Flask-WTF forms (CSRF is enabled app-wide)
- Services - `app/services/`: business logic, no HTTP or SQL (e.g. `passwords.py`, `domains.py`)
- Repositories - `app/repositories/`: the only place that queries the database
- Data - `app/models.py`, `app/db.py`: SQLAlchemy models and session

- `wsgi.py` – entry point for `flask run` and Apache mod_wsgi (`application`)
- `config.py` – configuration (set `SECRET_KEY` via environment in production)
