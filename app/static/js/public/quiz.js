// Quiz page controller (templates/public/quiz.html).
//
// Flow, following api-docs.md:
//   GET  /api/quiz          -> load scenarios (no scores or feedback)
//   POST /api/quiz/answer   -> once per scenario; the server returns score + feedback
//   POST /api/quiz/finish   -> when every scenario is answered; the server saves
//                              the attempt, then we go to /results
//   POST /api/quiz/reset    -> to start again
//
// The server owns progress and scoring. The browser only keeps a copy of the
// feedback already received, in sessionStorage, so a reload or "Previous
// Question" can show it again (the API cannot return it a second time). If
// that copy doesn't match the current scenario list, the quiz is reset so
// browser and server agree.

import { ApiError, createApi } from "./api.js";

const STORE_KEY = "aiq.progress";
const LETTERS = ["A", "B", "C", "D", "E"];
const FEEDBACK = {
    3: { title: "Good choice! +3 points", cls: "feedback-good" },
    1: { title: "Partly risky. +1 point", cls: "feedback-partial" },
    0: { title: "Risky choice! +0 points", cls: "feedback-risky" },
};
const FEEDBACK_CLASSES = ["feedback-good", "feedback-partial", "feedback-risky"];

const root = document.getElementById("quizRoot");
const cfg = root.dataset;
const api = createApi({
    quiz: cfg.apiQuiz,
    answer: cfg.apiAnswer,
    finish: cfg.apiFinish,
    reset: cfg.apiReset,
});

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let scenarios = [];      // from GET /api/quiz
let answers = {};        // { [scenarioId]: { optionId, score, feedback } }
let view = 0;            // index of the scenario on screen
let pending = null;      // option id picked but not yet submitted
let busy = false;        // a request is in flight

const answerFor = (scenario) => answers[String(scenario.id)] || null;
const firstUnanswered = () => {
    const i = scenarios.findIndex((s) => !answerFor(s));
    return i === -1 ? scenarios.length : i;
};

// ---------------------------------------------------------------------------
// sessionStorage copy of answered feedback
// ---------------------------------------------------------------------------
function loadProgress() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(STORE_KEY));
        if (saved && Array.isArray(saved.ids) && saved.answers && typeof saved.answers === "object") {
            return saved;
        }
    } catch (_) { /* storage blocked or corrupt */ }
    return null;
}

function saveProgress() {
    try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify({
            ids: scenarios.map((s) => s.id),
            answers,
        }));
    } catch (_) { /* storage blocked: progress just won't survive a reload */ }
}

function clearProgress() {
    try { sessionStorage.removeItem(STORE_KEY); } catch (_) { /* ignore */ }
}

const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

// ---------------------------------------------------------------------------
// DOM helpers (textContent only, so scenario text can never inject HTML)
// ---------------------------------------------------------------------------
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
}

const show = (node, visible) => node.classList.toggle("d-none", !visible);

function img(src, className, width, height) {
    const node = el("img", className);
    node.src = src;
    node.width = width;
    node.height = height;
    node.alt = "";
    return node;
}

function indicator() {
    const span = el("span", "answer-indicator");
    span.append(img(cfg.imgEmpty, "ind-empty", 21, 21), img(cfg.imgFilled, "ind-filled", 21, 21));
    return span;
}

function button(label, variant, onClick, withBackArrow = false) {
    const node = el("button", `btn ${variant}`);
    node.type = "button";
    if (withBackArrow) node.append(img(cfg.imgBack, null, 21, 20));
    node.append(document.createTextNode(label));
    node.addEventListener("click", onClick);
    return node;
}

const previousButton = () =>
    button("Previous Question", "btn-outline-brand btn-border-2 btn-size-lg", () => goTo(view - 1), true);

function setBusy(value) {
    busy = value;
    $("quizActions").querySelectorAll("button").forEach((b) => {
        b.disabled = value || b.dataset.needsAnswer === "true";
        b.classList.toggle("is-busy", value);
    });
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------
function showError(message, offerRestart) {
    $("quizErrorText").textContent = message;
    show($("quizRestart"), Boolean(offerRestart));
    show($("quizError"), true);
    $("quizError").scrollIntoView({ block: "nearest" });
}

const hideError = () => show($("quizError"), false);

async function restart() {
    $("quizRestart").disabled = true;
    try {
        await api.reset();
    } catch (_) {
        $("quizRestart").disabled = false;
        showError("The quiz couldn't be restarted. Please check your connection and try again.", true);
        return;
    }
    clearProgress();
    window.location.reload();
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function goTo(index) {
    view = index;
    pending = null;
    render();
    window.scrollTo(0, 0);
    $("quizQuestion").focus();
}

function render() {
    const n = scenarios.length;
    const scenario = scenarios[view];
    const answered = answerFor(scenario);
    const current = firstUnanswered();
    // Looking back at an earlier question while a later one is still unanswered.
    // (current - 1 is the question just answered, which shows "Next Question".)
    const reviewingPrevious = current < n && view < current - 1;

    $("quizCount").textContent = `Question ${view + 1} of ${n}`;
    const progress = $("quizProgress");
    progress.max = n;
    progress.value = view + 1;
    progress.textContent = `${view + 1} of ${n}`;
    $("quizQuestion").textContent = scenario.question;
    $("quizContext").textContent = scenario.context || "";
    show($("quizContext"), Boolean(scenario.context));

    // Answer options
    const list = $("answerList");
    list.replaceChildren();
    scenario.options.forEach((option, i) => {
        const selected = answered ? answered.optionId === option.id : pending === option.id;
        const item = el("button", "answer-option");
        item.type = "button";
        item.setAttribute("role", "radio");
        item.setAttribute("aria-checked", selected ? "true" : "false");
        item.classList.toggle("is-selected", selected);
        if (answered) {
            item.classList.add("is-locked");
            item.disabled = true;
        } else {
            item.addEventListener("click", () => {
                if (busy) return;
                pending = option.id;
                render();
                list.children[i].focus();
            });
        }
        item.append(el("span", "answer-text", `${LETTERS[i] || i + 1}. ${option.text}`), indicator());
        list.append(item);
    });

    // Feedback
    const box = $("feedbackBox");
    box.classList.remove(...FEEDBACK_CLASSES);
    if (answered) {
        const style = FEEDBACK[answered.score] || { title: `+${answered.score} points`, cls: "feedback-partial" };
        box.classList.add(style.cls);
        $("feedbackTitle").textContent = style.title;
        $("feedbackText").textContent = answered.feedback;
    }
    show(box, Boolean(answered));
    show($("lockedNote"), reviewingPrevious);

    // Actions
    const actions = $("quizActions");
    actions.replaceChildren();
    actions.classList.toggle("quiz-actions-after-feedback", Boolean(answered));
    actions.classList.remove("button-row-stack");

    if (reviewingPrevious) {
        if (view > 0) actions.append(previousButton());
        actions.append(button(`Back to Question ${current + 1}`, "btn-brand btn-size-lg", () => goTo(current)));
    } else if (!answered) {
        const submit = button("Submit Answer", "btn-brand btn-size-lg", submitAnswer);
        submit.dataset.needsAnswer = String(pending === null);
        submit.disabled = pending === null;
        if (pending === null) submit.title = "Choose an answer first";
        actions.append(submit);
        if (view > 0) {
            actions.classList.add("button-row-stack");
            actions.append(previousButton());
        }
    } else if (view < n - 1) {
        if (view > 0) actions.append(previousButton());
        actions.append(button("Next Question", "btn-brand btn-size-lg", () => goTo(view + 1)));
    } else {
        if (n > 1) actions.append(previousButton());
        actions.append(button("View Results", "btn-brand btn-size-lg", finishQuiz));
    }
}

// ---------------------------------------------------------------------------
// API actions
// ---------------------------------------------------------------------------
async function submitAnswer() {
    if (pending === null || busy) return;
    const scenario = scenarios[view];
    hideError();
    setBusy(true);
    try {
        const result = await api.answer(pending);
        answers[String(scenario.id)] = { optionId: pending, score: result.score, feedback: result.feedback };
        pending = null;
        saveProgress();
        busy = false;
        render();
        $("feedbackBox").focus();
    } catch (err) {
        setBusy(false);
        if (err instanceof ApiError && err.status === 409) {
            showError("This question was already answered in another tab or window. Restart the quiz to continue.", true);
        } else if (err instanceof ApiError && err.status === 404) {
            showError("This question is no longer part of the quiz. Restart the quiz to continue.", true);
        } else {
            showError("Your answer couldn't be sent. Please check your connection and try again.", false);
        }
    }
}

async function finishQuiz() {
    if (busy) return;
    hideError();
    setBusy(true);
    try {
        await api.finish();
    } catch (err) {
        setBusy(false);
        // 400 "quiz not complete" after every displayed question is answered, or
        // 409 "quiz changed": the scenario set changed while the user was taking
        // the quiz. The server keeps the old answers until /reset (api-docs.md
        // caveats 4 and 7).
        if (err instanceof ApiError && (err.status === 400 || err.status === 409)) {
            showError("The quiz was updated while you were taking it, so your result can't be saved. Please restart the quiz.", true);
        } else {
            showError("Your results couldn't be saved. Please check your connection and try again.", false);
        }
        return;
    }
    clearProgress();
    window.location.href = cfg.resultsUrl;
}

// ---------------------------------------------------------------------------
// Start-up
// ---------------------------------------------------------------------------
async function start() {
    $("quizRestart").addEventListener("click", restart);

    try {
        scenarios = await api.getQuiz();
    } catch (_) {
        show($("quizLoading"), false);
        showError("The quiz couldn't be loaded. Please refresh the page to try again.", false);
        return;
    }
    show($("quizLoading"), false);

    if (!Array.isArray(scenarios) || scenarios.length === 0) {
        clearProgress();
        show($("quizEmpty"), true);
        return;
    }

    const saved = loadProgress();
    if (saved && sameIds(saved.ids, scenarios.map((s) => s.id))) {
        answers = saved.answers;
    } else {
        // No usable copy in the browser: clear anything the server session holds,
        // otherwise answering a scenario it already has would return 409.
        try {
            await api.reset();
        } catch (_) {
            showError("The quiz couldn't be started. Please refresh the page to try again.", false);
            return;
        }
        answers = {};
        saveProgress();
    }

    view = Math.min(firstUnanswered(), scenarios.length - 1);
    show($("quizBody"), true);
    render();
}

start();
