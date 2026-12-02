// Makes .cache/gallery.html: every screen at several moments, with normal and difficult text.
import fs from "node:fs";
import { at, openHarness, writeRegistry } from "./lib.mjs";

const want = process.argv.slice(2).filter((a) => !a.startsWith("-"));
await writeRegistry();
const { browser, page } = await openHarness();
const list = (await page.evaluate(() => window.AW.screens)).filter((s) => !want.length || want.includes(s.id));
let html = `<!doctype html><meta charset="utf-8"><title>Gallery</title><style>body{font:14px system-ui;background:#222;color:#eee;margin:24px}div{display:flex;gap:10px;margin:8px 0 32px;overflow-x:auto}figure{margin:0}img{width:216px;display:block}figcaption{font-size:12px;opacity:.7}</style>`;
for (const s of list) {
  html += `<h2>${s.id} (${s.shape})</h2><div>`;
  const { intro, loop } = s.timing;
  const shots = [["normal", intro * 0.3], ["normal", intro * 0.65], ["normal", intro], ["normal", intro + loop / 2], ["longest", intro], ["one-word", intro], ["shortest", intro], ["accents", intro]];
  for (const [kind, t] of shots) {
    const src = await page.evaluate(([id, k, t]) => { try { return window.AW.png(id, k, t, 432); } catch (e) { return "error: " + e.message; } }, [s.id, kind, t]);
    html += src.startsWith("data:") ? `<figure><img src="${src}"><figcaption>${kind}, ${Math.round(t)} ms</figcaption></figure>` : `<figure>${src}</figure>`;
  }
  html += "</div>";
}
fs.writeFileSync(at(".cache/gallery.html"), html);
await browser.close();
console.log(`Gallery with ${list.length} screens: ${at(".cache/gallery.html")}`);
