// Takes the screenshots of the demo video from a local app. See README.md in this folder.
// Run it from the repository root: node docs/video/capture.mjs
// It needs the local API (port 3001), the web app (port 3100) and a local database with the starter characters.
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const out = fileURLToPath(new URL("./shots/", import.meta.url));
const require = createRequire(`${root}e2e/package.json`);
const pg = require("pg");
const { chromium } = require("@playwright/test");

const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://wanderer:wanderer@localhost:5433/wanderer_test";
const BASE = process.env.WEB_URL ?? "http://localhost:3100";
// Set CHROME_PATH to the Chrome Headless Shell of HyperFrames if Playwright has no browser.
const executablePath = process.env.CHROME_PATH;

/** Makes the demo user and one session in the local database, and gives the session token. */
async function makeSession() {
  const db = new pg.Client({ connectionString: DATABASE_URL });
  await db.connect();
  try {
    await db.query("DELETE FROM users WHERE handle = 'demo_wren'");
    const { rows } = await db.query(
      `INSERT INTO users (id, email, google_sub, name, handle, role)
       VALUES (gen_random_uuid(), 'wren@example.com', 'demo-wren', 'Wren', 'demo_wren', 'user') RETURNING id`,
    );
    const token = randomBytes(32).toString("base64url");
    await db.query(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (gen_random_uuid(), $1, $2, now() + interval '1 day')`,
      [rows[0].id, createHash("sha256").update(token).digest("hex")],
    );
    return token;
  } finally {
    await db.end();
  }
}

const token = await makeSession();
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const context = await browser.newContext({ viewport: { width: 1920, height: 940 } });
const page = await context.newPage();

async function shot(name) {
  await page.addStyleTag({ content: "nextjs-portal { display: none !important }" }); // hides the dev badge
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}${name}.png` });
  console.log(name, page.url());
}

await page.goto(`${BASE}/`);
await shot("1-landing");
await page.evaluate(() => window.scrollTo(0, 560));
await shot("2-landing-portraits");

await context.addCookies([
  { name: "__Host-wanderer_session", value: token, domain: "localhost", path: "/", httpOnly: true, secure: true, sameSite: "Lax" },
]);
await page.goto(`${BASE}/discover`);
await shot("3-discover");
await page.getByRole("link", { name: /Hobb Underbough/ }).first().click();
await shot("4-character");
await page.getByRole("button", { name: /start a new chat/i }).or(page.getByRole("link", { name: /start a new chat/i })).first().click();
await page.waitForTimeout(2500);
await shot("5-chat");
await page.goto(`${BASE}/create`);
await shot("6-create");
await browser.close();
