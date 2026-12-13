// Modal check: every modal in the app opens visibly, its buttons can be clicked, the close button,
// Escape and a backdrop click close it, and the page can be clicked afterwards.
//
//   npm run check:modals            (the app must be running, like for npm run shots)
//   npm run check:modals -- --url http://localhost:3001
//
// Runs in Chromium at 390x844 and 1280x900 and in WebKit with the "iPhone 13" device profile (needs
// npx playwright install webkit), light and dark, and saves a PNG of each open modal to
// web/shots/modals/. Nothing is saved to the database (no form is submitted). Exit code 1 on a failure.
//
// Why: a <dialog> opened with showModal() makes the rest of the page inert, so if the dialog itself
// can't be clicked (e.g. it inherited pointer-events: none) the whole page looks frozen.
// When you add a modal, add a case below.
import { chromium, webkit, devices } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const CONFIGS = [
  { engine: "chromium", name: "390", options: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
  { engine: "chromium", name: "1280", options: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 } },
  { engine: "webkit", name: "iphone13-webkit", options: { ...devices["iPhone 13"], deviceScaleFactor: 1 } },
];
const ENGINES = { chromium, webkit };
const THEMES = ["light", "dark"];
const PASSWORD = "Password123!";

// as: account; route: page (or a function that finds it); open: the opener; inside: a control in the
// modal that must react to a click; close: the modal's close button.
const CASES = [
  {
    name: "Rest timer (workout in progress)",
    as: "client01@example.com",
    route: (page) => firstLink(page, "/client/workouts", /^\/client\/workouts\/\d+$/),
    open: (page) => page.getByRole("button", { name: "Open rest timer" }),
    inside: (d) => d.getByRole("button", { name: "15 seconds more" }),
    close: (d) => d.getByRole("button", { name: "Close", exact: true }),
  },
  {
    name: "Check-in photo (client Progress)",
    as: "client01@example.com",
    route: "/client/progress",
    open: (page) => page.locator("main button:has(img)").first(),
    inside: (d) => d.getByRole("button", { name: "Close", exact: true }),
    close: (d) => d.getByRole("button", { name: "Close", exact: true }),
  },
  {
    name: "Check-in photo (trainer, client page)",
    as: "trainer01@example.com",
    route: (page) => firstLink(page, "/trainer", /^\/trainer\/clients\/\d+$/),
    open: (page) => page.locator("main button:has(img)").first(),
    inside: (d) => d.getByRole("button", { name: "Close", exact: true }),
    close: (d) => d.getByRole("button", { name: "Close", exact: true }),
  },
  {
    name: "New row (admin data)",
    as: "admin@example.com",
    route: "/admin/data/exercises",
    open: (page) => page.getByRole("button", { name: "+ New row" }),
    inside: (d) => d.locator("input, select, textarea").first(),
    close: (d) => d.getByRole("button", { name: "Cancel" }),
  },
];

async function firstLink(page, from, pattern) {
  await page.goto(from, { waitUntil: "networkidle" });
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  const href = hrefs.find((h) => pattern.test(h));
  if (!href) throw new Error(`no link matching ${pattern} on ${from}`);
  return href;
}

// In the page: is the open dialog on screen, and does a click on its close button reach it?
function inspectDialog(closeSelector) {
  const d = [...document.querySelectorAll("dialog")].find((x) => x.open);
  if (!d) return { open: false };
  const r = d.getBoundingClientRect();
  const onScreen = r.width > 20 && r.height > 20 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  const probe = d.querySelector(closeSelector) || d.querySelector("button");
  let hit = null;
  if (probe) {
    const pr = probe.getBoundingClientRect();
    const top = document.elementFromPoint(pr.x + pr.width / 2, pr.y + pr.height / 2);
    hit = top && d.contains(top) ? "dialog" : top ? `${top.tagName.toLowerCase()}.${String(top.className).slice(0, 40)}` : "nothing";
  }
  return { open: true, onScreen, pointerEvents: getComputedStyle(d).pointerEvents, hit, rect: [r.x, r.y, r.width, r.height].map(Math.round) };
}

// In the page, after closing: nothing left that blocks the page
function pageState() {
  return {
    openDialogs: [...document.querySelectorAll("dialog")].filter((x) => x.open).length,
    htmlOverflow: document.documentElement.style.overflow,
    inert: document.querySelectorAll("[inert]").length,
  };
}

async function isClosed(page) {
  await page.waitForFunction(() => ![...document.querySelectorAll("dialog")].some((x) => x.open), null, { timeout: 2000 }).catch(() => {});
  const s = await page.evaluate(pageState);
  return s.openDialogs === 0 ? null : `still open (${JSON.stringify(s)})`;
}

async function runCase(page, c, label, outDir, slug) {
  const fail = [];
  const route = typeof c.route === "function" ? await c.route(page) : c.route;
  await page.goto(route, { waitUntil: "networkidle" });
  const opener = c.open(page);
  if (!(await opener.count())) return [`${label}: opener not found on ${route} (no data?)`];

  // Open: Playwright's click itself checks that the opener is visible and receives the click
  await opener.click({ timeout: 3000 });
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor({ timeout: 3000 }).catch(() => fail.push("did not open"));
  if (fail.length) return fail.map((f) => `${label}: ${f}`);
  await page.waitForTimeout(150);
  const info = await page.evaluate(inspectDialog, 'button[aria-label="Close"], button');
  if (!info.onScreen) fail.push(`not on screen ${JSON.stringify(info.rect)}`);
  if (info.pointerEvents === "none") fail.push("dialog has pointer-events: none");
  if (info.hit !== "dialog") fail.push(`a click on its button lands on ${info.hit}, not the dialog`);
  await page.screenshot({ path: path.join(outDir, `${slug}.png`) });

  // A control inside reacts to a click (fails if something covers it or it can't get pointer events)
  await c.inside(dialog).click({ timeout: 2000 }).catch((e) => fail.push(`control inside can't be clicked: ${e.message.split("\n")[0]}`));
  // If that control was the close button, the modal is already closed; otherwise use the close button
  if (await dialog.count()) {
    await c.close(dialog).click({ timeout: 2000 }).catch((e) => fail.push(`close button can't be clicked: ${e.message.split("\n")[0]}`));
  }
  const afterButton = await isClosed(page);
  if (afterButton) fail.push(`close button: ${afterButton}`);

  // Escape
  await opener.click({ timeout: 3000 }).catch((e) => fail.push(`page not clickable after closing: ${e.message.split("\n")[0]}`));
  await dialog.waitFor({ timeout: 2000 }).catch(() => {});
  await page.keyboard.press("Escape");
  const afterEsc = await isClosed(page);
  if (afterEsc) fail.push(`Escape: ${afterEsc}`);

  // Backdrop (top left corner; none of the modals cover it)
  await opener.click({ timeout: 3000 }).catch((e) => fail.push(`page not clickable after Escape: ${e.message.split("\n")[0]}`));
  await dialog.waitFor({ timeout: 2000 }).catch(() => {});
  await page.mouse.click(4, 4);
  const afterBackdrop = await isClosed(page);
  if (afterBackdrop) fail.push(`backdrop click: ${afterBackdrop}`);

  // The page is usable again: nothing inert, scroll lock removed, and a click on the page works.
  // The exit animation plays on an inert, click-through copy ([data-modal-exit]) that must be gone soon.
  const copyGone = await page.waitForFunction(() => !document.querySelector("[data-modal-exit]"), null, { timeout: 1000 }).then(() => true, () => false);
  if (!copyGone) fail.push("exit animation copy still in the page after 1 s");
  const s = await page.evaluate(pageState);
  if (s.htmlOverflow === "hidden") fail.push("page scroll still locked after closing");
  if (s.inert) fail.push(`${s.inert} inert element(s) left`);
  await opener.click({ timeout: 3000 }).catch((e) => fail.push(`page not clickable after the backdrop click: ${e.message.split("\n")[0]}`));
  if (!(await dialog.count())) fail.push("opener did nothing after closing");
  await page.keyboard.press("Escape");

  return fail.map((f) => `${label}: ${f}`);
}

async function main() {
  const args = process.argv.slice(2);
  const url = args.includes("--url") ? args[args.indexOf("--url") + 1] : process.env.SHOTS_URL || "http://localhost:3000";
  const outDir = path.join(process.cwd(), "shots", "modals");
  await mkdir(outDir, { recursive: true });
  const browsers = {};
  const failures = [];
  try {
    for (const c of CASES) {
      for (const theme of THEMES) {
        for (const config of CONFIGS) {
          browsers[config.engine] ??= await ENGINES[config.engine].launch();
          const context = await browsers[config.engine].newContext({ ...config.options, baseURL: url });
          await context.addInitScript((t) => {
            try { localStorage.setItem("fc-theme", t); } catch { /* ignore */ }
          }, theme);
          const res = await context.request.post("/api/auth/login", { data: { email: c.as, password: PASSWORD } });
          if (!res.ok()) throw new Error(`Login as ${c.as} failed: ${res.status()}`);
          const page = await context.newPage();
          page.setDefaultTimeout(10000);
          const errors = [];
          page.on("pageerror", (e) => errors.push(e.message));
          const label = `${c.name} @${config.name} ${theme}`;
          const slug = `${c.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}__${config.name}__${theme}`;
          let fail;
          try {
            fail = await runCase(page, c, label, outDir, slug);
          } catch (e) {
            fail = [`${label}: ${e.message.split("\n")[0]}`];
          }
          for (const e of errors) fail.push(`${label}: page error: ${e}`);
          console.log(`${fail.length ? "FAIL" : "ok  "} ${label}`);
          failures.push(...fail);
          await context.close();
        }
      }
    }
  } finally {
    for (const b of Object.values(browsers)) await b.close();
  }
  console.log(failures.length ? `\n${failures.length} problem(s):\n${failures.join("\n")}` : "\nAll modals OK.");
  if (failures.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
