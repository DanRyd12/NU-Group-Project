from flask import Blueprint, redirect, render_template, url_for
from flask_login import current_user, login_required, login_user, logout_user

from app.forms.admin import LoginForm
from app.services import auth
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
