from flask import Blueprint, redirect, render_template, url_for, abort
from flask_login import current_user, login_required, login_user, logout_user

from app.forms.admin import LoginForm, OptionForm, ScenarioForm
from app.services import auth, scenarios
from app.repositories import scenarios as scen_repo
admin = Blueprint("admin", __name__, url_prefix="/admin")


@admin.route("/login", methods=["GET", "POST"])
def login():
    if current_user.is_authenticated:
        return redirect(url_for("admin.index"))

    form = LoginForm()
    error = None
    if form.validate_on_submit():
        user = auth.authenticate(form.username.data, form.password.data)
        if user:
            login_user(user)
            return redirect(url_for("admin.index"))
        error = "Invalid username or password."

    return render_template("admin/admin-login.html", form=form, error=error)

@admin.route("/logout", methods=["POST"])
def logout():
    logout_user()
    return redirect(url_for("public.index"))


@admin.route("/")
@login_required
def index():
    return render_template("admin/index.html")

@admin.route("/scenarios")
@login_required
def scenario_list():
    return render_template("admin/admin-scenarios.html", scenarios=scen_repo.list_all_scenarios())

@admin.route("/scenario/new", methods=["GET", "POST"])
@login_required
def create_scenario():
    form = ScenarioForm()
    error = None
    if form.validate_on_submit():
        try:
            scenarios.create_scenario(form.data)
        except ValueError as e:
            error = str(e)
        else:
            return redirect(url_for("admin.scenario_list"))
    return render_template("admin/admin-add-scenario.html", form=form, error=error)

@admin.route("/scenario/<int:scenario_id>/edit", methods=["GET", "POST"])
@login_required
def edit_scenarios(scenario_id):
    scenario = scen_repo.get_by_id(scenario_id)

    if scenario is None:
        abort(404)

    form = ScenarioForm(obj=scenario)
    error = None

    if form.validate_on_submit():
        try:
            scenarios.edit_scenario(scenario, form.data)
        except ValueError as e:
            error = str(e)
        else:
            return redirect(url_for("admin.scenario_list"))
    return render_template("admin/admin-edit-scenario.html", form=form, error=error, scenario=scenario)

"""
@admin.route("/scenarios")
@login_required
def scenario_list():
    return render_template("admin/admin-scenarios.html", scenarios=scen_repo.list_all_scenarios())
"""