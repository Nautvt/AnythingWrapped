import { defineScreen } from "../../contract";

// From the board "Echo-Hours": a hero number with a swaying, nine-layer echo.
export default defineScreen({
  id: "number-slinky",
  shape: "number",
  about: "One hero number counts up with a swaying echo. Tap the number and it bends.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: { intro: 2400, loop: 6000 },

  prepare(data, kit) {
    return {
      data,
      intro: kit.fit(data.intro, { font: "label", size: 44, min: 32, maxW: 900, maxLines: 2 }),
      value: kit.fitNumber(data.value.text, { font: "display", size: 250, min: 70, maxW: 780 }),
      unit: kit.fit(data.unit, { font: "display", size: 108, min: 44, maxW: 720 }),
      line: data.line ? kit.fit(data.line, { font: "body", size: 52, min: 38, maxW: 840, maxLines: 4 }) : null,
      ticker: kit.fit(data.ticker ?? data.intro, { font: "display", size: 54, min: 40, maxW: 1600 }),
    };
  },

  draw(kit, s, f) {
    kit.ground("ink");
    const cx = kit.safe.cx;

    const p1 = kit.snap(f.t, 100);
    kit.at({ x: cx, y: 520 + 75 * (1 - p1), alpha: p1 }, () => kit.text(s.intro, { x: 0, y: 0, color: "cream" }));

    const count = kit.easeOut(kit.progress(f.t, 200, 1200));
    const kick = kit.bounce(f.since("number"));
    kit.slinky(f, s.data.value.at(count), s.value, { x: cx, y: 800, ground: "ink", kick });

    const p2 = kit.snap(f.t, 1300), w = s.unit.w + 96, h = s.unit.size * 1.5;
    if (f.t >= 1300) kit.at({ x: cx, y: 1085, rotate: -5 - 9 * (1 - p2), scale: 3 - 2 * p2, alpha: p2 * 2 }, () => {
      kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "bubblegum", shadows: ["tangerine", "cobalt"] });
      kit.text(s.unit, { x: 0, y: 0, color: "ink" });
    });

    if (s.line) {
      const p3 = kit.snap(f.t, 1700);
      kit.at({ x: cx, y: 1250 + s.line.h / 2 + 75 * (1 - p3), alpha: p3 }, () => kit.text(s.line!, { x: 0, y: 0, color: "cream" }));
    }
    kit.ticker(f, s.ticker, { y: 1745, rotate: -6, fill: "tangerine", passes: 2 });
  },

  hits(kit) {
    return [{ id: "number", x: 120, y: 620, w: 840, h: 360, label: "Bend the number" }];
  },
  sounds: [{ at: 200, play: "spin", ms: 1200 }, { at: 1300, play: "slam" }, { onTap: "number", play: "pop" }],
  describe: (d) => `${d.intro}: ${d.value.text} ${d.unit}. ${d.line ?? ""}`.trim(),
});
