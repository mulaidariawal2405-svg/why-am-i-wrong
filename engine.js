// Why Am I Wrong? Diagnostic engine.
// Pure logic, no DOM. Works in the browser as a plain script and in Node
// via require(). All matching is deterministic rule-based matching, no LLM,
// no network, no guessing. If a pattern is not recognized the engine says
// so instead of inventing a diagnosis.
var MisconceptionEngine = (function () {
  "use strict";

  // ---------- rational arithmetic (exact, small integers) ----------
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a || 1;
  }

  function rat(n, d) {
    if (d === 0) return null;
    if (d < 0) {
      n = -n;
      d = -d;
    }
    var g = gcd(n, d);
    return { n: n / g, d: d / g };
  }

  function ratAdd(a, b) { return rat(a.n * b.d + b.n * a.d, a.d * b.d); }
  function ratSub(a, b) { return rat(a.n * b.d - b.n * a.d, a.d * b.d); }
  function ratMul(a, b) { return rat(a.n * b.n, a.d * b.d); }
  function ratDiv(a, b) {
    if (b.n === 0) return null;
    return rat(a.n * b.d, a.d * b.n);
  }
  function ratEq(a, b) { return a !== null && b !== null && a.n === b.n && a.d === b.d; }
  function ratCmp(a, b) {
    var left = a.n * b.d;
    var right = b.n * a.d;
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  }
  function ratToString(r) {
    if (r === null) return "undefined";
    if (r.d === 1) return String(r.n);
    return r.n + "/" + r.d;
  }

  // Parse "3", "-2", "3/4", "0.75", ".5", "3 1/2". Returns {n, d} or null.
  function parseRational(text) {
    if (typeof text !== "string") return null;
    var s = text.trim();
    if (s === "") return null;
    var mixed = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
      var whole = parseInt(mixed[1], 10);
      var num = parseInt(mixed[2], 10);
      var den = parseInt(mixed[3], 10);
      if (den === 0) return null;
      var sign = whole < 0 ? -1 : 1;
      return rat(sign * (Math.abs(whole) * den + num), den);
    }
    var frac = s.match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
    if (frac) {
      var d = parseInt(frac[2], 10);
      if (d === 0) return null;
      return rat(parseInt(frac[1], 10), d);
    }
    var dec = s.match(/^(-?)(\d*)\.(\d+)$/);
    if (dec) {
      var intPart = dec[2] === "" ? 0 : parseInt(dec[2], 10);
      var fracPart = dec[3];
      var denom = Math.pow(10, fracPart.length);
      var numer = intPart * denom + parseInt(fracPart, 10);
      return rat(dec[1] === "-" ? -numer : numer, denom);
    }
    var integer = s.match(/^(-?\d+)$/);
    if (integer) return rat(parseInt(integer[1], 10), 1);
    return null;
  }

  // Parse a linear expression "3x + 6", "2x - 10", "6 + 3x", "7".
  // Returns {x: coeff, c: constant} or null.
  function parseLinear(text) {
    if (typeof text !== "string") return null;
    var s = text.trim().toLowerCase();
    s = s.replace(/^x\s*=\s*/, "");
    s = s.replace(/\s+/g, "");
    if (s === "") return null;
    var r = parseRational(s);
    if (r !== null) return { x: 0, c: r.n / r.d, exact: r };
    var m = s.match(/^([+-]?\d*)x([+-]\d+)?$/);
    if (m) {
      var coeff = m[1] === "" || m[1] === "+" ? 1 : (m[1] === "-" ? -1 : parseInt(m[1], 10));
      var constant = m[2] ? parseInt(m[2], 10) : 0;
      return { x: coeff, c: constant, exact: null };
    }
    var m2 = s.match(/^([+-]?\d+)([+-]\d*)x$/);
    if (m2) {
      return { x: m2[2] === "" || m2[2] === "+" ? 1 : (m2[2] === "-" ? -1 : parseInt(m2[2], 10)), c: parseInt(m2[1], 10), exact: null };
    }
    return null;
  }

  // Normalize a student answer into a comparable value.
  // Returns {kind: "rational", value} | {kind: "expr", x, c} | {kind: "text", value} | null.
  function parseAnswer(text) {
    if (typeof text !== "string") return null;
    var s = text.trim();
    if (s === "") return null;
    var r = parseRational(s);
    if (r !== null) return { kind: "rational", value: r };
    var lin = parseLinear(s);
    if (lin !== null) return { kind: "expr", x: lin.x, c: lin.c };
    return { kind: "text", value: s.toLowerCase().replace(/\s+/g, "") };
  }

  function answersEqual(a, b) {
    if (a === null || b === null) return false;
    if (a.kind === "rational" && b.kind === "rational") return ratEq(a.value, b.value);
    if (a.kind === "expr" && b.kind === "expr") return a.x === b.x && a.c === b.c;
    if (a.kind === "rational" && b.kind === "expr" && b.x === 0) {
      return ratEq(a.value, rat(b.c, 1));
    }
    if (a.kind === "expr" && a.x === 0 && b.kind === "rational") {
      return ratEq(rat(a.c, 1), b.value);
    }
    if (a.kind === "text" && b.kind === "text") return a.value === b.value;
    return false;
  }

  function answerToString(parsed) {
    if (parsed === null) return "";
    if (parsed.kind === "rational") return ratToString(parsed.value);
    if (parsed.kind === "expr") {
      if (parsed.x === 0) return String(parsed.c);
      var out = (parsed.x === 1 ? "x" : (parsed.x === -1 ? "-x" : parsed.x + "x"));
      if (parsed.c > 0) out += " + " + parsed.c;
      if (parsed.c < 0) out += " - " + Math.abs(parsed.c);
      return out;
    }
    return parsed.value;
  }

  // ---------- problem shape parsing ----------
  // Each shape returns {shape, correct, wrong: [{id, value}], display}
  // where correct and wrong values are parseAnswer-compatible strings.
  function fracToken(s) {
    // A fraction, decimal, or integer token inside a problem.
    var r = parseRational(s.trim());
    return r;
  }

  function parseProblem(problemText) {
    if (typeof problemText !== "string") return null;
    var text = problemText.trim();
    if (text === "") return null;
    var lower = text.toLowerCase();
    var m;

    // Shape: comparison, "Which is bigger: 1/4 or 1/8?"
    m = lower.match(/which is (?:bigger|greater|larger)[^0-9]*(-?\d+\s*\/\s*-?\d+|-?\d+(?:\.\d+)?)\s*(?:or|,)\s*(-?\d+\s*\/\s*-?\d+|-?\d+(?:\.\d+)?)/);
    if (m) {
      var first = fracToken(m[1]);
      var second = fracToken(m[2]);
      if (first && second && ratCmp(first, second) !== 0) {
        var bigger = ratCmp(first, second) > 0 ? first : second;
        var smaller = ratCmp(first, second) > 0 ? second : first;
        var wrongPick = first.d > second.d ? first : second;
        return {
          shape: "compare",
          correct: ratToString(bigger),
          wrong: [{ id: "f2", value: ratToString(wrongPick) }],
          note: "Comparison of " + ratToString(first) + " and " + ratToString(second),
          _debug: { bigger: ratToString(bigger), wrongPick: ratToString(wrongPick), smaller: ratToString(smaller) }
        };
      }
    }

    // Shape: (a + b) / (c + d), cancelling terms in a sum.
    m = text.match(/\(\s*(-?\d+)\s*\+\s*(-?\d+)\s*\)\s*\/\s*\(\s*(-?\d+)\s*\+\s*(-?\d+)\s*\)/);
    if (m) {
      var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      var c = parseInt(m[3], 10), d = parseInt(m[4], 10);
      var correct = rat(a + b, c + d);
      var wrongs = [];
      if (a === c && d !== 0) wrongs.push({ id: "f5", value: ratToString(rat(b, d)) });
      return { shape: "cancelSum", correct: ratToString(correct), wrong: wrongs, note: "(" + a + "+" + b + ")/(" + c + "+" + d + ")" };
    }

    // Shape: a/b divided by c/d, using ÷, "divided by", or ":".
    var divParts = null;
    m = text.match(/(-?\d+\s*\/\s*-?\d+)\s*÷\s*(-?\d+\s*\/\s*-?\d+)/);
    if (m) divParts = [m[1], m[2]];
    if (!divParts) {
      m = lower.match(/(-?\d+\s*\/\s*-?\d+)\s+divided by\s+(-?\d+\s*\/\s*-?\d+)/);
      if (m) divParts = [m[1], m[2]];
    }
    if (!divParts) {
      m = text.match(/(-?\d+\s*\/\s*-?\d+)\s*:\s*(-?\d+\s*\/\s*-?\d+)/);
      if (m) divParts = [m[1], m[2]];
    }
    if (divParts) {
      var p = fracToken(divParts[0]);
      var q = fracToken(divParts[1]);
      if (p && q) {
        var correctDiv = ratDiv(p, q);
        var wrongDiv = ratMul(p, q);
        return {
          shape: "fracDiv",
          correct: ratToString(correctDiv),
          wrong: [{ id: "f3", value: ratToString(wrongDiv) }],
          note: ratToString(p) + " ÷ " + ratToString(q)
        };
      }
    }

    // Shape: a ÷ 0.d, decimal division.
    m = text.match(/(-?\d+(?:\.\d+)?)\s*÷\s*(0\.\d+)/);
    if (!m) m = lower.match(/(-?\d+(?:\.\d+)?)\s+divided by\s+(0\.\d+)/);
    if (m) {
      var whole = parseRational(m[1]);
      var dec = parseRational(m[2]);
      if (whole && dec && dec.n !== 0) {
        var correctDec = ratDiv(whole, dec);
        var wrongDec = ratMul(whole, dec);
        return {
          shape: "decimalDiv",
          correct: ratToString(correctDec),
          wrong: [{ id: "a5", value: ratToString(wrongDec) }],
          note: ratToString(whole) + " ÷ " + ratToString(dec)
        };
      }
    }

    // Shape: n × a/b, whole number times a fraction.
    m = text.match(/(-?\d+)\s*(?:×|\*|times|x)\s*(-?\d+\s*\/\s*-?\d+)/);
    if (m) {
      var n = parseInt(m[1], 10);
      var fr = fracToken(m[2]);
      if (fr) {
        var correctMul = ratMul(rat(n, 1), fr);
        var wrongMul = rat(n * fr.n, n * fr.d);
        return {
          shape: "wholeTimesFrac",
          correct: ratToString(correctMul),
          wrong: [{ id: "f4", value: ratToString(wrongMul) }],
          note: n + " × " + ratToString(fr)
        };
      }
    }

    // Shape: a/b + c/d or a/b - c/d, fraction addition or subtraction.
    m = text.match(/(-?\d+\s*\/\s*-?\d+)\s*([+-])\s*(-?\d+\s*\/\s*-?\d+)/);
    if (m) {
      var f1 = fracToken(m[1]);
      var f2 = fracToken(m[3]);
      if (f1 && f2) {
        var correctSum = m[2] === "+" ? ratAdd(f1, f2) : ratSub(f1, f2);
        var wrongNum, wrongDen;
        if (m[2] === "+") {
          wrongNum = f1.n + f2.n;
          wrongDen = f1.d + f2.d;
        } else {
          wrongNum = f1.n - f2.n;
          wrongDen = f1.d - f2.d;
        }
        var wrongs = [];
        var wrongSum = wrongDen !== 0 ? rat(wrongNum, wrongDen) : null;
        if (wrongSum !== null && !ratEq(wrongSum, correctSum)) {
          wrongs.push({ id: "f1", value: ratToString(wrongSum) });
        }
        return {
          shape: "fracAddSub",
          correct: ratToString(correctSum),
          wrong: wrongs,
          note: ratToString(f1) + " " + m[2] + " " + ratToString(f2)
        };
      }
    }

    // Shape: x / b = c, undoing a division.
    m = lower.match(/x\s*\/\s*(-?\d+)\s*=\s*(-?\d+(?:\.\d+)?)/);
    if (m) {
      var divisor = parseRational(m[1]);
      var rhs = parseRational(m[2]);
      if (divisor && rhs && divisor.n !== 0) {
        var correctX = ratMul(rhs, divisor);
        var wrongX = ratDiv(rhs, divisor);
        return {
          shape: "undoDiv",
          correct: ratToString(correctX),
          wrong: [{ id: "a3", value: ratToString(wrongX) }],
          note: "x / " + ratToString(divisor) + " = " + ratToString(rhs)
        };
      }
    }

    // Shape: x ± b = c, moving a term across =.
    m = lower.match(/x\s*([+-])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/);
    if (m) {
      var bTerm = parseRational(m[2]);
      var cTerm = parseRational(m[3]);
      if (bTerm && cTerm) {
        var correctMove = m[1] === "+" ? ratSub(cTerm, bTerm) : ratAdd(cTerm, bTerm);
        var wrongMove = m[1] === "+" ? ratAdd(cTerm, bTerm) : ratSub(cTerm, bTerm);
        return {
          shape: "linearMove",
          correct: ratToString(correctMove),
          wrong: [{ id: "a1", value: ratToString(wrongMove) }],
          note: "x " + m[1] + " " + ratToString(bTerm) + " = " + ratToString(cTerm)
        };
      }
    }

    // Shape: a(x ± b), distributing.
    m = text.match(/(-?\d+)\s*\(\s*x\s*([+-])\s*(\d+)\s*\)/);
    if (m) {
      var coef = parseInt(m[1], 10);
      var inner = parseInt(m[3], 10);
      var sign = m[2] === "+" ? 1 : -1;
      var correctA = coef;
      var correctB = sign * coef * inner;
      var wrongB = sign * inner;
      var correctExpr = exprToString(correctA, correctB);
      var wrongExpr = exprToString(coef, wrongB);
      return {
        shape: "distribute",
        correct: correctExpr,
        wrong: [{ id: "a2", value: wrongExpr }],
        note: coef + "(x " + m[2] + " " + inner + ")"
      };
    }

    // Shape: a^b, a power.
    m = text.match(/(-?\d+)\s*(?:\^|\*\*)\s*(\d+)/);
    if (m) {
      var base = parseInt(m[1], 10);
      var exp = parseInt(m[2], 10);
      if (exp >= 0 && exp <= 10) {
        return {
          shape: "power",
          correct: String(Math.pow(base, exp)),
          wrong: [{ id: "a4", value: String(base * exp) }],
          note: base + "^" + exp
        };
      }
    }

    return null;
  }

  function exprToString(xCoeff, constant) {
    var out = xCoeff === 1 ? "x" : (xCoeff === -1 ? "-x" : xCoeff + "x");
    if (constant > 0) out += " + " + constant;
    if (constant < 0) out += " - " + Math.abs(constant);
    return out;
  }

  // Keyword fallback for free-text steps. Returns the best matching id or null.
  function matchStepsKeywords(stepsText, data) {
    if (!stepsText || !data) return null;
    var s = stepsText.toLowerCase();
    var best = null;
    var bestScore = 0;
    data.forEach(function (entry) {
      var score = 0;
      (entry.keywords || []).forEach(function (kw) {
        if (s.indexOf(kw.toLowerCase()) !== -1) score += 1;
      });
      if (score > bestScore) {
        bestScore = score;
        best = entry.id;
      }
    });
    return bestScore > 0 ? { id: best, score: bestScore } : null;
  }

  // Main entry point.
  // diagnose(problemText, answerText, data, options?)
  // options: {stepId} an explicit misconception id from the "how did you get it" select.
  // Returns:
  // {status: "correct", correctAnswer}
  // {status: "misconception", id, correctAnswer, how: "computed"|"steps"|"keywords"}
  // {status: "unrecognized", correctAnswer|null}
  // {status: "empty"} when nothing was entered.
  function diagnose(problemText, answerText, data, options) {
    options = options || {};
    if (!problemText || !problemText.trim() || !answerText || !answerText.trim()) {
      return { status: "empty" };
    }
    var student = parseAnswer(answerText);
    if (student === null) return { status: "empty" };

    var parsed = parseProblem(problemText);
    if (parsed) {
      var correct = parseAnswer(parsed.correct);
      if (answersEqual(student, correct)) {
        return { status: "correct", correctAnswer: parsed.correct, shape: parsed.shape };
      }
      for (var i = 0; i < parsed.wrong.length; i++) {
        var w = parsed.wrong[i];
        var wrongParsed = parseAnswer(w.value);
        if (answersEqual(student, wrongParsed)) {
          return {
            status: "misconception",
            id: w.id,
            correctAnswer: parsed.correct,
            shape: parsed.shape,
            how: "computed"
          };
        }
      }
      // Wrong answer, but it matches no known pattern for this shape.
      return { status: "unrecognized", correctAnswer: parsed.correct, shape: parsed.shape };
    }

    // Problem did not parse into a known shape. Fall back to the explicit
    // step the student picked, then to keyword matching on their steps.
    if (options.stepId) {
      return { status: "misconception", id: options.stepId, correctAnswer: null, shape: "steps", how: "steps" };
    }
    if (options.stepsText) {
      var kw = matchStepsKeywords(options.stepsText, data);
      if (kw) {
        return { status: "misconception", id: kw.id, correctAnswer: null, shape: "steps", how: "keywords" };
      }
    }
    return { status: "unrecognized", correctAnswer: null, shape: null };
  }

  return {
    diagnose: diagnose,
    parseProblem: parseProblem,
    parseAnswer: parseAnswer,
    answersEqual: answersEqual,
    answerToString: answerToString,
    matchStepsKeywords: matchStepsKeywords,
    ratToString: ratToString
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = MisconceptionEngine;
}
