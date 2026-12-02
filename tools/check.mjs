// npm run check            all screens
// npm run check podium     one screen
// npm run check -- --all   also in Safari's engine and Firefox, where letters and emojis differ a bit in width
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { at, openHarness, screenIds, writeRegistry } from "./lib.mjs";

const want = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const all = screenIds();
for (const w of want) if (!all.includes(w)) { console.error(`There is no screen "${w}". Found: ${all.join(", ")}`); process.exit(1); }
const ids = want.length ? want : all;
let failed = 0;
const report = new Map(ids.map((id) => [id, []]));

// 1. Rules in the text of the code.
const RULES = [
  [/Math\.random/, "Math.random is not allowed, use kit.rng"],
  [/\bDate\b|performance\.|requestAnimationFrame|setTimeout|setInterval/, "clocks and timers are not allowed, use f.t"],
  [/\bfetch\b|XMLHttpRequest|WebSocket|\bimport\s*\(/, "the internet is not allowed"],
  [/\bdocument\b|\bwindow\b|\bglobalThis\b|\blocalStorage\b|\bnavigator\b/, "the web page is off limits, use the kit"],
  [/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, "no loose colours, use the names in the theme"],
  [/\beval\b|new Function/, "eval is not allowed"],
  [/\bas any\b|@ts-ignore|@ts-nocheck/, "do not switch off type checking"],
];
for (const id of ids) {
  const dir = at("src/screens", id);
  for (const file of fs.readdirSync(dir, { recursive: true })) {
    if (!String(file).endsWith(".ts")) continue;
    const src = fs.readFileSync(dir + "/" + file, "utf8"), code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
    for (const [re, msg] of RULES) if (re.test(code)) report.get(id).push({ what: "rule", detail: `${file}: ${msg}` });
    for (const m of code.matchAll(/from\s+["']([^"']+)["']/g)) if (!/^(\.\.\/\.\.\/(contract|compare|geo)|\.\/)/.test(m[1])) report.get(id).push({ what: "rule", detail: `${file}: import "${m[1]}" is not allowed` });
  }
  const m = /id:\s*["']([^"']+)["']/.exec(fs.readFileSync(dir + "/screen.ts", "utf8"));
  if (m?.[1] !== id) report.get(id).push({ what: "rule", detail: `the id "${m?.[1]}" must be the folder name "${id}"` });
}

// 2. Types.
const good = await writeRegistry({ only: ids });
for (const id of ids) if (!good.includes(id)) report.get(id).push({ what: "crash", detail: "does not compile" });
const tsc = spawnSync(at("node_modules/.bin/tsc"), ["--noEmit", "-p", at("tsconfig.json")], { encoding: "utf8", cwd: at() });
for (const line of tsc.stdout.split("\n")) {
  const m = /^src\/screens\/([^/]+)\/.*error/.exec(line);
  if (m && report.has(m[1])) report.get(m[1]).push({ what: "types", detail: line });
  else if (/error TS/.test(line) && !m) { console.log("  shared code:", line); if (!want.length) failed++; }
}

// 3. The pictures.
const { browser, page } = await openHarness();
const others = [];
if (process.argv.includes("--all")) for (const name of ["webkit", "firefox"]) others.push({ name, ...(await openHarness(name)) });
for (const id of ids) {
  let ms = 0;
  if (good.includes(id)) {
    const r = await page.evaluate((id) => window.AW.check(id), id);
    report.get(id).push(...r.problems); ms = r.ms;
    // Speed only counts in Chromium, so it is the same test everywhere.
    for (const o of others) for (const p of (await o.page.evaluate((id) => window.AW.check(id), id)).problems) if (p.what !== "slow") report.get(id).push({ ...p, detail: `${p.detail} (${o.name})` });
  }
  const list = report.get(id);
  console.log(`${list.length ? "FAIL" : "ok  "}  ${id}${ms ? `  (${ms} ms per frame)` : ""}`);
  const seen = new Set();
  for (const p of list) { const k = p.what + p.detail; if (!seen.has(k)) console.log(`      ${p.what}: ${p.detail}`); seen.add(k); }
  if (list.length) failed++;
}
for (const b of [browser, ...others.map((o) => o.browser)]) await b.close();
await writeRegistry().catch(() => {});
console.log(failed ? `\n${failed} with problems.` : "\nAll good.");
process.exit(failed ? 1 : 0);
