// npm run new-screen podium ranking
import fs from "node:fs";
import { at } from "./lib.mjs";

const args = process.argv.slice(2).filter((a) => a !== "--shape"), [id, shape] = args;
const src = fs.readFileSync(at("src/shapes/index.ts"), "utf8");
const body = src.slice(src.indexOf("export const shapes"));
const shapes = [...body.matchAll(/^  (\w+): \{$/gm)].map((m) => m[1]);
if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id ?? "") || !shapes.includes(shape)) {
  console.error(`Use: npm run new-screen <name> <shape>\nName: small letters and dashes.\nShapes: ${shapes.join(", ")}`);
  process.exit(1);
}
const dir = at("src/screens", id);
if (fs.existsSync(dir)) { console.error(`src/screens/${id} already exists.`); process.exit(1); }
fs.mkdirSync(dir);
fs.writeFileSync(dir + "/screen.ts", `import { defineScreen } from "../../contract";

// One line: what is the idea of this screen?
export default defineScreen({
  id: "${id}",
  shape: "${shape}",
  about: "One sentence for the AI that picks screens.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: { intro: 1800, loop: 6000 },

  prepare(data, kit) {
    return {
      data,
      // Fit every text here, once.
      title: kit.fit("${id}", { font: "display", size: 120, min: 60, maxW: 900, maxLines: 2 }),
    };
  },

  draw(kit, s, f) {
    kit.pattern("cobalt", "sunburst", f.phase);
    const p = kit.snap(f.t, 200);
    kit.at({ x: kit.safe.cx, y: kit.safe.cy, scale: p }, () => kit.text(s.title, { x: 0, y: 0, color: "cream", echo: "cobalt" }));
  },

  sounds: [{ at: 200, play: "pop" }],
  describe: () => "Say here in words what the screen shows.",
});
`);
console.log(`Made src/screens/${id}/screen.ts\nNext: npm run check ${id}\nThen: npm run gallery ${id}`);
