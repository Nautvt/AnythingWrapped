// Shared by the tools: finds screens, bundles code, opens the test page.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const at = (...p) => path.join(ROOT, ...p);
const read = (p) => fs.readFileSync(p, "utf8");

export function screenIds() {
  return fs.readdirSync(at("src/screens"), { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(at("src/screens", d.name, "screen.ts"))).map((d) => d.name).sort();
}

/** Screens that do not compile are left out with a warning. With `strict`, they stop the build. */
export async function writeRegistry({ strict = false, only = null } = {}) {
  const good = [];
  for (const id of only ?? screenIds()) {
    try {
      await build({ entryPoints: [at("src/screens", id, "screen.ts")], bundle: true, write: false, format: "esm", target: "es2022", logLevel: "silent" });
      good.push(id);
    } catch (e) {
      const msg = e.errors?.[0]?.text ?? e.message;
      if (strict) throw new Error(`The screen "${id}" does not compile: ${msg}`);
      console.warn(`! Left out "${id}", it does not compile yet: ${msg}`);
    }
  }
  const text = `// Made by tools/build.mjs. Do not edit.\n` + good.map((id, i) => `import s${i} from "./${id}/screen";`).join("\n") +
    `\nimport type { ScreenDef } from "../contract";\nexport const screens: ScreenDef<any, any>[] = [${good.map((_, i) => "s" + i).join(", ")}];\n`;
  const file = at("src/screens/_registry.ts");
  if (!fs.existsSync(file) || read(file) !== text) fs.writeFileSync(file, text);
  return good;
}

export async function bundle(entry, opts = {}) {
  const r = await build({ entryPoints: [at(entry)], bundle: true, write: false, format: "iife", target: "es2022", minify: true, charset: "utf8", legalComments: "none", logLevel: "silent", ...opts });
  return r.outputFiles[0].text;
}

export function fonts() {
  return fs.readdirSync(at("assets/fonts"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().map((n) => {
    const info = JSON.parse(read(at("assets/fonts", n, "info.json")));
    return { family: info.family, weights: info.weights, data: fs.readFileSync(at("assets/fonts", n, "font.woff")).toString("base64") };
  });
}

const assetDirs = (kind) => fs.existsSync(at("assets", kind)) ? fs.readdirSync(at("assets", kind), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
/** Every asset must say where it comes from and under which licence. */
function info(kind, n) {
  const f = at("assets", kind, n, "info.json");
  if (!fs.existsSync(f)) throw new Error(`assets/${kind}/${n} has no info.json`);
  const j = JSON.parse(read(f));
  for (const k of ["source", "licence"]) if (!j[k]) throw new Error(`assets/${kind}/${n}/info.json has no "${k}"`);
  return j;
}
export function music() {
  return assetDirs("music").map((n) => {
    if (!/^[\w-]+$/.test(n)) throw new Error(`Use only letters, digits and dashes in assets/music/${n}`);
    return { id: n, info: info("music", n), file: at("assets/music", n, "track.mp3") };
  });
}
export function sounds() {
  return Object.fromEntries(assetDirs("sounds").map((n) => { info("sounds", n); return [n, fs.readFileSync(at("assets/sounds", n, "sound.mp3")).toString("base64")]; }));
}
/** JSON that is safe inside a script tag. */
export const inline = (v) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16));

export async function harnessPage() {
  const js = await bundle("src/harness.ts");
  fs.mkdirSync(at(".cache"), { recursive: true });
  const file = at(".cache/harness.html");
  fs.writeFileSync(file, `<!doctype html><meta charset="utf-8"><script type="application/json" id="aw-fonts">${inline(fonts())}</script><script>${js.replace(/<\/script/g, "<\\/script")}</script>`);
  return "file://" + file;
}
/** Browser names: chromium, webkit (Safari) and firefox. */
export async function openHarness(name = "chromium") {
  const browsers = await import("playwright");
  const url = await harnessPage(), browser = await browsers[name].launch(), page = await browser.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.goto(url);
  await page.evaluate(() => window.AW.ready());
  return { browser, page };
}
