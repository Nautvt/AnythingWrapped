// The player: progress bars, taps, sound and saving. None of this ends up in exports.
import { STAGE, type Tap } from "../contract";
import { LiveAudio, type Media } from "./audio";
import { allParts, makePicture, makeVideo, onePart, save, type Part } from "./export";
import { Show } from "./show";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const button = (cls: string, label: string, text: string, fn: () => void) => {
  const b = el("button", cls, text);
  b.type = "button"; b.setAttribute("aria-label", label);
  b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
  return b;
};

export class Player {
  private i = 0;
  private t = 0;
  private taps: Tap[] = [];
  private sweepAt = -1;
  private next_ = -1;
  private held = false;
  private paused = false;
  private last = 0;
  private finished = false;
  private audio: LiveAudio;
  private canvas = el("canvas");
  private ctx: CanvasRenderingContext2D;
  private ui = el("div", "ui");
  private bars: HTMLElement[] = [];
  private count = el("span");
  private live = el("div", "hidden");
  private keys = el("div", "hidden");
  private still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private root: HTMLElement, private show: Show, private media: Media) {
    this.audio = new LiveAudio(media);
    this.ctx = this.canvas.getContext("2d", { alpha: false })!;
    this.canvas.setAttribute("role", "img");
    const box = el("div", "stage"), bars = el("div", "bars"), row = el("div", "row");
    for (let k = 0; k < show.entries.length; k++) { const b = el("div", "bar"), f = el("div"); b.append(f); bars.append(b); this.bars.push(f); }
    const snd = button("icon", "Sound on or off", "♪", () => { this.audio.mute(!this.audio.muted); snd.classList.toggle("off", this.audio.muted); });
    const pause = button("icon", "Pause or play", "II", () => { this.setPaused(!this.paused); pause.textContent = this.paused ? "▶" : "II"; });
    const sv = button("icon save", "Save picture or video", "SAVE", () => this.openSave());
    const right = el("span", "right");
    right.append(this.count, snd, pause, sv);
    row.append(el("span", "name", show.story.title), right);
    this.ui.append(bars, row);
    this.live.setAttribute("aria-live", "polite");
    const nav = el("div", "hidden");
    nav.append(button("", "Previous screen", "Previous", () => this.go(-1)), button("", "Next screen", "Next", () => this.go(1)));
    box.append(this.canvas, this.ui, this.live, nav, this.keys);
    root.replaceChildren(box);

    let downAt = 0, hold = 0;
    this.canvas.addEventListener("pointerdown", (e) => {
      downAt = performance.now();
      this.canvas.setPointerCapture(e.pointerId);
      hold = window.setTimeout(() => { this.held = true; this.audio.pause(true); }, 280);
    });
    const up = (e: PointerEvent, tap: boolean) => {
      clearTimeout(hold);
      if (this.held) { this.held = false; if (!this.paused) this.audio.pause(false); return; }
      if (!tap || performance.now() - downAt > 600) return;
      const r = this.canvas.getBoundingClientRect();
      this.tap(((e.clientX - r.left) / r.width) * STAGE.W, ((e.clientY - r.top) / r.height) * STAGE.H);
    };
    this.canvas.addEventListener("pointerup", (e) => up(e, true));
    this.canvas.addEventListener("pointercancel", (e) => up(e, false));
    addEventListener("keydown", (e) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight") this.go(1);
      else if (e.key === "ArrowLeft") this.go(-1);
      else if (e.key === " " && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); pause.click(); }
    });
    document.addEventListener("visibilitychange", () => this.audio.pause(document.hidden || this.paused));
    addEventListener("resize", () => this.size());
    this.size();
    this.enter(0);
    requestAnimationFrame((n) => this.loop(n));
  }

  private size() {
    const r = this.canvas.getBoundingClientRect();
    const w = Math.round(Math.min(STAGE.W, Math.max(360, r.width * Math.min(2.5, devicePixelRatio || 1))));
    if (this.canvas.width !== w) { this.canvas.width = w; this.canvas.height = Math.round((w * STAGE.H) / STAGE.W); }
  }
  private setPaused(on: boolean) { this.paused = on; this.audio.pause(on); }

  private enter(i: number) {
    this.i = i; this.t = 0; this.taps = []; this.finished = false;
    const words = this.show.describe(i);
    this.canvas.setAttribute("aria-label", words);
    this.live.textContent = words;
    this.count.textContent = `${String(i + 1).padStart(2, "0")} / ${String(this.show.entries.length).padStart(2, "0")}`;
    this.ui.classList.toggle("dark", this.show.light(i));
    const intro = this.show.entries[i].def.timing.intro;
    this.keys.replaceChildren(...this.show.hits(this.ctx, i, intro, []).map((h) => button("", h.label, h.label, () => this.hit(h.id))));
  }

  private go(d: number) {
    if (this.next_ >= 0) return;
    void this.audio.start();
    const n = this.i + d;
    if (n < 0) { this.enter(0); return; }
    if (n >= this.show.entries.length) { this.start(0); return; }
    this.start(n);
  }
  private start(n: number) {
    if (this.still) { this.enter(n); return; }
    this.next_ = n; this.sweepAt = 0;
  }
  private hit(id: string) {
    void this.audio.start();
    if (id === "next") { this.go(1); return; }
    this.taps.push({ id, t: this.t });
    for (const c of this.show.entries[this.i].cues) if (c.onTap === id) this.audio.play(c.play, c.gain, c.ms);
  }
  private tap(x: number, y: number) {
    void this.audio.start();
    // The edges always turn the page, also when a screen has its own tap areas.
    const edge = x < STAGE.W * 0.12 ? -1 : x > STAGE.W * 0.88 ? 1 : 0;
    if (!edge) {
      const h = this.show.hits(this.ctx, this.i, this.t, this.taps).find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
      if (h) { this.hit(h.id); return; }
    }
    this.go(edge || (x < STAGE.W * 0.3 ? -1 : 1));
  }

  private loop(now: number) {
    requestAnimationFrame((n) => this.loop(n));
    const dt = Math.min(64, now - (this.last || now));
    this.last = now;
    const e = this.show.entries[this.i], frozen = this.held || this.paused || document.hidden || !!document.querySelector("dialog[open]");
    if (!frozen) {
      const before = this.t;
      this.t = this.still ? e.def.timing.intro : this.t + dt;
      for (const c of e.cues) if (c.at !== undefined && before <= c.at && this.t > c.at) this.audio.play(c.play, c.gain, c.ms);
      if (this.next_ >= 0) {
        this.sweepAt += dt;
        if (this.sweepAt >= Show.half && this.i !== this.next_) this.enter(this.next_);
        else if (this.sweepAt >= Show.half && this.t > this.sweepAt) this.enter(this.next_);
        if (this.sweepAt >= Show.half * 2) { this.next_ = -1; this.sweepAt = -1; }
      } else if (!this.still && !e.def.waits && this.t >= this.show.stay(this.i) && !this.finished) {
        const lastTap = this.taps.length ? this.taps[this.taps.length - 1].t : -Infinity;
        if (this.t - lastTap > 2500) { if (this.i < this.show.entries.length - 1) this.start(this.i + 1); else this.finished = true; }
      }
    }
    this.bars.forEach((b, k) => {
      const p = k < this.i ? 1 : k > this.i ? 0 : this.still || e.def.waits ? 1 : Math.min(1, this.t / this.show.stay(k));
      b.style.transform = `scaleX(${p})`;
    });
    this.show.draw(this.ctx, this.i, this.t, this.taps, this.sweepAt >= 0 ? this.sweepAt / (Show.half * 2) : undefined);
  }

  // ---------- saving ----------
  private openSave() {
    const at = { i: this.i, t: this.t, taps: [...this.taps] };
    const d = el("dialog", "save-box"), title = el("h2", "", "Save"), info = el("p"), list = el("div", "choices"), stop = new AbortController();
    const slug = this.show.story.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "wrapped";
    const done = (blob: Blob, name: string, note: string) => {
      info.textContent = note;
      list.replaceChildren(button("big", "Save the file", "Save it", () => void save(blob, name)), button("plain", "Back", "Back", choices));
    };
    const fail = (e: unknown) => {
      if ((e as Error).name === "AbortError") return;
      info.textContent = e instanceof Error ? e.message : "Something went wrong.";
      list.replaceChildren(button("plain", "Back", "Back", choices));
    };
    const video = (parts: Part[], name: string) => {
      const bar = el("div", "meter"), fill = el("div");
      bar.append(fill);
      info.textContent = "Making your video. Keep this page open.";
      list.replaceChildren(bar);
      makeVideo(this.show, parts, this.media, (p) => { fill.style.transform = `scaleX(${p})`; }, stop.signal)
        .then((r) => done(r.blob, name, r.silent ? "Your video is ready. This browser can't add sound, Chrome and Safari can." : "Your video is ready."), fail);
    };
    const choices = () => {
      info.textContent = "1080 × 1920, ready for stories and chats.";
      list.replaceChildren(
        button("big", "Save this moment as a picture", "Picture of this moment", () => void makePicture(this.show, at.i, at.t, at.taps).then((b) => done(b, `${slug}-${at.i + 1}.png`, "Your picture is ready."), fail)),
        button("big", "Save this screen as a video", "Video of this screen", () => video(onePart(this.show, at.i, at.taps), `${slug}-${at.i + 1}.mp4`)),
        button("big", "Save the whole story as a video", "Video of the whole story", () => video(allParts(this.show), `${slug}.mp4`)),
      );
    };
    choices();
    d.append(title, info, list, button("close", "Close", "✕", () => d.close()));
    d.addEventListener("close", () => { stop.abort(); d.remove(); });
    this.root.append(d);
    d.showModal();
  }
}
