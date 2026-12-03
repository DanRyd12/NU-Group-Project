/* ==========================================================================
   AI Awareness – working prototype
   Plain JavaScript, no build step. Data lives in the browser:
   - localStorage: scenarios, current attempt, history, team, started count
   - sessionStorage: admin login
   Styling is done only by toggling classes, never inline styles.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------------------------------------------------------------------- */
  /* Constants and seed data                                                */
  /* ---------------------------------------------------------------------- */
  var KEYS = {
    scenarios: "aiq.scenarios",
    current: "aiq.current",
    history: "aiq.history",
    team: "aiq.team",
    started: "aiq.started",
    admin: "aiq.admin"
  };

  var ADMIN_USER = "admin";
  var ADMIN_PASS = "admin";
  var FINAL_PAGE = "10-final-question.html";

  var TOPICS = ["Personal Information", "Confidential Documents", "AI Privacy & Security"];

  var TEAMS = [
    { name: "Team Alpha", sum: 27.5 * 12, count: 12 },
    { name: "Team Beta", sum: 25.2 * 10, count: 10 },
    { name: "Team Gamma", sum: 22.8 * 11, count: 11 },
    { name: "Team Delta", sum: 19.6 * 9, count: 9 },
    { name: "Team Epsilon", sum: 16.4 * 8, count: 8 }
  ];

  /* Baseline (anonymous, aggregated) figures shown on the analytics page. */
  var SEED_STATS = { completed: 120, started: 141, scoreSum: 21 * 120 };
  var SEED_BELOW3 = {
    "001": 42, "002": 34, "003": 26, "004": 58, "005": 74,
    "006": 36, "007": 49, "008": 40, "009": 66, "010": 31
  };

  var FEEDBACK_TITLES = { 3: "Good choice! +3 points", 1: "Partly risky. +1 point", 0: "Risky choice! +0 points" };
  var FEEDBACK_CLASSES = { 3: "feedback-good", 1: "feedback-partial", 0: "feedback-risky" };
  var GENERIC_FEEDBACK = {
    3: "This is the safest option: it limits what you share and keeps sensitive information protected.",
    1: "This reduces some of the risk, but sensitive information could still be exposed.",
    0: "This could expose sensitive or confidential information to the AI service."
  };

  function a(text, score, feedback) {
    return { text: text, score: score, feedback: feedback };
  }

  var DEFAULT_SCENARIOS = [
    {
      id: "001", title: "Sharing personal data with AI", topic: "Personal Information",
      question: "You want AI to improve your CV. What should you do before sharing it?",
      context: "Your CV contains your full name, contact details and employment history.",
      answers: [
        a("Upload the CV exactly as it is.", 0, "Uploading the full CV exposes unnecessary personal information."),
        a("Remove unnecessary personal details.", 3, "Removing unnecessary personal information reduces exposure. However, you should still check the AI tool’s privacy policy and ensure the document is appropriate to share."),
        a("Share the CV using a different AI account.", 1, "Using another AI account does not prevent sensitive information from being shared.")
      ]
    },
    {
      id: "002", title: "Using unapproved AI tools", topic: "AI Privacy & Security",
      question: "Your team wants to use a new AI note-taking app that IT hasn’t approved. What should you do?",
      context: "A colleague says it saves hours and lots of people already use it.",
      answers: [
        a("Install it and connect it to your work calendar.", 0, "Unapproved tools may store meeting content on servers your organisation has not vetted."),
        a("Use it only for meetings that seem unimportant.", 1, "Even “unimportant” meetings can contain names, plans or confidential details."),
        a("Check with IT and use approved tools until it’s reviewed.", 3, "Approved tools have been checked for data protection, so your information is handled safely.")
      ]
    },
    {
      id: "003", title: "Sharing passwords or credentials", topic: "AI Privacy & Security",
      question: "A login script keeps failing and you want AI to help debug it. What should you do?",
      context: "The script contains your username, password and an API key.",
      answers: [
        a("Replace the credentials with placeholders before pasting.", 3, "Placeholders let the AI help with the code without ever seeing your secrets."),
        a("Paste it as it is, then delete the chat afterwards.", 0, "Deleting a chat does not guarantee the credentials were never stored or logged."),
        a("Paste it but remove only the password.", 1, "The API key and username are still sensitive and could be misused.")
      ]
    },
    {
      id: "004", title: "Uploading confidential documents", topic: "Confidential Documents",
      question: "Your manager asks you to summarise a confidential board report quickly. What should you do?",
      context: "The report is marked “Internal – Confidential”.",
      answers: [
        a("Upload it to a public AI chatbot for a quick summary.", 0, "Public AI tools may retain uploaded content, which could expose confidential information."),
        a("Use your organisation’s approved AI tool, following its guidance.", 3, "Approved tools are set up to protect confidential material, so this is the safest option."),
        a("Copy only the sections you think are less sensitive into a public AI tool.", 1, "It is hard to judge what is safe, and partial extracts can still reveal confidential details.")
      ]
    },
    {
      id: "005", title: "Sharing private source code", topic: "Confidential Documents",
      question: "You want AI to help fix a bug in your company’s private codebase. What should you share?",
      context: "The repository includes proprietary logic and configuration files.",
      answers: [
        a("Upload the whole repository so the AI has full context.", 0, "Sharing the full repository exposes proprietary code and any secrets in its configuration."),
        a("Paste the full file but rename the company.", 1, "Renaming the company does not protect proprietary logic or embedded secrets."),
        a("Paste a minimal, anonymised snippet that reproduces the bug.", 3, "A small, anonymised example gets you help while keeping proprietary code private.")
      ]
    },
    {
      id: "006", title: "Health information in prompts", topic: "Personal Information",
      question: "You want AI to help write an email explaining an absence from work. What should you include?",
      context: "The absence was due to a medical condition you’d rather keep private.",
      answers: [
        a("Describe your diagnosis in detail so the email is accurate.", 0, "Health information is highly sensitive and does not need to be shared with an AI tool."),
        a("Ask for a general template and add personal details yourself.", 3, "A template gets the job done without sharing any private health information."),
        a("Include the condition but leave out your name.", 1, "The condition is still sensitive, and other details could identify you.")
      ]
    },
    {
      id: "007", title: "Sharing other people’s data", topic: "Personal Information",
      question: "You want AI to analyse a spreadsheet of customer feedback. What should you do first?",
      context: "The spreadsheet includes customers’ names, email addresses and phone numbers.",
      answers: [
        a("Upload it with a request that the AI doesn’t remember it.", 1, "Asking the AI not to remember data does not control how the service stores it."),
        a("Remove or anonymise the personal columns before uploading.", 3, "Anonymising the data protects customers while still allowing useful analysis."),
        a("Upload it, since customers already gave their details to the company.", 0, "Customers did not agree to their details being shared with an AI service.")
      ]
    },
    {
      id: "008", title: "Unpublished research drafts", topic: "Confidential Documents",
      question: "You want AI feedback on an unpublished research paper you co-authored. What should you do?",
      context: "Your co-authors haven’t agreed to share the draft outside the group.",
      answers: [
        a("Upload only your own sections.", 1, "Your sections may still contain shared, unpublished findings."),
        a("Upload the full draft to get detailed feedback.", 0, "Sharing unpublished work without agreement can breach confidentiality and trust."),
        a("Ask your co-authors first and use an approved tool if they agree.", 3, "Getting agreement and using an approved tool respects everyone’s work.")
      ]
    },
    {
      id: "009", title: "Checking AI privacy settings", topic: "AI Privacy & Security",
      question: "You start using a free AI chatbot for everyday tasks. What should you do first?",
      context: "You haven’t looked at its settings or privacy policy yet.",
      answers: [
        a("Assume it’s safe because so many people use it.", 0, "Popularity doesn’t tell you how your data is stored or used."),
        a("Avoid sharing your name but otherwise use it freely.", 1, "Other details you share could still be stored or used for training."),
        a("Review its privacy policy and turn off history or training where possible.", 3, "Understanding and adjusting the settings puts you in control of your data.")
      ]
    },
    {
      id: "010", title: "Screenshots with sensitive details", topic: "AI Privacy & Security",
      question: "You want AI to explain an error shown in a screenshot of a work system. What should you do?",
      context: "The screenshot also shows customer records and internal web addresses.",
      answers: [
        a("Share the screenshot as it is.", 0, "The screenshot would expose customer records and internal system details."),
        a("Crop or blur everything except the error message before sharing.", 3, "Sharing only the error message gives the AI what it needs and nothing more."),
        a("Lower the image quality so the details are hard to read.", 1, "Low-quality images can often still be read or enhanced.")
      ]
    }
  ];

  /* ---------------------------------------------------------------------- */
  /* Storage helpers                                                        */
  /* ---------------------------------------------------------------------- */
  function read(store, key, fallback) {
    try {
      var raw = store.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function write(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* Storage full or unavailable: the prototype keeps working for this page view. */
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getScenarios() {
    var list = read(localStorage, KEYS.scenarios, null);
    if (!Array.isArray(list)) {
      list = clone(DEFAULT_SCENARIOS);
      write(localStorage, KEYS.scenarios, list);
    }
    return list;
  }

  function saveScenarios(list) {
    write(localStorage, KEYS.scenarios, list);
  }

  function getHistory() {
    var list = read(localStorage, KEYS.history, []);
    return Array.isArray(list) ? list : [];
  }

  function getTeam() {
    var team = read(localStorage, KEYS.team, null);
    var names = TEAMS.map(function (t) { return t.name; });
    if (names.indexOf(team) === -1) {
      team = names[Math.floor(Math.random() * names.length)];
      write(localStorage, KEYS.team, team);
    }
    return team;
  }

  function isAdmin() {
    return read(sessionStorage, KEYS.admin, false) === true;
  }

  /* ---------------------------------------------------------------------- */
  /* DOM helpers (textContent only, so stored text can never inject HTML)   */
  /* ---------------------------------------------------------------------- */
  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  function setText(id, text) {
    var node = $(id);
    if (node) {
      node.textContent = text;
    }
  }

  function show(node, visible) {
    if (node) {
      node.classList.toggle("d-none", !visible);
    }
  }

  function clear(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function param(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function emptyRow(tbody, cols, text) {
    var tr = el("tr");
    var td = el("td", "empty-row", text);
    td.colSpan = cols;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function arrowIcon() {
    var img = el("img");
    img.src = "img/arrow-back.svg";
    img.width = 21;
    img.height = 20;
    img.alt = "";
    return img;
  }

  function indicator() {
    var span = el("span", "answer-indicator");
    [["ind-empty", "img/selection-empty.svg"], ["ind-filled", "img/selection-filled.svg"]].forEach(function (pair) {
      var img = el("img", pair[0]);
      img.src = pair[1];
      img.width = 21;
      img.height = 21;
      img.alt = "";
      span.appendChild(img);
    });
    return span;
  }

  function makeButton(label, variant, onClick, icon) {
    var button = el("button", "btn " + variant);
    button.type = "button";
    if (icon) {
      button.appendChild(icon);
    }
    button.appendChild(document.createTextNode(label));
    button.addEventListener("click", onClick);
    return button;
  }

  /* ---------------------------------------------------------------------- */
  /* Scoring                                                                */
  /* ---------------------------------------------------------------------- */
  function bandsFor(max) {
    var strongMin = Math.ceil(max * 25 / 30);
    var devMin = Math.ceil(max * 15 / 30);
    return {
      strong: { min: strongMin, max: max },
      developing: { min: devMin, max: Math.max(devMin, strongMin - 1) },
      needs: { min: 0, max: Math.max(0, devMin - 1) }
    };
  }

  function levelFor(score, max) {
    var bands = bandsFor(max);
    if (score >= bands.strong.min) {
      return { key: "strong", label: "Strong Awareness", cls: "level-strong",
        desc: "You consistently make safe decisions when sharing information with AI tools. Keep it up!" };
    }
    if (score >= bands.developing.min) {
      return { key: "developing", label: "Developing Awareness", cls: "level-developing",
        desc: "You have a good understanding of responsible AI use, but there are some areas where you could improve" };
    }
    return { key: "needs", label: "Needs Improvement", cls: "level-needs",
      desc: "Several of your choices could expose sensitive information. The learning resources will help you build safer habits." };
  }

  function to30(score, max) {
    return max > 0 ? (score / max) * 30 : 0;
  }

  function oneDecimal(n) {
    return (Math.round(n * 10) / 10).toString();
  }

  function attemptTopics(attempt) {
    var totals = {};
    TOPICS.forEach(function (t) { totals[t] = { score: 0, max: 0 }; });
    attempt.questions.forEach(function (q) {
      var topic = totals[q.topic] ? q.topic : TOPICS[2];
      totals[topic].max += 3;
      totals[topic].score += q.answers[q.chosen].score;
    });
    return totals;
  }

  /* ---------------------------------------------------------------------- */
  /* Current attempt                                                        */
  /* ---------------------------------------------------------------------- */
  function startAttempt() {
    var scenarios = getScenarios();
    var attempt = {
      questions: clone(scenarios),
      answers: scenarios.map(function () { return null; }),
      index: 0,
      startedAt: new Date().toISOString()
    };
    write(localStorage, KEYS.current, attempt);
    write(localStorage, KEYS.started, read(localStorage, KEYS.started, 0) + 1);
    return attempt;
  }

  function getAttempt() {
    var attempt = read(localStorage, KEYS.current, null);
    if (!attempt || !Array.isArray(attempt.questions) || attempt.questions.length === 0) {
      return null;
    }
    return attempt;
  }

  function finishAttempt(attempt) {
    var score = 0;
    var questions = attempt.questions.map(function (q, i) {
      var copy = clone(q);
      copy.chosen = attempt.answers[i];
      score += copy.answers[copy.chosen].score;
      return copy;
    });
    var history = getHistory();
    history.push({
      date: new Date().toISOString(),
      score: score,
      max: questions.length * 3,
      team: getTeam(),
      questions: questions
    });
    write(localStorage, KEYS.history, history);
    localStorage.removeItem(KEYS.current);
  }

  /* ---------------------------------------------------------------------- */
  /* Quiz page                                                              */
  /* ---------------------------------------------------------------------- */
  function initQuiz() {
    if (getScenarios().length === 0) {
      var empty = $("quizEmpty");
      empty.textContent = "There are no quiz scenarios yet. An admin needs to add at least one scenario.";
      show(empty, true);
      show($("quizBody"), false);
      return;
    }

    var attempt = getAttempt() || startAttempt();
    var preset = document.body.getAttribute("data-preset") || "";
    var view = attempt.index;
    var pending = null;
    var n = attempt.questions.length;

    if (attempt.answers[attempt.index] === null) {
      var match = /^(select|submit):(\d)$/.exec(preset);
      if (match) {
        var choice = parseInt(match[2], 10);
        if (choice < attempt.questions[attempt.index].answers.length) {
          if (match[1] === "select") {
            pending = choice;
          } else {
            attempt.answers[attempt.index] = choice;
            write(localStorage, KEYS.current, attempt);
          }
        }
      }
    }

    function save() {
      write(localStorage, KEYS.current, attempt);
    }

    function goTo(index) {
      view = index;
      render();
      window.scrollTo(0, 0);
      $("quizQuestion").focus();
    }

    function render() {
      var q = attempt.questions[view];
      var chosen = attempt.answers[view];
      var answered = chosen !== null;
      var reviewingPrevious = view < attempt.index;

      setText("quizCount", "Question " + (view + 1) + " of " + n);
      var progress = $("quizProgress");
      progress.max = n;
      progress.value = view + 1;
      progress.textContent = (view + 1) + " of " + n;
      setText("quizQuestion", q.question);
      setText("quizContext", q.context || "");
      show($("quizContext"), Boolean(q.context));
      $("quizQuestion").tabIndex = -1;

      var list = $("answerList");
      clear(list);
      q.answers.forEach(function (ans, i) {
        var letter = String.fromCharCode(65 + i);
        var selected = answered ? chosen === i : pending === i;
        var button = el("button", "answer-option");
        button.type = "button";
        button.setAttribute("role", "radio");
        button.setAttribute("aria-checked", selected ? "true" : "false");
        button.classList.toggle("is-selected", selected);
        if (answered) {
          button.classList.add("is-locked");
          button.disabled = true;
        } else {
          button.addEventListener("click", function () {
            pending = i;
            render();
            list.children[i].focus();
          });
        }
        button.appendChild(el("span", "answer-text", letter + ". " + ans.text));
        button.appendChild(indicator());
        list.appendChild(button);
      });

      var box = $("feedbackBox");
      box.classList.remove("feedback-good", "feedback-partial", "feedback-risky");
      if (answered) {
        var picked = q.answers[chosen];
        box.classList.add(FEEDBACK_CLASSES[picked.score] || "feedback-partial");
        setText("feedbackTitle", FEEDBACK_TITLES[picked.score] || ("+" + picked.score + " points"));
        setText("feedbackText", picked.feedback || GENERIC_FEEDBACK[picked.score] || "");
      }
      show(box, answered);
      show($("lockedNote"), reviewingPrevious);

      var actions = $("quizActions");
      clear(actions);
      actions.classList.toggle("quiz-actions-after-feedback", answered);
      actions.classList.remove("button-row-stack");

      if (reviewingPrevious) {
        actions.appendChild(makeButton("Back to Question " + (attempt.index + 1), "btn-brand btn-size-lg", function () {
          goTo(attempt.index);
        }));
        if (view > 0) {
          actions.insertBefore(makeButton("Previous Question", "btn-outline-brand btn-border-2 btn-size-lg", function () {
            goTo(view - 1);
          }, arrowIcon()), actions.firstChild);
        }
        return;
      }

      if (!answered) {
        var submit = makeButton("Submit Answer", "btn-brand btn-size-lg", function () {
          if (pending === null) {
            return;
          }
          attempt.answers[view] = pending;
          pending = null;
          save();
          render();
          $("feedbackBox").focus();
        });
        submit.disabled = pending === null;
        actions.appendChild(submit);
        if (view > 0) {
          actions.classList.add("button-row-stack");
          actions.appendChild(makeButton("Previous Question", "btn-outline-brand btn-border-2 btn-size-lg", function () {
            goTo(view - 1);
          }, arrowIcon()));
        }
        return;
      }

      if (view < n - 1) {
        if (view > 0) {
          actions.appendChild(makeButton("Previous Question", "btn-outline-brand btn-border-2 btn-size-lg", function () {
            goTo(view - 1);
          }, arrowIcon()));
        }
        actions.appendChild(makeButton("Next Question", "btn-brand btn-size-lg", function () {
          attempt.index = view + 1;
          save();
          var onFinalPage = window.location.pathname.slice(-FINAL_PAGE.length) === FINAL_PAGE;
          if (attempt.index === n - 1 && !onFinalPage) {
            window.location.href = FINAL_PAGE;
            return;
          }
          pending = null;
          goTo(attempt.index);
        }));
        return;
      }

      if (n > 1) {
        actions.appendChild(makeButton("Previous Question", "btn-outline-brand btn-border-2 btn-size-lg", function () {
          goTo(view - 1);
        }, arrowIcon()));
      }
      actions.appendChild(makeButton("View Results", "btn-brand btn-size-lg", function () {
        finishAttempt(attempt);
        window.location.href = "14-detailed-results.html";
      }));
    }

    $("feedbackBox").tabIndex = -1;
    render();
  }

  /* ---------------------------------------------------------------------- */
  /* Results pages                                                          */
  /* ---------------------------------------------------------------------- */
  function renderScoreCard(last) {
    var level = levelFor(last.score, last.max);
    setText("scoreValue", last.score + "/" + last.max);
    var levelNode = $("scoreLevel");
    levelNode.textContent = level.label;
    levelNode.classList.add(level.cls);
    setText("scoreDesc", level.desc);
    return level;
  }

  function initResults(detailed) {
    var history = getHistory();
    if (history.length === 0) {
      show($("resultsEmpty"), true);
      show($("resultsContent"), false);
      return;
    }
    var last = history[history.length - 1];
    var level = renderScoreCard(last);

    if (!detailed) {
      var bands = bandsFor(last.max);
      Array.prototype.forEach.call(document.querySelectorAll("[data-band]"), function (row) {
        var key = row.getAttribute("data-band");
        row.querySelector("[data-band-range]").textContent = bands[key].min + "-" + bands[key].max;
        var current = key === level.key;
        row.classList.toggle("is-current", current);
        if (current) {
          row.setAttribute("aria-current", "true");
        }
      });
      return;
    }

    var totals = attemptTopics(last);
    var list = $("topicList");
    var weak = [];
    TOPICS.forEach(function (topic) {
      var t = totals[topic];
      if (t.max === 0) {
        return;
      }
      var wrap = el("div");
      var head = el("div", "topic-row-head");
      head.appendChild(el("span", null, topic));
      head.appendChild(el("span", null, t.score + "/" + t.max));
      var bar = el("progress", "app-progress app-progress-thin");
      bar.max = t.max;
      bar.value = t.score;
      bar.setAttribute("aria-label", topic + ": " + t.score + " of " + t.max);
      bar.textContent = t.score + "/" + t.max;
      wrap.appendChild(head);
      wrap.appendChild(bar);
      list.appendChild(wrap);
      if (t.score / t.max < 0.8) {
        weak.push(topic.toLowerCase().replace("ai ", "AI "));
      }
    });

    var text;
    if (weak.length === 0) {
      text = "Great work – you made safe choices across every topic. Keep applying these habits whenever you use AI tools.";
    } else {
      var joined = weak.length === 1 ? weak[0] : weak.slice(0, -1).join(", ") + " and " + weak[weak.length - 1];
      text = "Focus on " + joined + ". Review how sharing documents and personal information with AI tools can expose sensitive data.";
    }
    setText("improvementText", text);
  }

  /* ---------------------------------------------------------------------- */
  /* Question review                                                        */
  /* ---------------------------------------------------------------------- */
  function initReview() {
    var history = getHistory();
    if (history.length === 0) {
      var empty = $("quizEmpty");
      empty.textContent = "Complete the quiz first, then you can review your answers here.";
      show(empty, true);
      show($("quizBody"), false);
      return;
    }
    var last = history[history.length - 1];
    var n = last.questions.length;
    var index = Math.min(Math.max(parseInt(param("q"), 10) || 1, 1), n) - 1;
    var q = last.questions[index];
    var picked = q.answers[q.chosen];

    setText("quizCount", "Reviewing Question " + (index + 1) + " of " + n);
    var progress = $("quizProgress");
    progress.max = n;
    progress.value = index + 1;
    progress.textContent = (index + 1) + " of " + n;
    setText("quizQuestion", q.question);
    setText("quizContext", q.context || "");
    show($("quizContext"), Boolean(q.context));

    var list = $("answerList");
    q.answers.forEach(function (ans, i) {
      var row = el("div", "answer-option is-locked");
      row.setAttribute("role", "radio");
      row.setAttribute("aria-disabled", "true");
      row.setAttribute("aria-checked", i === q.chosen ? "true" : "false");
      row.classList.toggle("is-selected", i === q.chosen);
      row.appendChild(el("span", "answer-text", String.fromCharCode(65 + i) + ". " + ans.text));
      row.appendChild(indicator());
      list.appendChild(row);
    });

    var box = $("feedbackBox");
    box.classList.add(FEEDBACK_CLASSES[picked.score] || "feedback-partial");
    setText("feedbackTitle", FEEDBACK_TITLES[picked.score] || ("+" + picked.score + " points"));
    setText("feedbackText", picked.feedback || GENERIC_FEEDBACK[picked.score] || "");
    show(box, true);
    show($("lockedNote"), true);

    var actions = $("quizActions");
    actions.classList.add("quiz-actions-after-feedback");
    if (index > 0) {
      var prev = el("a", "btn btn-outline-brand btn-border-2 btn-size-lg");
      prev.href = "15-question-review.html?q=" + index;
      prev.appendChild(arrowIcon());
      prev.appendChild(document.createTextNode("Previous Question"));
      actions.appendChild(prev);
    }
    var next = el("a", "btn btn-brand btn-size-lg", index < n - 1 ? "Next Question Review" : "Finish Review");
    next.href = index < n - 1 ? "15-question-review.html?q=" + (index + 2) : "14-detailed-results.html";
    actions.appendChild(next);
  }

  /* ---------------------------------------------------------------------- */
  /* Leaderboard                                                            */
  /* ---------------------------------------------------------------------- */
  function initLeaderboard() {
    var myTeam = getTeam();
    var teams = TEAMS.map(function (t) { return { name: t.name, sum: t.sum, count: t.count }; });
    getHistory().forEach(function (attempt) {
      teams.forEach(function (t) {
        if (t.name === attempt.team) {
          t.sum += to30(attempt.score, attempt.max);
          t.count += 1;
        }
      });
    });
    teams.sort(function (x, y) { return (y.sum / y.count) - (x.sum / x.count); });

    var body = $("leaderboardBody");
    clear(body);
    teams.forEach(function (t, i) {
      var tr = el("tr");
      tr.appendChild(el("td", null, String(i + 1)));
      var name = el("td", null, t.name);
      if (t.name === myTeam) {
        name.appendChild(el("span", "team-pill", "Your team"));
      }
      tr.appendChild(name);
      tr.appendChild(el("td", null, (t.sum / t.count).toFixed(1) + "/30"));
      body.appendChild(tr);
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Progress history and retake                                            */
  /* ---------------------------------------------------------------------- */
  function formatDate(iso) {
    return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  }

  function signed(n) {
    var rounded = Math.round(n * 10) / 10;
    return (rounded > 0 ? "+" : "") + rounded;
  }

  function setTrend(node, diff) {
    node.classList.remove("is-positive", "is-negative", "is-neutral");
    node.classList.add(diff > 0 ? "is-positive" : (diff < 0 ? "is-negative" : "is-neutral"));
  }

  function initHistory() {
    var history = getHistory();
    var body = $("historyBody");
    clear(body);

    if (history.length === 0) {
      setText("latestScore", "–");
      setText("overallImprovement", "–");
      setTrend($("overallImprovement"), 0);
      setText("improvementCaption", "Complete the quiz to start tracking");
      emptyRow(body, 4, "You haven’t completed the quiz yet.");
      return;
    }

    var latest = history[history.length - 1];
    var first = history[0];
    setText("latestScore", latest.score + "/" + latest.max);
    if (history.length > 1) {
      var diff = to30(latest.score, latest.max) - to30(first.score, first.max);
      setText("overallImprovement", signed(diff));
      setTrend($("overallImprovement"), diff);
      setText("improvementCaption", "Since first attempt");
    } else {
      setText("overallImprovement", "–");
      setTrend($("overallImprovement"), 0);
      setText("improvementCaption", "Retake the quiz to compare");
    }

    for (var i = history.length - 1; i >= 0; i--) {
      var h = history[i];
      var tr = el("tr");
      tr.appendChild(el("td", null, String(i + 1)));
      tr.appendChild(el("td", null, formatDate(h.date)));
      tr.appendChild(el("td", null, h.score + "/" + h.max));
      var change = "-";
      var cls = null;
      if (i > 0) {
        var d = to30(h.score, h.max) - to30(history[i - 1].score, history[i - 1].max);
        change = d === 0 ? "0" : signed(d);
        cls = d > 0 ? "change-positive" : (d < 0 ? "change-negative" : null);
      }
      tr.appendChild(el("td", cls, change));
      body.appendChild(tr);
    }
  }

  function initRetake() {
    var history = getHistory();
    var diffNode = $("pointsDiff");
    diffNode.classList.remove("is-negative", "is-neutral");

    if (history.length === 0) {
      setText("previousScore", "–");
      setText("latestScore", "–");
      setText("pointsDiff", "No attempts yet");
      diffNode.classList.add("is-neutral");
      setText("pointsCaption", "Complete the quiz to start tracking your progress.");
      return;
    }

    var latest = history[history.length - 1];
    setText("latestScore", latest.score + "/" + latest.max);
    if (history.length === 1) {
      setText("previousScore", "–");
      setText("pointsDiff", "First attempt");
      diffNode.classList.add("is-neutral");
      setText("pointsCaption", "Retake the quiz to see how much you have improved.");
      return;
    }

    var previous = history[history.length - 2];
    setText("previousScore", previous.score + "/" + previous.max);
    var diff = to30(latest.score, latest.max) - to30(previous.score, previous.max);
    var abs = Math.abs(Math.round(diff * 10) / 10);
    if (diff > 0) {
      setText("pointsDiff", "+" + abs + (abs === 1 ? " Point" : " Points"));
      setText("pointsCaption", "Improvement since your previous attempt");
    } else if (diff < 0) {
      setText("pointsDiff", "−" + abs + (abs === 1 ? " Point" : " Points"));
      diffNode.classList.add("is-negative");
      setText("pointsCaption", "Change since your previous attempt");
    } else {
      setText("pointsDiff", "No change");
      diffNode.classList.add("is-neutral");
      setText("pointsCaption", "Same score as your previous attempt");
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Admin                                                                  */
  /* ---------------------------------------------------------------------- */
  function requireAdmin() {
    if (!isAdmin()) {
      window.location.replace("05-admin-login.html");
      return false;
    }
    return true;
  }

  function initLogin() {
    if (isAdmin()) {
      window.location.replace("06-scenario-management.html");
      return;
    }
    var form = $("loginForm");
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var user = $("username").value.trim();
      var pass = $("password").value;
      if (user === ADMIN_USER && pass === ADMIN_PASS) {
        write(sessionStorage, KEYS.admin, true);
        window.location.href = "06-scenario-management.html";
        return;
      }
      show($("loginError"), true);
      $("password").value = "";
      $("password").focus();
    });
  }

  function renderScenarioRows(withLinks) {
    var body = $("scenarioBody");
    clear(body);
    var list = getScenarios();
    if (list.length === 0) {
      emptyRow(body, 4, "No scenarios yet. Use “+ Add Scenario” to create one.");
      return;
    }
    list.forEach(function (s) {
      var tr = el("tr");
      tr.appendChild(el("td", null, s.id));
      tr.appendChild(el("td", null, s.title));
      var editCell = el("td");
      var delCell = el("td");
      if (withLinks) {
        var edit = el("a", "table-link-edit", "Edit");
        edit.href = "08-edit-scenario.html?id=" + encodeURIComponent(s.id);
        edit.setAttribute("aria-label", "Edit scenario " + s.id);
        var del = el("a", "table-link-delete", "Delete");
        del.href = "09-delete-confirmation.html?id=" + encodeURIComponent(s.id);
        del.setAttribute("aria-label", "Delete scenario " + s.id);
        editCell.appendChild(edit);
        delCell.appendChild(del);
      } else {
        editCell.appendChild(el("span", "table-link-edit", "Edit"));
        delCell.appendChild(el("span", "table-link-delete", "Delete"));
      }
      tr.appendChild(editCell);
      tr.appendChild(delCell);
      body.appendChild(tr);
    });
  }

  function nextId(list) {
    var max = 0;
    list.forEach(function (s) {
      var n = parseInt(s.id, 10);
      if (n > max) {
        max = n;
      }
    });
    return String(max + 1).padStart(3, "0");
  }

  function makeTitle(question) {
    var clean = question.replace(/\s+/g, " ").trim();
    return clean.length > 45 ? clean.slice(0, 42).trim() + "…" : clean;
  }

  function initScenarioForm() {
    var form = $("scenarioForm");
    var mode = form.getAttribute("data-mode");
    var list = getScenarios();
    var letters = ["A", "B", "C"];
    var existing = null;

    if (mode === "edit") {
      var id = param("id") || (list[0] && list[0].id);
      existing = list.filter(function (s) { return s.id === id; })[0] || null;
      if (!existing) {
        window.location.replace("06-scenario-management.html");
        return;
      }
      $("question").value = existing.question;
      $("topic").value = existing.topic;
      letters.forEach(function (letter, i) {
        var ans = existing.answers[i] || { text: "", score: 0 };
        $("answer" + letter).value = ans.text;
        $("score" + letter).value = ans.score;
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var errors = [];
      var question = $("question").value.trim();
      if (!question) {
        errors.push("Enter the scenario question.");
      }
      var answers = letters.map(function (letter, i) {
        var text = $("answer" + letter).value.trim();
        var raw = $("score" + letter).value.trim();
        var score = Number(raw);
        if (!text) {
          errors.push("Enter answer " + letter + ".");
        }
        if (raw === "" || [0, 1, 3].indexOf(score) === -1) {
          errors.push("The score for answer " + letter + " must be 0, 1 or 3.");
        }
        var keepFeedback = existing && existing.answers[i] && existing.answers[i].text === text &&
          existing.answers[i].score === score;
        return { text: text, score: score, feedback: keepFeedback ? existing.answers[i].feedback : "" };
      });

      var errorBox = $("formError");
      if (errors.length) {
        clear(errorBox);
        var ul = el("ul", "mb-0");
        errors.forEach(function (msg) { ul.appendChild(el("li", null, msg)); });
        errorBox.appendChild(ul);
        show(errorBox, true);
        errorBox.focus();
        return;
      }

      if (existing) {
        var questionChanged = existing.question !== question;
        existing.question = question;
        existing.topic = $("topic").value;
        existing.answers = answers;
        if (questionChanged) {
          existing.context = "";
          existing.title = makeTitle(question);
        }
      } else {
        list.push({
          id: nextId(list),
          title: makeTitle(question),
          topic: $("topic").value,
          question: question,
          context: "",
          answers: answers
        });
      }
      saveScenarios(list);
      window.location.href = "06-scenario-management.html";
    });
    $("formError").tabIndex = -1;
  }

  function initDelete() {
    renderScenarioRows(false);
    var list = getScenarios();
    var id = param("id");
    var target = list.filter(function (s) { return s.id === id; })[0];
    if (!target) {
      window.location.replace("06-scenario-management.html");
      return;
    }
    setText("deleteName", target.id + " – " + target.title);
    var confirm = $("confirmDelete");
    confirm.addEventListener("click", function () {
      saveScenarios(getScenarios().filter(function (s) { return s.id !== id; }));
      window.location.href = "06-scenario-management.html";
    });
    confirm.focus();
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        window.location.href = "06-scenario-management.html";
      }
    });
  }

  function initAnalytics() {
    var history = getHistory();
    var completed = SEED_STATS.completed + history.length;
    var started = Math.max(SEED_STATS.started + read(localStorage, KEYS.started, 0), completed);
    var sum30 = SEED_STATS.scoreSum;
    var perScenario = {};

    history.forEach(function (attempt) {
      sum30 += to30(attempt.score, attempt.max);
      attempt.questions.forEach(function (q) {
        var stat = perScenario[q.id] || (perScenario[q.id] = { below: 0, total: 0 });
        stat.total += 1;
        if (q.answers[q.chosen].score < 3) {
          stat.below += 1;
        }
      });
    });

    setText("statCompleted", String(completed));
    setText("statAverage", oneDecimal(sum30 / completed) + "/30");
    setText("statCompletion", Math.round((completed / started) * 100) + "%");

    var rows = getScenarios().map(function (s) {
      var local = perScenario[s.id] || { below: 0, total: 0 };
      var seeded = Object.prototype.hasOwnProperty.call(SEED_BELOW3, s.id);
      var below = local.below + (seeded ? SEED_BELOW3[s.id] : 0);
      var total = local.total + (seeded ? SEED_STATS.completed : 0);
      return { id: s.id, title: s.title, pct: total ? Math.round((below / total) * 100) : null };
    });
    rows.sort(function (x, y) { return (y.pct === null ? -1 : y.pct) - (x.pct === null ? -1 : x.pct); });

    var body = $("analyticsBody");
    clear(body);
    if (rows.length === 0) {
      emptyRow(body, 4, "No scenarios to report on.");
      return;
    }
    rows.forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("td", null, r.id));
      tr.appendChild(el("td", null, r.title));
      tr.appendChild(el("td", null, r.pct === null ? "No responses yet" : r.pct + "%"));
      var label = "–";
      var cls = null;
      if (r.pct !== null) {
        if (r.pct >= 50) { label = "High"; cls = "priority-high"; }
        else if (r.pct >= 35) { label = "Medium"; cls = "priority-medium"; }
        else { label = "Low"; cls = "priority-low"; }
      }
      tr.appendChild(el("td", cls, label));
      body.appendChild(tr);
    });
  }

  /* ---------------------------------------------------------------------- */
  /* Global actions and router                                              */
  /* ---------------------------------------------------------------------- */
  document.addEventListener("click", function (event) {
    var target = event.target.closest("[data-action]");
    if (!target) {
      return;
    }
    var action = target.getAttribute("data-action");
    if (action === "start-quiz") {
      localStorage.removeItem(KEYS.current);
    } else if (action === "logout") {
      sessionStorage.removeItem(KEYS.admin);
    }
  });

  var routes = {
    "home": function () { setText("questionCount", String(getScenarios().length)); },
    "quiz": initQuiz,
    "results": function () { initResults(false); },
    "detailed-results": function () { initResults(true); },
    "review": initReview,
    "leaderboard": initLeaderboard,
    "history": initHistory,
    "retake": initRetake,
    "admin-login": initLogin,
    "scenarios": function () { if (requireAdmin()) { renderScenarioRows(true); } },
    "scenario-form": function () { if (requireAdmin()) { initScenarioForm(); } },
    "delete-scenario": function () { if (requireAdmin()) { initDelete(); } },
    "analytics": function () { if (requireAdmin()) { initAnalytics(); } }
  };

  var key = document.body.getAttribute("data-page");
  if (routes[key]) {
    routes[key]();
  }
})();
