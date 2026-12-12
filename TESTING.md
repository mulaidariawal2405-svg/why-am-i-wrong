# Testing

Last run: 12 Dec 2026. All green. Smoke test re-run independently the same evening: 15/15 pass, zero console errors, zero failed requests.

## Node engine harness: 79/79 assertions pass

Command: `node test/run-tests.js`

What it checks:

- Every test case in `misconceptions.json` (21 cases across 10
  misconceptions): the classic wrong answer is diagnosed as the right
  misconception, and the correct answer is accepted as correct.
- Every fix-it problem (10): the correct answer is accepted, and the
  classic wrong answer for its shape is diagnosed as the same
  misconception.
- Answer normalization (7 cases): "3/4" equals "0.75", "2/6" equals
  "1/3", "3x + 6" equals "6 + 3x", "x = 7" equals "7", and unequal
  answers stay unequal.
- Free-form shapes (9 cases): new problems never seen in the taxonomy,
  such as "5/6 + 1/6", "2/5 ÷ 3/5", "4 × 3/7", "x + 11 = 30",
  "5(x - 2)", "x / 3 = 9", "4^2", "9 ÷ 0.5", each diagnosed as the
  right misconception from the numbers alone.
- Honest unknown: "1/2 + 1/4" answered "7/8" returns "unrecognized"
  with the correct answer "3/4" shown, not a guessed diagnosis.

Two test expectations were wrong during development and were fixed in
the test file, not in the engine: "5/6 + 1/6" answered "2/6" is
neither correct (1) nor the adding-across answer (1/2), so the engine
was right to call it unrecognized; and "7/8 - 3/8" answered "4/8" is
the correct answer, so the engine was right to accept it. The
replacement cases are "5/6 + 1/6" answered "1/2" and "5/6 - 1/3"
answered "4/3".

## Headless browser smoke test: 15/15 checks pass

Script: `test/smoke.cjs` (Node, Playwright, Chromium, local HTTP server).
Run it with `NODE_PATH=<path-to-playwright-parent>/node_modules node test/smoke.cjs`.
It drives the real page end to end:

- Page title, 10 pattern cards, and 11 options in the steps select.
- Sample problem click (1/2 + 1/4 = 2/6) diagnoses "Adding across"
  and shows the counterexample and the fix-it box.
- Fix-it problem answered "5/6" is accepted as fixed, and the
  dashboard shows 1 diagnosis and 1 fix-it solved.
- Free-form "x + 5 = 12" answered "17" diagnoses "The sign stays
  behind".
- Correct answer "3/4" for "1/2 + 1/4" is accepted.
- Unknown pattern "7/8" is reported honestly as "Not recognized yet".
- A second "Adding across" diagnosis makes it the most frequent item
  on the dashboard.
- Zero console errors. An early run showed one 404 for the missing
  favicon, fixed by adding `favicon.svg`.

## Known limits

- The engine parses ten problem shapes. Word problems and shapes
  outside the ten fall back to the "how did you get it" step list or
  to keyword matching on the written steps, and say "not recognized"
  when nothing matches.
- A wrong answer that is wrong in a new way for a known shape is
  reported as unrecognized with the correct answer shown. That is
  deliberate: the app never guesses a diagnosis it cannot support.
- The fix-it bank has one problem per misconception. A larger bank is
  planned as a next step.
