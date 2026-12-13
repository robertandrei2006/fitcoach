// Rest timer check: tapping a preset sets the timer to that value right away, in every state.
//
//   npm run check:rest-timer        (the app must be running, like for npm run shots)
//
// As client01 on a workout, in Chromium at 390x844 and in WebKit (iPhone 13 profile): for "not started", "running" and "paused" it picks one
// preset, then another, and checks that the time shown changes to each value, that the timer keeps
// its state (running keeps running, paused stays paused) and that the chosen preset is marked
// (aria-pressed). Also checks that -15 / +15 still work. Only the browser's localStorage is changed.
import { chromium, webkit, devices } from "playwright";

const URL = process.env.SHOTS_URL || "http://localhost:3000";
const secs = (t) => {
  const m = /^(\d+):(\d{2})$/.exec(t.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

const CONFIGS = [
  { name: "chromium 390", engine: chromium, options: { viewport: { width: 390, height: 844 } } },
  { name: "webkit iphone13", engine: webkit, options: { ...devices["iPhone 13"] } },
];

async function main() {
  const all = [];
  for (const config of CONFIGS) {
    const failures = await runIn(config);
    console.log(`${failures.length ? "FAIL" : "ok  "} ${config.name}`);
    all.push(...failures.map((f) => `${config.name}: ${f}`));
  }
  console.log(all.length ? `${all.length} problem(s):\n${all.join("\n")}` : "Rest timer presets OK.");
  if (all.length) process.exit(1);
}

async function runIn({ engine, options }) {
  const browser = await engine.launch();
  const failures = [];
  try {
    const context = await browser.newContext({ ...options, baseURL: URL });
    const res = await context.request.post("/api/auth/login", { data: { email: "client01@example.com", password: "Password123!" } });
    if (!res.ok()) throw new Error(`Login failed: ${res.status()}`);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => failures.push(`page error: ${e.message}`));

    await page.goto("/client/workouts", { waitUntil: "networkidle" });
    const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    const href = hrefs.find((h) => /^\/client\/workouts\/\d+$/.test(h));
    if (!href) throw new Error("no workout found for client01");
    await page.goto(href, { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.removeItem("fc-rest-timer"));
    await page.reload({ waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Open rest timer" }).click();
    const d = page.locator("dialog[open]");
    const shown = async () => secs(await d.locator("svg text").textContent());
    const primary = (name) => d.getByRole("button", { name, exact: true });
    const preset = (label) => d.getByRole("button", { name: label, exact: true });

    // expect: the value shown right after the tap (running may have ticked down by a second)
    async function pick(state, label, value) {
      await preset(label).click();
      await page.waitForTimeout(400);
      const t = await shown();
      const ok = state === "running" ? t <= value && t >= value - 2 : t === value;
      if (!ok) failures.push(`${state}: tapped ${label}, shows ${t}s, expected ${value}s`);
      if ((await preset(label).getAttribute("aria-pressed")) !== "true") failures.push(`${state}: ${label} not marked as selected`);
      for (const other of ["30s", "1:00", "1:30", "2:00", "3:00"]) {
        if (other !== label && (await preset(other).getAttribute("aria-pressed")) === "true") failures.push(`${state}: ${other} also marked as selected`);
      }
      // the timer keeps its state: running shows "Pause", paused and not started show "Resume" / "Start"
      const expectBtn = { idle: "Start", running: "Pause", paused: "Resume" }[state];
      if (!(await primary(expectBtn).count())) failures.push(`${state}: after tapping ${label} the main button is no longer "${expectBtn}"`);
      if (state === "running") {
        await page.waitForTimeout(1300);
        if ((await shown()) >= t) failures.push(`running: after tapping ${label} the timer stopped counting down`);
      }
    }

    // not started
    await pick("idle", "1:00", 60);
    await pick("idle", "2:00", 120);

    // running
    await primary("Start").click();
    await pick("running", "3:00", 180);
    await pick("running", "30s", 30);

    // paused
    await primary("Pause").click();
    await pick("paused", "1:00", 60);
    await pick("paused", "2:00", 120);

    // -15 / +15 still work (paused: exact)
    await d.getByRole("button", { name: "15 seconds more" }).click();
    if ((await shown()) !== 135) failures.push(`paused: +15 from 120 shows ${await shown()}s, expected 135`);
    await d.getByRole("button", { name: "15 seconds less" }).click();
    await d.getByRole("button", { name: "15 seconds less" }).click();
    if ((await shown()) !== 105) failures.push(`paused: -15 twice from 135 shows ${await shown()}s, expected 105`);
    if (!(await primary("Resume").count())) failures.push("paused: -15 / +15 changed the state");

    await page.evaluate(() => localStorage.removeItem("fc-rest-timer"));
    await context.close();
  } finally {
    await browser.close();
  }
  return failures;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
