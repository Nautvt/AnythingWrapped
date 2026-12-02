// npm test: the story rules, and whether finalise.py and the player agree on them.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { at, openHarness, writeRegistry } from "./lib.mjs";

const py = process.platform === "win32" ? "python" : "python3";
const base = JSON.parse(fs.readFileSync(at("examples/music/story.json"), "utf8"));
const cases = [];
const place = (id) => base.screens.findIndex((x) => x.screen === id), NUMBER = place("number-odometer"), LIST = place("top-list-tunnel");
/** Change a copy of the good story and say which mistakes must be found. */
const t = (name, codes, change) => { const s = structuredClone(base); const r = change?.(s); cases.push({ name, codes, story: r === undefined ? s : r }); };
const numbers = JSON.parse(fs.readFileSync(at("examples/numbers/story.json"), "utf8"));
/** The same, but change only one screen of the numbers story. `fact` adds a fact. */
const n = (screen, name, codes, change) => t(`${screen}: ${name}`, codes, () => {
  const s = structuredClone(numbers), i = s.screens.findIndex((x) => x.screen === screen);
  change(s.screens[i].data, (id, value) => { s.facts.push({ id, value, how: "x", source: "x" }); return { fact: id }; });
  return s;
});
const D = (s, i) => s.screens[i].data;

t("good story", []);
t("not an object", ["story-not-object"], () => [1]);
t("null", ["story-not-object"], () => null);
t("wrong version", ["wrong-version"], (s) => { s.version = 2; });
t("version true", ["wrong-version"], (s) => { s.version = true; });
t("no title", ["missing-field"], (s) => { delete s.title; });
t("bad date", ["bad-period"], (s) => { s.period.to = "soon"; });
t("dates swapped", ["bad-period"], (s) => { s.period.from = "2026-12-31"; });
t("unknown screen", ["unknown-screen"], (s) => { s.screens[NUMBER].screen = "nope"; });
t("screen name __proto__", ["unknown-screen"], (s) => { s.screens[NUMBER].screen = "__proto__"; });
t("field named constructor", ["unknown-field"], (s) => { D(s, NUMBER).constructor = "x"; });
t("missing field", ["missing-field"], (s) => { delete D(s, NUMBER).unit; });
t("empty text", ["missing-field"], (s) => { D(s, NUMBER).unit = "  "; });
t("unknown field", ["unknown-field"], (s) => { D(s, NUMBER).colour = "red"; });
t("text too long", ["too-long"], (s) => { D(s, NUMBER).unit = "kilometres and more"; });
t("too long after filling in", ["too-long"], (s) => { D(s, NUMBER).unit = "{topNames.1} x"; });
t("typed number in text", ["bare-number"], (s) => { D(s, NUMBER).line = "That is 53 days."; });
t("top 5 above five items", [], (s) => { D(s, LIST).badge = "Top 5"; D(s, LIST).title = "Your top 5"; });
t("top 4 above five items", ["bare-number"], (s) => { D(s, LIST).badge = "Top 4"; });
t("typed number in Arabic digits", ["bare-number"], (s) => { D(s, NUMBER).line = "That is ٥٣ days."; });
t("year of the period is fine", [], (s) => { D(s, NUMBER).line = "See you in 2027."; });
t("year outside the period", ["bare-number"], (s) => { D(s, NUMBER).line = "As in 2031."; });
t("digits in a name are fine", [], (s) => { D(s, LIST).items[0].label = "Blink-182"; });
t("number instead of fact", ["number-not-fact"], (s) => { D(s, NUMBER).value = 1284; });
t("unknown fact", ["unknown-fact"], (s) => { D(s, NUMBER).value = { fact: "nope" }; });
t("unknown fact in text", ["unknown-fact"], (s) => { D(s, NUMBER).line = "So {nope}."; });
t("list fact without position", ["fact-needs-index"], (s) => { D(s, NUMBER).value = { fact: "topPlays" }; });
t("position too high", ["unknown-fact"], (s) => { D(s, NUMBER).value = { fact: "topPlays", i: 9 }; });
t("position below zero", ["wrong-type"], (s) => { D(s, NUMBER).value = { fact: "topPlays", i: -1 }; });
t("text fact as number", ["wrong-type"], (s) => { D(s, NUMBER).value = { fact: "topNames", i: 0 }; });
t("fact without formula", ["fact-incomplete"], (s) => { delete s.facts[0].how; });
t("fact twice", ["bad-fact"], (s) => { s.facts.push({ ...s.facts[0] }); });
t("fact with a strange id", ["bad-fact", "unknown-fact"], (s) => { s.facts[0].id = "1x"; });
t("fact value is an object", ["bad-fact"], (s) => { s.facts.push({ id: "x", value: {}, how: "x", source: "x" }); });
t("unknown format", ["bad-fact"], (s) => { s.facts[0].format = "euro"; });
t("date fact", [], (s) => { s.facts.push({ id: "d", value: "2026-09-20", format: "date", how: "x", source: "x" }); D(s, NUMBER).line = "It was {d}."; });
t("date fact counts its full length", ["too-long"], (s) => { s.facts.push({ id: "d", value: "2026-09-20", format: "date", how: "x", source: "x" }); D(s, NUMBER).unit = "on {d}"; });
t("month facts", [], (s) => { s.facts.push({ id: "m", value: ["2026-09", "2026-01"], format: "month", how: "x", source: "x" }); D(s, NUMBER).line = "From {m.1} to {m.0}."; });
t("date that does not exist", ["bad-fact"], (s) => { s.facts.push({ id: "d", value: "2026-02-30", format: "date", how: "x", source: "x" }); });
t("date fact with a number", ["bad-fact"], (s) => { s.facts.push({ id: "d", value: 20, format: "date", how: "x", source: "x" }); });
t("month fact with a day", ["bad-fact"], (s) => { s.facts.push({ id: "m", value: "2026-09-20", format: "month", how: "x", source: "x" }); });
t("too few items", ["too-few"], (s) => { D(s, LIST).items = D(s, LIST).items.slice(0, 2); });
t("too many items", ["too-many"], (s) => { D(s, LIST).items.push(D(s, LIST).items[4]); });
t("wrong order", ["wrong-order"], (s) => { D(s, LIST).items.reverse(); });
t("list is text", ["wrong-type"], (s) => { D(s, LIST).items = "a"; });
t("no cover", ["cover-first"], (s) => { s.screens.shift(); });
t("cover in the middle", ["cover-first", "same-screen-twice"], (s) => { s.screens.push(s.screens[0]); });
t("same screen twice", ["same-screen-twice"], (s) => { s.screens.push(s.screens[NUMBER]); });
t("two comparisons on the same screen", [], (s) => { s.screens.splice(2, 0, s.screens[place("scale-time")]); });
t("three comparisons on the same screen", ["same-screen-twice"], (s) => { const c = s.screens[place("scale-time")]; s.screens.splice(2, 0, c, c); });
t("no comparison", ["no-comparison"], (s) => { s.screens = s.screens.filter((x) => !x.screen.startsWith("scale-")); });
t("no comparison in a neutral story", [], (s) => { s.screens = s.screens.filter((x) => !x.screen.startsWith("scale-")); s.tone = "neutral"; });
t("no comparison in a short story", [], (s) => { s.screens = [s.screens[0], s.screens[LIST], s.screens[s.screens.length - 1]]; });
t("no screens", ["missing-field"], (s) => { s.screens = []; });
t("unknown music", ["unknown-music"], (s) => { s.music = "nope"; });
t("unknown tone", ["wrong-type"], (s) => { s.tone = "angry"; });
t("code in a title is just text", [], (s) => { s.title = "</script><script>alert(1)</script>"; });

n("scale-text", "good", [], () => {});
n("scale-text", "own with size", [], (d, fact) => { d.own = "your book"; d.ownSize = fact("w", 90000); });
n("scale-text", "own without size", ["goes-together"], (d) => { d.own = "your book"; });
n("scale-text", "size without own", ["goes-together"], (d, fact) => { d.ownSize = fact("w", 90000); });
n("scale-text", "size zero", ["not-above-zero"], (d, fact) => { d.own = "your book"; d.ownSize = fact("w", 0); });
n("scale-text", "unknown measure", ["wrong-type"], (d) => { d.measure = "bananas"; });
const map = (name, codes, places, rest) => n("map-explorer", name, codes, (d, fact) => { for (const k of Object.keys(d)) if (k !== "intro") delete d[k]; Object.assign(d, { show: "area", places }, rest?.(fact)); });
map("known names", [], [{ label: "Amsterdam" }, { label: "NEW YORK" }, { label: "the Netherlands" }, { label: "Cote d'Ivoire" }, { label: "Österreich" }, { label: "St. Lucia" }, { label: "NL" }]);
map("unknown name", ["unknown-place"], [{ label: "Grandma" }]);
map("unknown name with a known place", [], [{ label: "Grandma", place: "Groningen" }]);
map("unknown place with a known name", [], [{ label: "Paris", place: "Narnia" }]);
map("both unknown", ["unknown-place"], [{ label: "Grandma", place: "Narnia" }]);
map("small letters are no country code", ["unknown-place"], [{ label: "nl" }]);
map("only signs", ["unknown-place"], [{ label: "---" }]);
map("name from a fact", [], [{ label: "{city}" }], (fact) => void fact("city", "Rome"));
map("unknown name from a fact", ["unknown-place"], [{ label: "{city}" }], (fact) => void fact("city", "Grandma"));
map("exact spot", [], [{ label: "Cabin", at: "61.12, 8.44" }, { label: "South", at: "-33.9;151" }]);
map("spot off the Earth", ["bad-spot"], [{ label: "Cabin", at: "91,8" }]);
map("spot in words", ["bad-spot"], [{ label: "Paris", at: "near Paris" }]);
map("spot with too much", ["bad-spot"], [{ label: "Cabin", at: "61.12,8.44,3" }]);
map("route of one place", ["too-few"], [{ label: "Rome" }], () => ({ show: "route" }));
map("route of one place with an outline", [], [{ label: "Start" }], (fact) => ({ show: "route", outline: fact("o", [52, 5, 53, 6, 54, 7]) }));
map("outline with an odd count", ["bad-outline"], [{ label: "Start" }], (fact) => ({ outline: fact("o", [52, 5, 53, 6, 54, 7, 55]) }));
map("outline off the Earth", ["bad-outline"], [{ label: "Start" }], (fact) => ({ outline: fact("o", [5, 152, 53, 6, 154, 7]) }));
map("outline too short", ["too-few"], [{ label: "Start" }], (fact) => ({ outline: fact("o", [52, 5]) }));
map("place is a number", ["wrong-type"], [{ label: "Rome" }, 5]);
map("label is a number", ["wrong-type"], [{ label: 5 }]);

await writeRegistry();
const cat = JSON.parse(fs.readFileSync(at("dist/catalogue.json"), "utf8"));
const { browser, page } = await openHarness();
fs.mkdirSync(at(".cache"), { recursive: true });
let failed = 0;
const fine = (x) => [...new Set(x)].filter((c) => c !== "finale-last").sort().join(",");
for (const c of cases) {
  const f = at(".cache/case.json");
  fs.writeFileSync(f, JSON.stringify(c.story));
  const p = spawnSync(py, [at("finalise.py"), f, "--json"], { encoding: "utf8" });
  let a;
  try { a = fine(JSON.parse(p.stdout).map((i) => i.code)); } catch { a = "crash: " + p.stderr.trim().split("\n").pop(); }
  const b = fine((await page.evaluate(([s, music]) => window.AW.checkStory(s, { strict: true, music }), [c.story, cat.music])).map((i) => i.code));
  const want = fine(c.codes);
  if (a !== want || b !== want) { failed++; console.log(`FAIL  ${c.name}\n      wanted:      ${want || "nothing"}\n      finalise.py: ${a || "nothing"}\n      player:      ${b || "nothing"}`); }
}
const shown = [
  [[9661.95, "currency:EUR", "nl", "euro"], "9.662"], [[350, "currency:EUR", "nl", "euro minder"], "350"], [[4.3, "currency:EUR", "nl", "euro"], "4,30"],
  [[9661.95, "currency:EUR", "en", "euros"], "9,662"], [[1299, "currency:USD", "en", "Dollars"], "1,299"], [[80, "currency:GBP", "en-GB", "pounds"], "80"], [[80, "currency:EUR", "de", "Euro"], "80"],
  [[9661.95, "currency:EUR", "en", "on coffee"], "€9,662"], [[12, "currency:USD", "en", "euros"], "$12"], [[12, "currency:EUR", "en", "europeans"], "€12"], [[105, undefined, "nl", "euro"], "105"],
];
for (const [args, want] of shown) {
  const got = await page.evaluate((a) => window.AW.money(...a), args);
  if (got !== want) { failed++; console.log(`FAIL  ${args.join(" ")}\n      wanted: ${want}\n      got:    ${got}`); }
}
await browser.close();
console.log(failed ? `${failed} of ${cases.length + shown.length} failed.` : `All ${cases.length + shown.length} story tests passed, finalise.py and the player agree.`);
process.exit(failed ? 1 : 0);
