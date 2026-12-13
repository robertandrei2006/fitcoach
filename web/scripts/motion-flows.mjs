// Interactions shared by scripts/motion-check.mjs (reduced-motion check) and scripts/motion-videos.mjs
// (Playwright videos). Each flow gets a logged-in page and plays one interaction like a user would.
// Writes are faked with page.route() (saving a set, sending a chat message), so running the checks
// never changes the database.

export const PASSWORD = "Password123!";

export async function login(context, who) {
  const email = who.includes("@") ? who : `${who}@example.com`;
  const res = await context.request.post("/api/auth/login", { data: { email, password: PASSWORD } });
  if (!res.ok()) throw new Error(`Login as ${email} failed: ${res.status()}`);
}

async function open(page, route) {
  await page.goto(route, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400); // entrance animations of the page itself
}

async function firstWorkout(page) {
  await open(page, "/client/workouts");
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  const href = hrefs.find((h) => /^\/client\/workouts\/\d+$/.test(h));
  if (!href) throw new Error("no workout found for client01");
  return href;
}

// Fake "save set": answers like the API, with a personal record so the banner shows too
async function fakeSetSave(page) {
  await page.route(/\/api\/workouts\/\d+\/sets$/, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON();
    await route.fulfill({
      json: {
        set: { id: 999999, ...body },
        record: { weight_kg: Number(body.weight_kg) || 40, reps: Number(body.reps), e1rm: 52.5, previous_best: 50 },
      },
    });
  });
}

// Fake "send message": the API answers with the new message, nothing is stored
async function fakeChatSend(page) {
  await page.route(/\/api\/conversations\/\d+\/messages(\?.*)?$/, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const { body } = route.request().postDataJSON();
    await route.fulfill({ json: { message: { id: 99999999, sender_id: -1, body, created_at: new Date().toISOString() } } });
  });
}

const nav = (page) => page.getByRole("navigation", { name: "Main" });

export const FLOWS = {
  // Bottom pill nav: Today -> Diary -> Workouts -> Today
  nav: {
    as: "client01",
    async run(page) {
      await open(page, "/client");
      for (const name of ["Diary", "Workouts", "Today"]) {
        await nav(page).getByRole("link", { name, exact: true }).click();
        await page.waitForURL((u) => u.pathname.startsWith(name === "Today" ? "/client" : `/client/${name.toLowerCase()}`));
        await page.waitForTimeout(700);
      }
    },
  },
  // Rest timer: open the sheet, pick a preset, close it
  restTimer: {
    as: "client01",
    async run(page) {
      await open(page, await firstWorkout(page));
      await page.evaluate(() => localStorage.removeItem("fc-rest-timer"));
      await page.reload({ waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Open rest timer" }).click();
      await page.waitForTimeout(700);
      const d = page.locator("dialog[open]");
      await d.getByRole("button", { name: "1:00", exact: true }).click();
      await page.waitForTimeout(300);
      await d.getByRole("button", { name: "Start", exact: true }).click();
      await page.waitForTimeout(1600); // the ring moves
      await d.getByRole("button", { name: "Close", exact: true }).click();
      await page.waitForTimeout(600);
    },
  },
  // Tick a set (faked save) -> check mark, row confirmation, personal record banner
  tickSet: {
    as: "client01",
    async run(page) {
      await fakeSetSave(page);
      await open(page, await firstWorkout(page));
      const save = page.getByRole("button", { name: /^Save set \d+$/ }).first();
      if (!(await save.count())) throw new Error("no unsaved set on the workout page");
      const form = save.locator("xpath=ancestor::form");
      await form.scrollIntoViewIfNeeded();
      const reps = form.getByRole("spinbutton", { name: /reps$/ });
      if (!(await reps.inputValue())) await reps.fill("8");
      await page.waitForTimeout(300);
      await save.click();
      await page.waitForTimeout(1500);
    },
  },
  // Rest ends while the page is open: the pill pulses once
  restEnds: {
    as: "client01",
    async run(page) {
      await open(page, await firstWorkout(page));
      await page.evaluate(() => localStorage.setItem("fc-rest-timer", JSON.stringify({
        status: "running", duration: 30, endAt: Date.now() + 2500, remaining: 30, auto: false })));
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForTimeout(3500);
    },
  },
  // Chat: send a message (faked)
  chat: {
    as: "client01",
    async run(page) {
      await fakeChatSend(page);
      await open(page, "/client/chat");
      const box = page.getByRole("textbox", { name: "Message" });
      await box.fill("See you tomorrow at 18:00!");
      await page.waitForTimeout(300);
      await box.press("Enter");
      await page.waitForTimeout(1000);
    },
  },
  // Diary: previous day and back (macro bars and numbers change)
  diary: {
    as: "client01",
    async run(page) {
      await open(page, "/client/diary");
      await page.getByRole("link", { name: "Previous day" }).click();
      await page.waitForURL(/date=/);
      await page.waitForTimeout(700);
      await page.getByRole("link", { name: "Next day" }).click();
      await page.waitForTimeout(700);
    },
  },
  // Progress: weight chart draws, a check-in photo opens and closes
  progress: {
    as: "client01",
    async run(page) {
      await page.goto("/client/progress", { waitUntil: "networkidle" });
      await page.waitForTimeout(900);
      const photo = page.getByRole("button", { name: /check-in$/ }).first();
      if (await photo.count()) {
        await photo.scrollIntoViewIfNeeded();
        await photo.click();
        await page.waitForTimeout(600);
        await page.locator("dialog[open]").getByRole("button", { name: "Close", exact: true }).click();
        await page.waitForTimeout(500);
      }
    },
  },
  // Theme switch on the profile (segmented control) and back to Auto
  themeSwitch: {
    as: "client01",
    async run(page) {
      await open(page, "/client/profile");
      const theme = page.getByRole("radiogroup", { name: "Theme" });
      for (const name of ["Dark", "Light", "Auto"]) {
        await theme.getByRole("radio", { name }).click();
        await page.waitForTimeout(500);
      }
    },
  },
  // Trainer: laptop top nav and the client tabs (segmented links)
  trainer: {
    as: "trainer01",
    async run(page) {
      await open(page, "/trainer");
      const width = page.viewportSize().width;
      if (width >= 768) {
        const top = page.getByRole("navigation", { name: "Main" }).first();
        for (const name of ["Messages", "Earnings", "Clients"]) {
          const link = top.getByRole("link", { name, exact: true });
          if (!(await link.count())) continue;
          await link.click();
          await page.waitForTimeout(700);
        }
      }
      await open(page, "/trainer");
      const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      const client = hrefs.find((h) => /^\/trainer\/clients\/\d+$/.test(h));
      if (!client) return;
      await open(page, client);
      const tabs = page.getByRole("navigation", { name: "Client sections" });
      const links = tabs.getByRole("link");
      const n = await links.count();
      for (let i = 1; i < Math.min(n, 3); i++) {
        await links.nth(i).click();
        await page.waitForTimeout(700);
      }
    },
  },
  // Admin: the editor modal
  admin: {
    as: "admin",
    async run(page) {
      await open(page, "/admin/data/exercises");
      await page.getByRole("button", { name: "+ New row" }).click();
      await page.waitForTimeout(600);
      await page.locator("dialog[open]").getByRole("button", { name: "Cancel" }).click();
      await page.waitForTimeout(500);
    },
  },
};
