# Why Am I Wrong?

A misconception detective for math learners. Built for ConstructEd 2026.

## The problem

Grades keep rising while college readiness falls. Students can memorize a
procedure, get the right answer, and still not understand the idea. When
they do get it wrong, all they hear is "wrong". Nobody tells them which
way of thinking broke.

## What it does

A student types a problem and the answer they got. The app checks the
answer against the correct answer and against the known wrong answer each
misconception produces. When it matches, the app names the misconception,
explains why the thinking fails, shows a counterexample the student can
check by hand, and gives one fix-it problem that targets the same trap.
A history dashboard (localStorage, nothing leaves the browser) shows
which misconceptions keep coming back.

The engine is rule-based and deterministic. There is no LLM, no API key,
no server, and no guessing. If an answer matches no known pattern, the
app says so honestly instead of inventing a diagnosis.

## The 10 misconceptions

Fractions: adding across, bigger denominator means bigger fraction,
forgetting to flip in division, multiplying the whole number into both
parts, cancelling terms in a sum.

Algebra: the sign stays behind, distributing to the first term only,
undoing division by dividing again, an exponent is a multiplier,
division always makes smaller.

## Run it

Open `index.html` from any static host, or run a local server:

```
python3 -m http.server 8000
```

Then open http://localhost:8000

## Test it

```
node test/run-tests.js
```

The harness runs every test case in `misconceptions.json` through the
engine (wrong answer diagnosed, correct answer accepted), checks every
fix-it problem the same way, checks answer normalization, checks
free-form shapes, and checks that an unknown pattern is reported
honestly. See `TESTING.md` for the latest results.

## Files

- `index.html`, `styles.css`, `app.js`: the app.
- `engine.js`: the diagnostic engine. Plain script, no DOM, also usable
  from Node with require().
- `misconceptions.json`: the taxonomy. Ten entries, each with a name,
  explanation, counterexample, fix-it problem, and test cases.
- `test/run-tests.js`: the Node test harness.
- `DESIGN.md`: design notes. `TESTING.md`: test results.

## Disclosure

An AI coding agent helped with scaffolding and testing, as disclosed
under the ConstructEd 2026 rules. Every diagnosis the app gives comes
from the hand-written rule set in `misconceptions.json` and `engine.js`,
not from a model.

## License

MIT. See `LICENSE`.
