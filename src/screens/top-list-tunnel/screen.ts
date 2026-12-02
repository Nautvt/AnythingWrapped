import { defineScreen } from "../../contract";

// From the board "Echo-Top5": rings of a label zoom out behind a stack of cards.
export default defineScreen({
  id: "top-list-tunnel",
  shape: "ranking",
  about: "A top 3 to 5 as cards that snap in over a tunnel of spinning labels. Tap a card and it jumps.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: { intro: 2200, loop: 7000 },

  prepare(data, kit) {
    return {
      title: kit.fit(data.title, { font: "display", size: 136, min: 70, maxW: 900, maxLines: 2, maxH: 270 }),
      subtitle: data.subtitle ? kit.fit(data.subtitle, { font: "label", size: 36, min: 28, maxW: 900, maxLines: 1 }) : null,
      badge: kit.fit(data.badge, { font: "display", size: 40, min: 26, maxW: 260 }),
      rows: data.items.map((item, i) => {
        const first = i === 0;
        return {
          rank: kit.fit(String(i + 1), { font: "display", size: first ? 122 : 74, maxW: 130 }),
          label: kit.fit(item.label, { font: "body", size: first ? 60 : 48, min: 34, maxW: 710, maxLines: 1 }),
          detail: kit.fit(`${item.value.text} ${data.unit}${item.note ? " · " + item.note : ""}`, { font: "body", size: 37, min: 28, maxW: 710, maxLines: 1 }),
          h: first ? 210 : 172,
        };
      }),
    };
  },

  draw(kit, s, f) {
    kit.ground("ink");
    kit.tunnel(f, s.badge, { x: kit.safe.cx, y: 455 });

    const subH = s.subtitle ? 70 : 0, headY = 455 - subH / 2, pt = kit.snap(f.t, 100);
    kit.at({ x: kit.safe.cx, y: headY, scale: 0.5 + 0.5 * pt, alpha: pt * 3 }, () => kit.text(s.title, { x: 0, y: 0, color: "cream", echo: "ink" }));
    if (s.subtitle) {
      const ps = kit.snap(f.t, 350);
      kit.at({ x: kit.safe.cx, y: headY + s.title.h / 2 + 64, alpha: ps }, () => kit.text(s.subtitle!, { x: 0, y: 0, color: "cream" }));
    }

    rows(s).forEach((r, i) => {
      const p = kit.snap(f.t, 600 + i * 220), first = i === 0;
      if (p <= 0) return;
      const jump = kit.bounce(f.since("row" + i), 900, 3);
      const wobble = first ? 1.6 * Math.sin(f.turn(4)) : 0;
      kit.at({ x: kit.safe.cx - 1200 * (1 - p), y: r.y + r.h / 2, rotate: -6 * (1 - p) + wobble + jump * 3, scale: 1 + jump * 0.06 }, () => {
        kit.panel({ x: -460, y: -r.h / 2, w: 920, h: r.h, fill: "cream", shadows: first ? ["bubblegum", "tangerine", "cobalt"] : ["bubblegum"] });
        kit.text(r.rank, { x: -375, y: 0, color: first ? "cobalt" : "ink" });
        kit.text(r.label, { x: -285, y: -r.h * 0.17, align: "left", color: "ink" });
        kit.text(r.detail, { x: -285, y: r.h * 0.2, align: "left", color: "ink" });
      });
      kit.confetti(kit.progress(f.since("row" + i), 0, 1400), { x: kit.safe.cx, y: r.y + r.h / 2, seed: i + 1 });
    });
  },

  hits(kit, s) {
    return rows(s).map((r, i) => ({ id: "row" + i, x: 80, y: r.y, w: 920, h: r.h, label: r.label.lines.join(" ") }));
  },
  sounds: (s) => [
    { at: 600, play: "whoosh" },
    ...s.rows.map((_, i) => ({ at: 600 + i * 220, play: "tick" as const })),
    ...s.rows.map((_, i) => ({ onTap: "row" + i, play: i === 0 ? ("ding" as const) : ("pop" as const) })),
  ],
  describe: (d) => `${d.title}. ${d.items.map((x, i) => `${i + 1}: ${x.label}, ${x.value.text} ${d.unit}`).join(". ")}.`,
});

/** Where each card sits. Fewer cards get more room. */
function rows<R extends { h: number }>(s: { readonly rows: readonly R[] }): (R & { y: number })[] {
  const gap = s.rows.length > 4 ? 34 : 54, total = s.rows.reduce((a, r) => a + r.h + gap, 20 - gap);
  let y = 730 + Math.max(0, (960 - total) / 2);
  return s.rows.map((r, i) => {
    const out = { ...r, y };
    y += r.h + gap + (i === 0 ? 20 : 0);
    return out;
  });
}
