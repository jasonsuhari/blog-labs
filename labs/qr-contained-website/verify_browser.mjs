import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, "outputs");
const payload = await readFile(join(output, "decoded-payload.txt"), "utf8");
const manifest = JSON.parse(await readFile(join(output, "manifest.json"), "utf8"));
const hash = createHash("sha256").update(payload).digest("hex");

if (hash !== manifest.payload_sha256) {
  throw new Error("decoded QR payload does not match the build manifest");
}

const browser = await chromium.launch({ headless: true });
const chromiumVersion = browser.version();
const context = await browser.newContext({
  offline: true,
  viewport: { width: 900, height: 900 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const networkRequests = [];
page.on("request", (request) => {
  if (/^https?:/.test(request.url())) networkRequests.push(request.url());
});

await page.goto(payload, { waitUntil: "load" });
const before = await page.locator("output").textContent();
await page.locator("button").click();
await page.locator("button").click();
const after = await page.locator("output").textContent();
const state = await page.evaluate(() => ({
  protocol: location.protocol,
  title: document.title,
  heading: document.querySelector("h1")?.textContent,
  resourceEntries: performance.getEntriesByType("resource").length,
  bodyBackground: getComputedStyle(document.body).backgroundColor,
}));

await page.screenshot({ path: join(output, "decoded-site-browser.png"), fullPage: true });
await browser.close();

const verification = {
  format: "qr-contained-website-browser-verification/v1",
  chromium: chromiumVersion,
  node: process.version,
  offline: true,
  payload_sha256: hash,
  protocol: state.protocol,
  title: state.title,
  heading: state.heading,
  counter_before: before,
  counter_after_two_clicks: after,
  resource_entries: state.resourceEntries,
  http_requests: networkRequests,
  body_background_after_two_clicks: state.bodyBackground,
  passed:
    state.protocol === "data:" &&
    state.title === "QR Habitat" &&
    state.heading === "This website lives in a QR code." &&
    before === "0" &&
    after === "2" &&
    state.bodyBackground === "rgb(255, 187, 221)" &&
    state.resourceEntries === 0 &&
    networkRequests.length === 0,
};

await writeFile(
  join(output, "browser-verification.json"),
  `${JSON.stringify(verification, null, 2)}\n`,
  "utf8",
);
console.log(JSON.stringify(verification, null, 2));
if (!verification.passed) process.exitCode = 1;
