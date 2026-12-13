// Screenshots + quick accessibility checks for the redesign (see docs/design/DESIGN.md).
//
//   npm run shots -- / /login /register
//   npm run shots -- --as client01 /client /client/diary
//   npm run shots -- --as trainer01 --out stage3 /trainer
//
// The app must be running (npm run build && npm start, or npm run dev).
// For every route it saves full-page PNGs, in the light and dark theme, to web/shots/<out>/ (gitignored):
//   - Chromium at 390x844 and 1280x900
//   - WebKit (Safari's engine) with Playwright's "iPhone 13" device profile (390x664, touch, mobile;
//     deviceScaleFactor 1 instead of 3 to keep full-page PNGs small). Needs: npx playwright install webkit
// and prints (checked in the light theme, in every browser / size):
//   - horizontal scroll at 360 px wide
//   - touch targets smaller than 44x44 px (inline text links are skipped)
//   - links / buttons without an accessible name (icon-only without aria-label)
//   - inputs, selects, textareas and cards wider than their parent (stick out of their card)
//   - the last focusable element of the page that can't be scrolled fully above a fixed bottom bar
// Desktop WebKit is not iOS Safari: it has no Safari toolbar, env(safe-area-inset-*) is 0 there and
// date pickers look different. Test on a real iPhone too for those.
//
// Options: --as <user> (client01, trainer01, admin or a full email; password Password123!),
//          --out <folder> (default: "latest"), --url <base> (default http://localhost:3000).
import { chromium, webkit, devices } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

// name is used in the PNG file names
const CONFIGS = [
  { engine: "chromium", name: "390x844", options: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 } },
  { engine: "chromium", name: "1280x900", options: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 } },
  { engine: "webkit", name: "iphone13-webkit", options: { ...devices["iPhone 13"], deviceScaleFactor: 1 } },
];
const ENGINES = { chromium, webkit };
const THEMES = ["light", "dark"];
const PASSWORD = "Password123!";

function parseArgs(argv) {
  const opts = { as: null, out: "latest", url: process.env.SHOTS_URL || "http://localhost:3000", routes: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--as") opts.as = argv[++i];
    else if (a === "--out") opts.out = argv[++i];
    else if (a === "--url") opts.url = argv[++i];
    // "login" works too (Git Bash on Windows turns "/login" into a file path; use "//login" or no slash there)
    else opts.routes.push(`/${a.replace(/^\/+/, "")}`);
  }
  if (!opts.routes.length) opts.routes = ["/"];
  if (opts.as && !opts.as.includes("@")) opts.as = `${opts.as}@example.com`;
  return opts;
}

const slug = (route) => route.replace(/^\/$/, "home").replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-");

async function newContext(browser, opts, options, theme) {
  const context = await browser.newContext({ ...options, baseURL: opts.url });
  // the app reads the theme from localStorage "fc-theme" before painting (app/layout.js)
  await context.addInitScript((t) => {
    try { localStorage.setItem("fc-theme", t); } catch { /* ignore */ }
  }, theme);
  if (opts.as) {
    const res = await context.request.post("/api/auth/login", { data: { email: opts.as, password: PASSWORD } });
    if (!res.ok()) throw new Error(`Login as ${opts.as} failed: ${res.status()} ${await res.text()}`);
  }
  return context;
}

// Runs in the page: small targets and nameless controls
function auditPage() {
  const problems = [];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    // checkVisibility also skips content inside a closed <details> and other hidden ancestors
    return r.width > 1 && r.height > 1 && el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true });
  };
  const describe = (el) => {
    const t = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().replace(/\s+/g, " ");
    return `<${el.tagName.toLowerCase()}> "${t.slice(0, 40)}"`;
  };
  const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="switch"], [role="tab"], [role="radio"]';
  for (const el of document.querySelectorAll(sel)) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    const inlineLink = el.tagName === "A" && getComputedStyle(el).display === "inline";
    // a checkbox / switch inside a big enough <label> is fine: the label is the target
    const label = el.closest("label");
    const lr = label?.getBoundingClientRect();
    const labelOk = lr && lr.height >= 44 && lr.width >= 44;
    if (!inlineLink && !labelOk && (r.width < 43.5 || r.height < 43.5)) {
      problems.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${describe(el)}`);
    }
    if (el.tagName === "A" || el.tagName === "BUTTON") {
      const name = (el.getAttribute("aria-label") || el.getAttribute("title") || el.innerText || "").trim();
      const labelledby = el.getAttribute("aria-labelledby");
      if (!name && !labelledby && !el.querySelector("img[alt]:not([alt=''])")) problems.push(`no accessible name: ${el.outerHTML.slice(0, 80)}`);
    }
  }
  // Inputs and cards that stick out of their parent (e.g. iOS date fields with their own min width).
  // Parents that scroll sideways (chip rows, tables) may have wider content.
  const scrolls = (el) => /auto|scroll/.test(getComputedStyle(el).overflowX);
  for (const el of document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea, .card')) {
    if (!visible(el) || !el.parentElement || el.closest("dialog")) continue;
    // a display: contents parent has no box of its own: compare with the first ancestor that has one
    let parent = el.parentElement;
    while (parent.parentElement && getComputedStyle(parent).display === "contents") parent = parent.parentElement;
    if (scrolls(parent)) continue;
    const r = el.getBoundingClientRect();
    const pr = parent.getBoundingClientRect();
    if (r.right > pr.right + 1 || r.left < pr.left - 1) {
      problems.push(`wider than its parent (${Math.round(r.width)} px in ${Math.round(pr.width)} px): ${describe(el)}`);
    }
  }
  return problems;
}

// Runs in the page, after scrolling to the very bottom: the last focusable element of the page (outside
// fixed bars and dialogs) must end above the highest fixed bottom bar, so it can be read and tapped.
function lastFocusableCheck() {
  const fixedAncestor = (el) => {
    for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true;
    return false;
  };
  // top edge of the fixed bars at the bottom of the screen
  let barTop = null;
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.position !== "fixed" || el.closest("dialog")) continue;
    const r = el.getBoundingClientRect();
    if (r.height < 1 || r.bottom < innerHeight - 2 || r.top < innerHeight / 2) continue;
    // a pointer-events-none wrapper: its visible child (the pill) is the bar, not the transparent padding
    const box = cs.pointerEvents === "none" && el.firstElementChild ? el.firstElementChild.getBoundingClientRect() : r;
    barTop = barTop === null ? box.top : Math.min(barTop, box.top);
  }
  if (barTop === null) return null;
  const sel = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]:not([tabindex="-1"])';
  const all = [...document.querySelectorAll(sel)].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && el.checkVisibility({ checkVisibilityCSS: true }) && !el.closest("dialog") && !fixedAncestor(el);
  });
  const last = all.at(-1);
  if (!last) return null;
  const r = last.getBoundingClientRect();
  if (r.bottom <= barTop + 0.5) return null;
  const t = (last.getAttribute("aria-label") || last.textContent || last.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 40);
  return `last focusable element <${last.tagName.toLowerCase()}> "${t}" ends ${Math.round(r.bottom - barTop)} px under the bottom bar`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const outDir = path.join(process.cwd(), "shots", opts.out);
  await mkdir(outDir, { recursive: true });
  const browsers = {};
  const report = [];

  try {
    for (const config of CONFIGS) {
      browsers[config.engine] ??= await ENGINES[config.engine].launch();
      const browser = browsers[config.engine];
      const { width, height } = config.options.viewport;
      for (const theme of THEMES) {
        const context = await newContext(browser, opts, config.options, theme);
        const page = await context.newPage();
        for (const route of opts.routes) {
          await page.goto(route, { waitUntil: "networkidle" });
          await page.evaluate(() => document.fonts.ready);
          const file = `${slug(route)}__${config.name}__${theme}.png`;
          await page.screenshot({ path: path.join(outDir, file), fullPage: true });
          console.log(`saved ${opts.out}/${file}`);
          // checks once per route and browser / size (light theme)
          if (theme === "light") {
            const at = `${route} @${config.name}`;
            for (const p of await page.evaluate(auditPage)) report.push(`${at}: ${p}`);
            await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
            await page.waitForTimeout(150);
            const hidden = await page.evaluate(lastFocusableCheck);
            if (hidden) report.push(`${at}: ${hidden}`);
            if (width < 1000) {
              await page.setViewportSize({ width: 360, height: 800 });
              const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
              if (over > 0) report.push(`${route} @360 ${config.engine}: horizontal scroll (${over}px too wide)`);
              await page.setViewportSize({ width, height });
            }
          }
        }
        await context.close();
      }
    }
  } finally {
    for (const b of Object.values(browsers)) await b.close();
  }

  const unique = [...new Set(report)];
  await writeFile(path.join(outDir, "report.txt"), unique.join("\n") + "\n");
  console.log(unique.length ? `\n${unique.length} issue(s):\n${unique.join("\n")}` : "\nNo issues found.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
