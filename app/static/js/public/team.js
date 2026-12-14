// Home page team picker (templates/public/index.html).
//
// Flow, following api-docs.md:
//   GET  /api/teams  -> fill the dropdown
//   GET  /api/team   -> pre-select the team already chosen in this session
//   POST /api/team   -> when Start Quiz is pressed, then go to the quiz
//
// A team must be chosen before the quiz can start, so the Start Quiz button
// stays disabled until the dropdown has a value. The server keeps the choice
// in the Flask session, so it lasts until the browser is closed.

import { createTeamApi } from "./api.js";

const form = document.getElementById("teamForm");
const select = document.getElementById("teamSelect");
const startBtn = document.getElementById("startQuiz");
const errorEl = document.getElementById("teamError");
const cfg = form.dataset;
const api = createTeamApi({
    teams: cfg.apiTeams,
    team: cfg.apiTeam,
    setTeam: cfg.apiSetTeam,
});

function showError(message) {
    errorEl.textContent = message;
    errorEl.classList.remove("d-none");
}

function clearError() {
    errorEl.textContent = "";
    errorEl.classList.add("d-none");
}

function updateButton() {
    startBtn.disabled = select.value === "";
}

function fillOptions(teams, currentId) {
    select.replaceChildren();

    const placeholder = new Option("Select a team", "");
    placeholder.disabled = true;
    select.add(placeholder);

    for (const team of teams) {
        // new Option() sets text safely, so team names are never parsed as HTML
        select.add(new Option(team.name, String(team.id)));
    }

    const current = teams.some((t) => t.id === currentId) ? String(currentId) : "";
    select.value = current;
    placeholder.selected = current === "";
}

async function load() {
    try {
        const [teams, team] = await Promise.all([api.getTeams(), api.getTeam()]);
        if (!teams.length) {
            select.replaceChildren(new Option("No teams available", ""));
            showError("No teams are set up yet, so the quiz can't be started.");
            return;
        }
        fillOptions(teams, team ? team.current : null);
    } catch (_) {
        select.replaceChildren(new Option("Teams could not be loaded", ""));
        showError("Teams could not be loaded. Please refresh the page to try again.");
    }
    updateButton();
}

select.addEventListener("change", () => {
    clearError();
    updateButton();
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const teamId = Number.parseInt(select.value, 10);
    if (!Number.isInteger(teamId)) {
        showError("Please choose your team before starting the quiz.");
        return;
    }

    startBtn.disabled = true;
    startBtn.classList.add("is-busy");
    clearError();
    try {
        await api.setTeam(teamId);
        window.location.href = cfg.quizUrl;
    } catch (_) {
        showError("Your team could not be saved. Please try again.");
        startBtn.classList.remove("is-busy");
        updateButton();
    }
});

load();
