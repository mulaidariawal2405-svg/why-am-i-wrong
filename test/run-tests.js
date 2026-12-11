// Node test harness for the diagnostic engine.
// Loads misconceptions.json, runs every test case through diagnose(),
// and checks: (1) the wrong answer is diagnosed as the right
// misconception, (2) the correct answer is accepted as correct.
// Also checks every fix-it problem the same way.
// Usage: node test/run-tests.js
// Exit code 0 when all assertions pass, 1 otherwise.
const fs = require("fs");
const path = require("path");
const engine = require("../engine.js");

const dataPath = path.join(__dirname, "..", "misconceptions.json");
const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const taxonomy = data.taxonomy;

let passed = 0;
let failed = 0;
const failures = [];

function check(label, condition, detail) {
  if (condition) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(label + " :: " + detail);
    console.log("FAIL: " + label + " :: " + detail);
  }
}

taxonomy.forEach(function (entry) {
  entry.testCases.forEach(function (tc, index) {
    var label = entry.id + " case " + (index + 1) + " (" + tc.problem + ")";
    var wrongResult = engine.diagnose(tc.problem, tc.wrongAnswer, taxonomy);
    check(
      label + " wrong answer diagnosed",
      wrongResult.status === "misconception" && wrongResult.id === entry.id,
      "expected misconception " + entry.id + ", got " + JSON.stringify(wrongResult)
    );
    var rightResult = engine.diagnose(tc.problem, tc.correctAnswer, taxonomy);
    check(
      label + " correct answer accepted",
      rightResult.status === "correct",
      "expected correct, got " + JSON.stringify(rightResult)
    );
  });

  var fix = entry.fixProblem;
  var fixLabel = entry.id + " fix problem (" + fix.problem + ")";
  var fixCorrect = engine.diagnose(fix.problem, fix.correctAnswer, taxonomy);
  check(
    fixLabel + " correct answer accepted",
    fixCorrect.status === "correct",
    "expected correct, got " + JSON.stringify(fixCorrect)
  );
  // The fix problem must also be diagnosable: compute the classic wrong
  // answer for its shape and confirm the engine names this misconception.
  var parsed = engine.parseProblem(fix.problem);
  if (parsed && parsed.wrong.length > 0) {
    var wrongValue = parsed.wrong[0].value;
    var fixWrong = engine.diagnose(fix.problem, wrongValue, taxonomy);
    check(
      fixLabel + " wrong answer diagnosed",
      fixWrong.status === "misconception" && fixWrong.id === entry.id,
      "expected misconception " + entry.id + " for wrong answer " + wrongValue + ", got " + JSON.stringify(fixWrong)
    );
  } else {
    check(fixLabel + " has a computable wrong answer", false, "no wrong pattern for this shape");
  }
});

// Spot checks for answer normalization.
var normCases = [
  ["3/4", "0.75", true],
  ["2/6", "1/3", true],
  ["3x + 6", "6+3x", true],
  ["3x+6", "3x + 6", true],
  ["x = 7", "7", true],
  ["2", "3", false],
  ["3x + 2", "3x + 6", false]
];
normCases.forEach(function (c, i) {
  var a = engine.parseAnswer(c[0]);
  var b = engine.parseAnswer(c[1]);
  check(
    "normalization " + (i + 1) + " (" + c[0] + " vs " + c[1] + ")",
    engine.answersEqual(a, b) === c[2],
    "expected equal=" + c[2]
  );
});

// Free-form shapes the engine must parse (same shapes as the bank).
var freeForm = [
  ["5/6 + 1/6", "1/2", "f1"],
  ["5/6 - 1/3", "4/3", "f1"],
  ["2/5 ÷ 3/5", "6/25", "f3"],
  ["4 × 3/7", "12/28", "f4"],
  ["x + 11 = 30", "41", "a1"],
  ["5(x - 2)", "5x - 2", "a2"],
  ["x / 3 = 9", "3", "a3"],
  ["4^2", "8", "a4"],
  ["9 ÷ 0.5", "4.5", "a5"]
];
freeForm.forEach(function (c, i) {
  var r = engine.diagnose(c[0], c[1], taxonomy);
  check(
    "free-form " + (i + 1) + " (" + c[0] + " = " + c[1] + ")",
    r.status === "misconception" && r.id === c[2],
    "expected misconception " + c[2] + ", got " + JSON.stringify(r)
  );
});

// A wrong answer that matches no known pattern must be reported honestly.
var unknown = engine.diagnose("1/2 + 1/4", "7/8", taxonomy);
check(
  "unknown pattern reported honestly",
  unknown.status === "unrecognized" && unknown.correctAnswer === "3/4",
  "expected unrecognized with correct answer 3/4, got " + JSON.stringify(unknown)
);

console.log("");
console.log("Assertions passed: " + passed);
console.log("Assertions failed: " + failed);
if (failures.length > 0) {
  console.log("Failures:");
  failures.forEach(function (f) { console.log(" - " + f); });
  process.exit(1);
} else {
  console.log("All tests passed.");
}
