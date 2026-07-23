import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const evidenceText = await readFile(join(here, "mapbox-3d-city-evidence.json"), "utf8");
const evidence = JSON.parse(evidenceText);
const screenshot = await readFile(join(here, "mapbox-3d-city-live.png"));

assert.equal(evidence.schemaVersion, 1);
assert.equal(evidence.library, "Mapbox GL JS");
assert.equal(evidence.libraryVersion, "3.26.0");
assert.equal(evidence.style, "mapbox://styles/mapbox/standard");
assert.equal(evidence.city, "Lower Manhattan");
assert.equal(evidence.viewport.width, 1440);
assert.equal(evidence.viewport.height, 900);
assert.ok(evidence.firstIdleMs > 0);
assert.ok(evidence.webgl.includes("SwiftShader"));
assert.ok(evidence.frameTest.durationMs >= 6000);
assert.ok(evidence.frameTest.frames >= 1);
assert.deepEqual(evidence.errors, []);
assert.deepEqual(evidence.capture.pageErrors, []);
assert.deepEqual(evidence.capture.networkFailures, []);
assert.ok(!/p[ks]\.[A-Za-z0-9._-]{20,}/.test(evidenceText), "Evidence contains a token-like string.");

assert.equal(screenshot.subarray(1, 4).toString("ascii"), "PNG");
assert.equal(screenshot.readUInt32BE(16), 1440);
assert.equal(screenshot.readUInt32BE(20), 900);

console.log("Mapbox runtime evidence verification passed.");
console.log("Checked the scene identity, dimensions, timing boundary, empty error list, screenshot header, and token redaction.");
