// Short Playwright videos of the main interactions, at phone size, to watch the motion.
//
//   npm run shots:motion            (the app must be running, like for npm run shots)
//   npm run shots:motion -- nav chat  (only these flows)
//
// Saves web/shots/motion/<flow>__<theme>.webm (gitignored) for the flows below, in Chromium at 390x844,
// light and dark. The flows are in scripts/motion-flows.mjs; saving a set and sending a message are
// faked there, so nothing is written to the database.
import { chromium } from "playwright";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { FLOWS, login } from "./motion-flows.mjs";

const URL = process.env.SHOTS_URL || "http://localhost:3000";
const SIZE = { width: 390, height: 844 };
const DEFAULT = ["nav", "restTimer", "tickSet", "restEnds", "chat", "diary", "themeSwitch"];

async function main() {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
  const outDir = path.join(process.cwd(), "shots", "motion");
  const tmp = path.join(outDir, ".tmp");
  await mkdir(tmp, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const name of names) {
      const flow = FLOWS[name];
      if (!flow) throw new Error(`unknown flow "${name}" (${Object.keys(FLOWS).join(", ")})`);
      for (const theme of ["light", "dark"]) {
        const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 2, baseURL: URL, recordVideo: { dir: tmp, size: SIZE } });
        await context.addInitScript((t) => {
          try { localStorage.setItem("fc-theme", t); } catch { /* ignore */ }
        }, theme);
        await login(context, flow.as);
        const page = await context.newPage();
        page.setDefaultTimeout(6000);
        try {
          await flow.run(page);
        } catch (e) {
          console.log(`  ${name} ${theme}: ${e.message.split("\n")[0]}`);
        }
        await page.waitForTimeout(300);
        await context.close(); // the video is written on close
        const file = path.join(outDir, `${name}__${theme}.webm`);
        await page.video().saveAs(file);
        await page.video().delete();
        console.log(`saved shots/motion/${path.basename(file)}`);
      }
    }
  } finally {
    await browser.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
