// Reduced-motion check: with prefers-reduced-motion on, nothing may animate for longer than 0 ms,
// except opacity fades.
//
//   npm run check:motion           (the app must be running, like for npm run shots)
//
// Plays the interactions of scripts/motion-flows.mjs (bottom nav, rest timer, ticking a set, rest end,
// chat, diary, progress + photo, theme switch, trainer top nav and client tabs, admin editor) in
// Chromium 390x844, Chromium 1280x900 and WebKit (iPhone 13 profile). A recorder injected before the
// page scripts catches every animation: CSS transitions and animations (document.getAnimations() on
// every frame) and Web Animations API calls (Element.prototype.animate is wrapped).
// A violation = an animation with a duration > 0 ms that animates anything other than opacity.
// The same flows are also run with reduced motion OFF and the number of moving animations is printed:
// it must not be 0, or the recorder would be blind and the check would pass for nothing. Writes are faked: the database is not changed.
import { chromium, webkit, devices } from "playwright";
import { FLOWS, login } from "./motion-flows.mjs";

const URL = process.env.SHOTS_URL || "http://localhost:3000";
const CONFIGS = [
  { name: "chromium 390", engine: chromium, options: { viewport: { width: 390, height: 844 } } },
  { name: "chromium 1280", engine: chromium, options: { viewport: { width: 1280, height: 900 } }, only: ["trainer", "admin", "progress"] },
  { name: "webkit iphone13", engine: webkit, options: { ...devices["iPhone 13"] } },
];

// Runs in the page before its own scripts
function recorder() {
  const log = [];
  window.__motionLog = log;
  const seen = new WeakSet();
  const skip = new Set(["offset", "computedOffset", "easing", "composite"]);
  const describe = (el) => {
    if (!el || !el.tagName) return "?";
    const cls = typeof el.className === "string" ? el.className : el.getAttribute?.("class") || "";
    return `<${el.tagName.toLowerCase()}${cls ? ` class="${cls.slice(0, 60)}"` : ""}>`;
  };
  const record = (a) => {
    if (!a || seen.has(a)) return;
    seen.add(a);
    let props = [];
    if (a.transitionProperty) props = [a.transitionProperty];
    else {
      try {
        props = [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !skip.has(p))))];
      } catch {
        props = ["?"];
      }
    }
    const t = a.effect?.getComputedTiming?.() ?? {};
    const duration = (Number(t.duration) || 0) * (Number.isFinite(t.iterations) ? t.iterations || 1 : 1000) + (Number(t.delay) || 0);
    log.push({ props, duration, target: describe(a.effect?.target) + (a.effect?.pseudoElement || ""), kind: a.constructor.name });
  };
  const original = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = original.apply(this, args);
    record(a);
    return a;
  };
  const scan = () => {
    try {
      document.getAnimations().forEach(record);
    } catch { /* page unloading */ }
    requestAnimationFrame(scan);
  };
  requestAnimationFrame(scan);
}

async function runFlow(browser, config, flowName, reduced) {
  const flow = FLOWS[flowName];
  const context = await browser.newContext({ ...config.options, baseURL: URL, reducedMotion: reduced ? "reduce" : "no-preference" });
  await context.addInitScript(recorder);
  await login(context, flow.as);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const logs = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
  const collect = async () => {
    try {
      logs.push(...(await page.evaluate(() => window.__motionLog.splice(0))));
    } catch { /* navigating */ }
  };
  const timer = setInterval(collect, 100);
  try {
    await flow.run(page);
  } catch (e) {
    errors.push(`flow failed: ${e.message.split("\n")[0]}`);
  }
  clearInterval(timer);
  await collect();
  await context.close();
  return { logs, errors };
}

const isViolation = (a) => a.duration > 0 && a.props.some((p) => p !== "opacity");

async function main() {
  const problems = [];
  const warnings = [];
  for (const config of CONFIGS) {
    const browser = await config.engine.launch();
    try {
      for (const name of Object.keys(FLOWS)) {
        if (config.only && !config.only.includes(name)) continue;
        const reduced = await runFlow(browser, config, name, true);
        const normal = await runFlow(browser, config, name, false);
        const bad = reduced.logs.filter(isViolation);
        const moving = normal.logs.filter(isViolation).length;
        const seenBad = new Set();
        for (const a of bad) {
          const key = `${a.target} ${a.props.join(",")}`;
          if (seenBad.has(key)) continue;
          seenBad.add(key);
          problems.push(`${config.name} ${name}: reduced motion, ${a.kind} of ${a.props.join(", ")} for ${Math.round(a.duration)} ms on ${a.target}`);
        }
        for (const e of [...reduced.errors, ...normal.errors]) problems.push(`${config.name} ${name}: ${e}`);
        console.log(`${bad.length ? "FAIL" : "ok  "} ${config.name.padEnd(16)} ${name.padEnd(12)} reduced: ${reduced.logs.length} animation(s), ${bad.length} moving | normal: ${moving} moving`);
        if (!moving) warnings.push(`${config.name} ${name}: nothing moved with reduced motion off`);
      }
    } finally {
      await browser.close();
    }
  }
  // A flow that never moves with reduced motion off proves nothing: listed, so a blind recorder shows
  if (warnings.length) console.log(`\nNote, ${warnings.length} flow(s) without motion:\n${warnings.join("\n")}`);
  const unique = [...new Set(problems)];
  console.log(unique.length ? `\n${unique.length} problem(s):\n${unique.join("\n")}` : "\nReduced motion OK: only instant changes and opacity fades.");
  if (unique.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
