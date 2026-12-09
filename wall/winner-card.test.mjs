import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const app = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const css = (html.match(/#winner-card \{[\s\S]*?\n  \}/) || [""])[0];

test("corner winner card: top-right corner, mirrors the QR card width, never takes clicks", () => {
  const card = html.slice(html.indexOf('<div id="winner-card"'), html.indexOf('<div id="qr-box">'));
  assert.ok(card.includes("本轮得主"));
  assert.ok(card.includes("This round's winner"));
  assert.ok(/<span class="wc-mug"[\s\S]*?<svg[^>]*stroke="#DFFF2F"/.test(card), "mug icon, lime outline");
  assert.match(css, /position: fixed; right: 0; top: 0;/);
  assert.match(css, /width: 168px/);
  assert.match(css, /pointer-events: none/);
  assert.match(css, /opacity: 0; visibility: hidden/);
  assert.match(html, /@media \(max-width: 520px\) \{[\s\S]*?#winner-card \{ width: 140px[^}]*top: var\(--wc-below-header, 146px\)/);
});

test("corner winner card: hidden while the winner popup is open", () => {
  assert.match(html, /body\.award-open #winner-card\.show \{ opacity: 0; visibility: hidden/);
  assert.match(app, /awardOpen = true;\s*document\.body\.classList\.add\("award-open"\)/);
  assert.match(app, /awardOpen = false;\s*document\.body\.classList\.remove\("award-open"\)/);
});

test("corner winner card: fed by the published-winners read, newest first, max 3", () => {
  assert.match(app, /\.then\(function \(rows\) \{ renderWinnerCard\(rows\); announceWinners\(rows\); \}\)/);
  assert.match(app, /\.slice\(0, 3\)/);
  assert.match(app, /list\.slice\(1\)\.forEach/);
  assert.match(app, /function showSampleWinnerCard\(\) \{\s*if \(!wantsWinnerPreview\(\) \|\| raffleSimMode\(\)\) return;/);
  // the read stays behind raffleWinnersRead / localhost raffleSim
  assert.match(app, /function startWinnersPoll\(\) \{\s*if \(!raffleReadEnabled\(\)\) return;/);
});
