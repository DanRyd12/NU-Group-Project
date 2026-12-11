from flask import Blueprint, render_template, redirect, url_for

import app.routes.anon_id as ser_id
import app.repositories.quiz_attempt as repo_qa

public = Blueprint("public", __name__)


@public.route("/")
def index():
    return render_template("public/index.html")

@public.route("/quiz")
def quiz():
    return render_template("public/quiz.html")

@public.route("/quiz/last")
def quiz_last():
    return render_template("public/quiz-last.html")

@public.route("/quiz/results")
def quiz_results():
    return render_template("public/quiz-results.html")

@public.route("/quiz/progress")
def quiz_progress():
    return render_template("public/quiz-progress.html")


@public.route("/about")
def about():
    return render_template("public/about.html")

@public.route("/leaderboard")
def leaderboard():
    return render_template("public/leaderboard.html")

@public.route("/results")
def results_page():
    anon_id = ser_id.get_anon_id()

    attempts = repo_qa.get_past_two_attempts(anon_id)
    if not attempts:
        return redirect(url_for("public.index")) 

    if (len(attempts) == 1):
        return render_template("public/results.html", new=attempts[0], old=None)
    
    return render_template("public/results.html", new=attempts[0], old=attempts[1])