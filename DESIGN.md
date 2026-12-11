# Why Am I Wrong? Design Notes

## Concept

A misconception detective for math learners. A student enters a problem,
a wrong answer, and optionally how they got there. The app names the
misconception behind the mistake, explains why the thinking fails, proves
it with a counterexample the student can check by hand, and gives one
fix-it problem that targets the same trap. A history dashboard shows
which misconceptions keep coming back.

## Why this concept

It matches the hackathon thesis directly: tools focused on understanding
and true learning rather than accuracy and perfect scores. Most tutors
say right or wrong. This one says why. That is the whole product.

The concept is also honest about its limits. The engine is rule-based
and deterministic, so a demo never fails in an unexpected way. When an
answer matches no known pattern, the app says so instead of guessing.
That honesty is a feature, not a gap.

## The diagnostic engine

`engine.js` is pure logic with no DOM, usable in the browser and in
Node. It works in three layers:

1. Problem shape parsing. Ten shapes are recognized with exact rational
   arithmetic: fraction addition and subtraction, fraction comparison,
   fraction division, whole number times a fraction, cancelling terms
   in a sum, moving a term across =, distributing, undoing a division,
   a power, and decimal division.
2. Answer comparison. For each shape the engine computes the correct
   answer and the wrong answer each known misconception produces, then
   compares the student answer with exact rational equality or with
   linear-expression comparison (so "6 + 3x" and "3x + 6" count as the
   same answer, and "0.75" and "3/4" count as the same answer).
3. Fallback. If the problem shape is unknown, the engine uses the
   "how did you get it" step the student picked, or keyword matching
   on their written steps. If nothing matches, it reports
   "not recognized" and shows the correct answer when one is known.

The taxonomy in `misconceptions.json` holds ten entries. Each entry has
a name, the faulty thinking in one line, a conceptual explanation, a
counterexample, one fix-it problem, and two or three test cases with a
wrong answer and the steps that produce it.

## The fix-it loop

After a diagnosis, the app shows one new problem built around the same
misconception. Answering it correctly marks the trap as cleared for
that round and logs it to the history dashboard. Answering it with the
same wrong pattern shows the diagnosis again. The loop is short on
purpose: one trap, one problem, one check.

## The map

History lives in localStorage under `waiw-history-v1`. Nothing leaves
the browser. The dashboard shows total diagnoses, fix-it problems
solved, the most frequent misconception, a bar per misconception, and
recent history. A teacher mode (class aggregate) is a planned next
step, not part of this build.

## Testing

`node test/run-tests.js` runs 79 assertions: every test case in the
taxonomy (wrong answer diagnosed, correct answer accepted), every
fix-it problem (correct accepted, classic wrong answer diagnosed),
answer normalization, free-form shapes, and the honest unknown-pattern
case. Results are in `TESTING.md`. A headless browser smoke test
checked the real page end to end: sample problem click, free-form
diagnosis, fix-it solve, and dashboard update, with zero console
errors.

## Technology

HTML, CSS, and JavaScript only. No build step, no server, no API key,
no account. Hosted on GitHub Pages. The taxonomy is plain JSON so a
teacher can add a misconception without touching the engine.

## What is next

More topics (geometry, linear equations), a teacher mode that aggregates
one class, and a larger fix-it bank per misconception. The engine
already accepts new shapes and new taxonomy entries without changes to
the UI.
