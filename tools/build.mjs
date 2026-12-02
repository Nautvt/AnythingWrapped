// Makes dist/: the ready-made player and the catalogue. Users never need to run this.
import crypto from "node:crypto";
import fs from "node:fs";
import { build } from "esbuild";
import { at, bundle, fonts, inline, music, sounds, writeRegistry } from "./lib.mjs";

const strict = process.argv.includes("--strict");
const ids = await writeRegistry({ strict });
const js = (await bundle("src/main.ts")).replace(/<\/script/g, "<\\/script");
const css = fs.readFileSync(at("src/page.css"), "utf8").trim();
const hash = "'sha256-" + crypto.createHash("sha256").update(js).digest("base64") + "'";
const tracks = music(), f = inline(fonts()), m = inline({ sounds: sounds() });

/** The offline file may not use the internet at all. The web page may only talk to itself. */
function page(mode) {
  const csp = `default-src 'none'; script-src ${hash}; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data: blob:; worker-src blob:; base-uri 'none'; form-action 'none'; connect-src ${mode === "site" ? "'self'" : "'none'"}`;
  return `<!doctype html>
<html lang="en" data-mode="${mode}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#160B33">
<title>Anything Wrapped</title>
<style>${css}</style>
</head>
<body>
<div id="app"><div class="page"><h1>Almost there</h1><p>This app can't play the story.</p><p><b>iPhone:</b> ask for the web link or the video.</p><p><b>Computer or Android:</b> open this file in a browser.</p></div></div>
<script type="application/json" id="aw-story">null</script>
<script type="application/json" id="aw-media">${m}</script>
<script type="application/json" id="aw-fonts">${f}</script>
<script>${js}</script>
</body>
</html>
`;
}
fs.rmSync(at("dist"), { recursive: true, force: true });
fs.mkdirSync(at("dist/site/music"), { recursive: true });
fs.writeFileSync(at("dist/player.html"), page("file"));
fs.writeFileSync(at("dist/site/index.html"), page("site"));
fs.writeFileSync(at("dist/site/.nojekyll"), "");
for (const t of tracks) fs.copyFileSync(t.file, at("dist/site/music", t.id + ".mp3"));

fs.mkdirSync(at(".cache"), { recursive: true });
await build({ entryPoints: [at("src/catalogue.ts")], bundle: true, format: "esm", platform: "node", outfile: at(".cache/catalogue.mjs"), logLevel: "silent" });
const { catalogue, places } = await import(at(".cache/catalogue.mjs") + "?" + Date.now());
fs.writeFileSync(at("dist/catalogue.json"), JSON.stringify(catalogue(tracks.map((t) => t.id)), null, 1) + "\n");
fs.writeFileSync(at("dist/places.json"), JSON.stringify(places()) + "\n");
console.log(`Built ${ids.length} screens. player.html is ${Math.round(fs.statSync(at("dist/player.html")).size / 1024)} KB.`);
