// Start of the player. Finds the story, checks it, and plays it.
import type { SoundName } from "./contract";
import { allParts, makeVideo } from "./player/export";
import { Player } from "./player/player";
import { Show } from "./player/show";
import type { Media } from "./player/audio";
import { screens } from "./screens/_registry";
import { checkStory, type Issue, type Story } from "./story";

const root = document.getElementById("app")!;
const online = document.documentElement.dataset.mode === "site";
const json = (id: string) => { try { return JSON.parse(document.getElementById(id)?.textContent || "null"); } catch { return null; } };
const bytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const make = (tag: string, cls: string, text = "") => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

async function fonts() {
  const list = (json("aw-fonts") ?? []) as { family: string; weights: string; data: string }[];
  await Promise.all(list.map(async (f) => {
    try { const face = new FontFace(f.family, bytes(f.data), { weight: f.weights }); await face.load(); document.fonts.add(face); } catch { /* falls back to a system font */ }
  }));
}

async function media(story: Story): Promise<Media> {
  const m = json("aw-media") ?? {}, out: Media = { sounds: {} };
  for (const [k, v] of Object.entries(m.sounds ?? {})) out.sounds![k as SoundName] = bytes(v as string);
  if (m.music) out.music = bytes(m.music);
  else if (online && story.music && /^[\w-]+$/.test(story.music)) {
    try { const r = await fetch(`music/${story.music}.mp3`); if (r.ok) out.music = await r.arrayBuffer(); } catch { /* plays without music */ }
  }
  return out;
}

function showIssues(issues: Issue[]) {
  const box = make("div", "page"), list = make("ul", "issues");
  for (const i of issues.slice(0, 30)) { const li = make("li", ""); li.append(make("b", "", i.path || "story"), make("span", "", " " + i.message)); list.append(li); }
  box.append(make("h1", "", "This story has mistakes"), make("p", "", "Give this list to your AI. It can fix it."), list);
  root.replaceChildren(box);
}

/** checked: finalise.py already checked this one, but it can only guess how long dates and numbers get in other languages. */
async function play(input: unknown, checked = false) {
  const issues = checkStory(input, screens, { slack: checked ? 1.25 : 1 }).filter((i) => i.level === "error");
  if (issues.length) { showIssues(issues); return; }
  const story = input as Story;
  document.title = story.title;
  if (story.locale) document.documentElement.lang = story.locale;
  await fonts();
  const [show, m] = [new Show(story, screens), await media(story)];
  const auto = /^#autoexport=(\/[\w-]+)$/.exec(location.hash);
  if (auto && online && location.hostname === "127.0.0.1") {
    try {
      const r = await makeVideo(show, allParts(show), m, () => {});
      await fetch(auto[1] + (r.silent ? "?silent=1" : ""), { method: "POST", body: r.blob });
    } catch (e) { await fetch(auto[1] + "?error=" + encodeURIComponent(String((e as Error).message)), { method: "POST", body: "" }); }
    return;
  }
  new Player(root, show, m);
}

async function unpack(s: string): Promise<unknown> {
  const raw = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  const stream = new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return JSON.parse(await new Response(stream).text());
}

function parse(text: string) {
  // People often paste the code fence too.
  const t = text.trim().replace(/^```\w*\s*/, "").replace(/```$/, "");
  try { void play(JSON.parse(t)); } catch { showIssues([{ level: "error", code: "bad-json", path: "", message: "This is not valid JSON." }]); }
}

function startPage() {
  const box = make("div", "page"), file = document.createElement("input"), area = document.createElement("textarea"), go = document.createElement("button"), label = make("label", "big", "Open a story file");
  file.type = "file"; file.accept = ".json,application/json"; file.className = "hidden";
  file.addEventListener("change", async () => { const f = file.files?.[0]; if (f) parse(await f.text()); });
  label.append(file);
  area.placeholder = "Or paste the story your AI made"; area.setAttribute("aria-label", "Paste your story"); area.rows = 5;
  go.className = "big"; go.type = "button"; go.textContent = "Play";
  go.addEventListener("click", () => area.value.trim() && parse(area.value));
  const how = document.createElement("a");
  how.href = "https://github.com/Nautvt/AnythingWrapped"; how.textContent = "How to make one with your AI";
  box.append(make("h1", "", "Anything Wrapped"), make("p", "", "Your story opens right here in your browser. Nothing is uploaded."), label, area, go, how, make("p", "small", "Not affiliated with Spotify."));
  root.replaceChildren(box);
}

async function start() {
  const own = json("aw-story");
  if (own) return play(own, true);
  const link = /^#s=([\w-]+)$/.exec(location.hash);
  if (link) { try { return await play(await unpack(link[1]), true); } catch { return showIssues([{ level: "error", code: "bad-link", path: "link", message: "The link is broken or was cut off. Ask for the file instead." }]); } }
  startPage();
}
// The page holds a note for apps that don't run code, such as the iPhone's Files. We run, so away with it.
root.replaceChildren();
if (online) addEventListener("hashchange", () => location.reload());
void start();
