// Headless browser smoke test for Why Am I Wrong? (ConstructEd 2026).
// Re-run of the 15 checks from TESTING.md, against a local HTTP server.
// Usage: NODE_PATH=<path-to-playwright-parent>/node_modules node test/smoke.mjs
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const PORT = 8123;
const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404);
    res.end("not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

let passed = 0;
let failed = 0;
function check(name, ok, extra) {
  if (ok) {
    passed++;
    console.log("PASS " + name);
  } else {
    failed++;
    console.log("FAIL " + name + (extra ? " -- " + extra : ""));
  }
}

(async () => {
  await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => failedRequests.push(req.url() + " " + (req.failure() || {}).errorText));
  page.on("response", (res) => {
    if (res.status() >= 400) failedRequests.push(res.url() + " HTTP " + res.status());
  });

  await page.goto("http://127.0.0.1:" + PORT + "/index.html", { waitUntil: "networkidle" });
  await page.waitForSelector("#patternsGrid .pattern-card, #patternsGrid > *");

  check("1 title", (await page.title()) === "Why Am I Wrong? A Misconception Detective for Math Learners", await page.title());
  check("2 ten pattern cards", (await page.locator("#patternsGrid > *").count()) === 10);
  check("3 eleven steps options", (await page.locator("#stepsSelect option").count()) === 11);

  await page.locator(".sample-btn").first().click();
  await page.waitForSelector("#resultCard:not([hidden])");
  const result1 = await page.locator("#resultCard").innerText();
  check("4 sample diagnoses Adding across", result1.includes("Diagnosis: Adding across"), result1.slice(0, 120));
  check("5 counterexample shown", result1.includes("Check it yourself:"));
  check("6 fix-it box shown", await page.locator("#resultCard .fix-box").isVisible());

  await page.locator("#fixInput").fill("5/6");
  await page.locator("#fixForm button[type=submit]").click();
  await page.waitForFunction(() => document.getElementById("fixFeedback").textContent.length > 0);
  const feedback = await page.locator("#fixFeedback").innerText();
  check("7 fix-it 5/6 accepted", feedback.includes("Fixed."), feedback);
  check("8 dashboard 1 diagnosis", (await page.locator("#statsTotal").innerText()) === "1");
  check("9 dashboard 1 fix-it solved", (await page.locator("#statsCleared").innerText()) === "1");

  await page.locator("#problemInput").fill("x + 5 = 12");
  await page.locator("#answerInput").fill("17");
  await page.locator("#diagnoseForm button[type=submit]").click();
  await page.waitForFunction(() => !document.getElementById("resultCard").hidden);
  const result2 = await page.locator("#resultCard").innerText();
  check("10 free-form diagnoses The sign stays behind", result2.includes("Diagnosis: The sign stays behind"), result2.slice(0, 120));

  await page.locator("#problemInput").fill("1/2 + 1/4");
  await page.locator("#answerInput").fill("3/4");
  await page.locator("#diagnoseForm button[type=submit]").click();
  const result3 = await page.locator("#resultCard").innerText();
  check("11 correct answer accepted", result3.includes("Correct."), result3.slice(0, 120));

  await page.locator("#problemInput").fill("1/2 + 1/4");
  await page.locator("#answerInput").fill("7/8");
  await page.locator("#diagnoseForm button[type=submit]").click();
  const result4 = await page.locator("#resultCard").innerText();
  check("12 unknown pattern honest", result4.includes("Not recognized yet"), result4.slice(0, 120));

  await page.locator(".sample-btn").first().click();
  await page.waitForFunction(() => document.getElementById("statsTop").textContent === "Adding across");
  check("13 most frequent is Adding across", (await page.locator("#statsTop").innerText()) === "Adding across");

  check("14 zero console errors", consoleErrors.length === 0, consoleErrors.join(" | "));
  check("15 zero page errors and failed requests", pageErrors.length === 0 && failedRequests.length === 0, (pageErrors.join(" | ") || "") + (failedRequests.join(" | ") || ""));

  await browser.close();
  server.close();
  console.log("\n" + passed + "/15 passed, " + failed + " failed.");
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error("SMOKE ERROR", err);
  server.close();
  process.exit(2);
});
