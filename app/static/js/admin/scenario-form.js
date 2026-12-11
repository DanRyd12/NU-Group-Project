// Admin Add/Edit scenario form (templates/partials/scenario_form.html).
//
// Admin pages are plain server-rendered forms: Flask-WTF validates and saves,
// and app/services/scenarios.py enforces the 3/1/0 scoring rule. This script
// only catches the common mistakes before the round trip. It never replaces
// the server checks, and the form still works if this script doesn't load.
//
// Kept apart from the public quiz scripts (js/public/): it loads only on admin
// pages and shares no code with the quiz.

const form = document.getElementById("scenarioForm");
const errorBox = document.getElementById("formError");
const REQUIRED_SCORES = [0, 1, 3];

function fieldLabel(field) {
    const label = form.querySelector(`label[for="${field.id}"]`);
    return label ? label.textContent.trim() : field.name;
}

function showErrors(messages) {
    errorBox.replaceChildren();
    const intro = document.createElement("p");
    intro.className = "mb-2";
    intro.textContent = "Please fix the following before saving:";
    const list = document.createElement("ul");
    list.className = "mb-0";
    messages.forEach((message) => {
        const item = document.createElement("li");
        item.textContent = message;
        list.append(item);
    });
    errorBox.append(intro, list);
    errorBox.classList.remove("d-none");
    errorBox.focus();
}

function validate() {
    const messages = [];

    form.querySelectorAll("[required]").forEach((field) => {
        const empty = field.value.trim() === "";
        field.classList.toggle("is-invalid", empty);
        if (empty) messages.push(`${fieldLabel(field)} is required.`);
    });

    const scoreFields = [...form.querySelectorAll(".js-score")];
    const scores = scoreFields.map((field) => Number(field.value)).sort((a, b) => a - b);
    const scoresOk = scores.length === REQUIRED_SCORES.length &&
        scores.every((score, i) => score === REQUIRED_SCORES[i]);
    scoreFields.forEach((field) => field.classList.toggle("is-invalid", !scoresOk));
    if (!scoresOk) {
        messages.push("Give one answer each a score of 3, 1 and 0.");
    }

    return messages;
}

if (form && errorBox) {
    form.addEventListener("submit", (event) => {
        const messages = validate();
        if (messages.length) {
            event.preventDefault();
            showErrors(messages);
        }
    });

    // Clear a field's error highlight as soon as the admin edits it.
    form.addEventListener("input", (event) => {
        if (event.target.value.trim() !== "") {
            event.target.classList.remove("is-invalid");
        }
    });
}
