// Why Am I Wrong? Browser UI.
// Loads misconceptions.json, wires the diagnose form, the fix-it flow,
// the pattern cards, and the localStorage history dashboard.
// The engine (engine.js) does all diagnosis. This file only renders.
(function () {
  "use strict";

  var HISTORY_KEY = "waiw-history-v1";
  var data = null;
  var byId = {};

  var problemInput = document.getElementById("problemInput");
  var answerInput = document.getElementById("answerInput");
  var stepsSelect = document.getElementById("stepsSelect");
  var stepsText = document.getElementById("stepsText");
  var resultCard = document.getElementById("resultCard");

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(entries) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
    } catch (e) {
      // Storage full or unavailable. History is a nice extra, not core.
    }
  }

  function logEvent(entry) {
    var entries = loadHistory();
    entries.unshift(entry);
    saveHistory(entries.slice(0, 100));
    renderMap();
  }

  function renderPatterns() {
    var grid = document.getElementById("patternsGrid");
    grid.innerHTML = "";
    data.forEach(function (entry) {
      var card = document.createElement("article");
      card.className = "pattern-card";
      card.innerHTML =
        '<span class="pattern-topic">' + esc(entry.topic) + '</span>' +
        "<h3>" + esc(entry.name) + "</h3>" +
        "<p>" + esc(entry.studentThinking) + "</p>" +
        '<button class="btn-secondary try-btn" type="button" data-id="' + esc(entry.id) + '">Try its sample problem</button>';
      grid.appendChild(card);
    });
    grid.addEventListener("click", function (event) {
      var btn = event.target.closest(".try-btn");
      if (!btn) return;
      var entry = byId[btn.getAttribute("data-id")];
      if (!entry) return;
      problemInput.value = entry.testCases[0].problem;
      answerInput.value = entry.testCases[0].wrongAnswer;
      stepsSelect.value = "";
      stepsText.value = "";
      document.getElementById("diagnose").scrollIntoView({ behavior: "smooth" });
      answerInput.focus();
    });
  }

  function renderStepsSelect() {
    data.forEach(function (entry) {
      var opt = document.createElement("option");
      opt.value = entry.id;
      opt.textContent = entry.stepLabel;
      stepsSelect.appendChild(opt);
    });
  }

  function renderMap() {
    var entries = loadHistory();
    var diagnoses = entries.filter(function (e) { return e.kind === "diagnosis"; });
    var cleared = entries.filter(function (e) { return e.kind === "cleared"; });
    document.getElementById("statsTotal").textContent = String(diagnoses.length);
    document.getElementById("statsCleared").textContent = String(cleared.length);

    var counts = {};
    diagnoses.forEach(function (e) {
      counts[e.misconceptionId] = (counts[e.misconceptionId] || 0) + 1;
    });
    var topId = null;
    var topCount = 0;
    Object.keys(counts).forEach(function (id) {
      if (counts[id] > topCount) {
        topCount = counts[id];
        topId = id;
      }
    });
    document.getElementById("statsTop").textContent = topId ? byId[topId].name : "None yet";

    var bars = document.getElementById("barsContainer");
    bars.innerHTML = "";
    var max = 1;
    Object.keys(counts).forEach(function (id) {
      if (counts[id] > max) max = counts[id];
    });
    data.forEach(function (entry) {
      var n = counts[entry.id] || 0;
      var row = document.createElement("div");
      row.className = "bar-row";
      row.innerHTML =
        '<span class="bar-label">' + esc(entry.name) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + Math.round((n / max) * 100) + '%"></span></span>' +
        '<span class="bar-count">' + n + "</span>";
      bars.appendChild(row);
    });

    var list = document.getElementById("historyList");
    list.innerHTML = "";
    if (entries.length === 0) {
      var li = document.createElement("li");
      li.textContent = "No diagnoses yet. Try a sample problem above.";
      list.appendChild(li);
      return;
    }
    entries.slice(0, 10).forEach(function (e) {
      var item = document.createElement("li");
      var when = new Date(e.at).toLocaleString();
      if (e.kind === "cleared") {
        item.textContent = when + "  Fix-it solved for " + byId[e.misconceptionId].name + ": " + e.problem;
      } else {
        item.textContent = when + "  " + e.problem + " = " + e.answer + "  (" + byId[e.misconceptionId].name + ")";
      }
      list.appendChild(item);
    });
  }

  function showResult(html) {
    resultCard.hidden = false;
    resultCard.innerHTML = html;
    resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderDiagnosis(result, problem, answer) {
    if (result.status === "empty") {
      showResult('<p class="result-empty">Type a problem and your answer first.</p>');
      return;
    }
    if (result.status === "correct") {
      showResult(
        '<h3 class="result-title result-good">Correct.</h3>' +
        "<p>The correct answer is <strong>" + esc(result.correctAnswer) + "</strong>. No misconception detected here.</p>"
      );
      return;
    }
    if (result.status === "misconception") {
      var entry = byId[result.id];
      var howNote = "";
      if (result.how === "steps" || result.how === "keywords") {
        howNote = "<p class=\"result-note\">This diagnosis comes from the steps you described, not from the numbers, so double-check it against the explanation below.</p>";
      }
      var fix = entry.fixProblem;
      showResult(
        '<h3 class="result-title result-bad">Diagnosis: ' + esc(entry.name) + '</h3>' +
        '<p class="result-topic">' + esc(entry.topic) + '</p>' +
        howNote +
        "<p><strong>What you seem to think:</strong> " + esc(entry.studentThinking) + "</p>" +
        "<p><strong>Why it fails:</strong> " + esc(entry.explanation) + "</p>" +
        "<p><strong>Check it yourself:</strong> " + esc(entry.counterexample) + "</p>" +
        '<div class="fix-box">' +
        "<h4>Fix it: one problem, same trap</h4>" +
        "<p><strong>" + esc(fix.problem) + "</strong></p>" +
        '<p class="field-help">Hint: ' + esc(fix.hint) + "</p>" +
        '<form id="fixForm">' +
        '<label for="fixInput">Your answer</label>' +
        '<input id="fixInput" type="text" autocomplete="off" placeholder="Type your answer">' +
        '<button class="btn-primary" type="submit">Check my fix</button>' +
        "</form>" +
        '<p id="fixFeedback" class="fix-feedback"></p>' +
        "</div>"
      );
      logEvent({
        kind: "diagnosis",
        at: new Date().toISOString(),
        problem: problem,
        answer: answer,
        misconceptionId: result.id
      });
      var fixForm = document.getElementById("fixForm");
      fixForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var fixAnswer = document.getElementById("fixInput").value;
        var feedback = document.getElementById("fixFeedback");
        var fixResult = MisconceptionEngine.diagnose(fix.problem, fixAnswer, data);
        if (fixResult.status === "correct") {
          feedback.textContent = "Fixed. That one is clear. The same trap will not catch you here again.";
          feedback.className = "fix-feedback fix-good";
          logEvent({
            kind: "cleared",
            at: new Date().toISOString(),
            problem: fix.problem,
            answer: fixAnswer,
            misconceptionId: result.id
          });
        } else if (fixResult.status === "misconception" && fixResult.id === result.id) {
          feedback.textContent = "Same trap again. Read the counterexample once more, then try a different step.";
          feedback.className = "fix-feedback fix-bad";
        } else if (fixResult.status === "misconception") {
          feedback.textContent = "That answer points to a different pattern. The correct answer is " + fixResult.correctAnswer + ".";
          feedback.className = "fix-feedback fix-bad";
        } else {
          feedback.textContent = "Not quite. The correct answer is " + (fixResult.correctAnswer || fix.correctAnswer) + ". Compare your steps with the explanation above.";
          feedback.className = "fix-feedback fix-bad";
        }
      });
      return;
    }
    // Unrecognized.
    var correctLine = result.correctAnswer
      ? "<p>The correct answer is <strong>" + esc(result.correctAnswer) + "</strong>. Your answer is wrong, but it does not match any of the 10 patterns this app knows.</p>"
      : "<p>I could not read this problem shape yet, so I cannot name a pattern from the numbers alone.</p>";
    showResult(
      '<h3 class="result-title result-unknown">Not recognized yet</h3>' +
      correctLine +
      "<p>Compare your steps with the 10 patterns below, or use the \"How did you get it?\" list to name the move you made. The app never guesses a diagnosis it cannot support.</p>"
    );
  }

  function init() {
    fetch("misconceptions.json")
      .then(function (resp) { return resp.json(); })
      .then(function (json) {
        data = json.taxonomy;
        data.forEach(function (entry) { byId[entry.id] = entry; });
        renderPatterns();
        renderStepsSelect();
        renderMap();
      })
      .catch(function () {
        resultCard.hidden = false;
        resultCard.innerHTML = "<p>Could not load the misconception data. Please reload the page.</p>";
      });

    document.getElementById("diagnoseForm").addEventListener("submit", function (event) {
      event.preventDefault();
      if (!data) return;
      var problem = problemInput.value;
      var answer = answerInput.value;
      var options = {};
      if (stepsSelect.value) options.stepId = stepsSelect.value;
      if (stepsText.value.trim()) options.stepsText = stepsText.value;
      var result = MisconceptionEngine.diagnose(problem, answer, data, options);
      renderDiagnosis(result, problem, answer);
    });

    document.getElementById("sampleRow").addEventListener("click", function (event) {
      var btn = event.target.closest(".sample-btn");
      if (!btn) return;
      problemInput.value = btn.getAttribute("data-problem");
      answerInput.value = btn.getAttribute("data-answer");
      stepsSelect.value = "";
      stepsText.value = "";
      document.getElementById("diagnoseForm").dispatchEvent(new Event("submit", { cancelable: true }));
    });

    document.getElementById("clearHistoryBtn").addEventListener("click", function () {
      saveHistory([]);
      renderMap();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
