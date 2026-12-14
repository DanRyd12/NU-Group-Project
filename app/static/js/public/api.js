// Client for the quiz JSON API (app/routes/api.py, documented in api-docs.md).
//
// Public quiz pages only; admin pages do not use it. The server keeps the
// answers and works out every score, so nothing here sends or trusts a score.
//
// Every POST carries the CSRF token from <meta name="csrf-token">
// (template.html), because Flask-WTF rejects POSTs without it.
//
// Error responses can be JSON ({"error": ...}) or Flask's HTML error pages,
// so callers should check ApiError.status, not the body. ApiError.message
// holds the JSON "error" text when there is one.

export class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.name = "ApiError";
        this.status = status;
    }
}

function csrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.content : "";
}

async function request(method, url, body) {
    const options = { method, headers: {}, credentials: "same-origin" };
    if (method !== "GET") {
        options.headers["X-CSRFToken"] = csrfToken();
    }
    if (body !== undefined) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const isJson = (response.headers.get("Content-Type") || "").includes("application/json");

    if (!response.ok) {
        let message = `${method} ${url} failed with ${response.status}`;
        if (isJson) {
            try {
                const data = await response.json();
                if (data && typeof data.error === "string") {
                    message = data.error;
                }
            } catch (_) { /* body was not valid JSON; keep the default message */ }
        }
        throw new ApiError(response.status, message);
    }
    return isJson ? response.json() : null;
}

// urls: { quiz, answer, finish, reset }, which the page supplies from url_for().
export function createApi(urls) {
    return {
        // -> [{ id, question, context, options: [{ id, text }] }]
        getQuiz: () => request("GET", urls.quiz),
        // -> { score, feedback }. 404 unknown option, 409 already answered.
        answer: (optionId) => request("POST", urls.answer, { option_id: optionId }),
        // -> { score }. 400 quiz not complete, 409 quiz changed.
        finish: () => request("POST", urls.finish),
        // -> { status: "restarted" }
        reset: () => request("POST", urls.reset),
    };
}

// urls: { teams, team, setTeam }, which the page supplies from url_for().
export function createTeamApi(urls) {
    return {
        // -> [{ id, name }]
        getTeams: () => request("GET", urls.teams),
        // -> { current: team_id or null }
        getTeam: () => request("GET", urls.team),
        // -> { team_id }. 400 bad id, 404 unknown team.
        setTeam: (teamId) => request("POST", urls.setTeam, { team_id: teamId }),
    };
}
