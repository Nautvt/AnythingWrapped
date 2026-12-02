import { defineScreen } from "../../contract";

// From the board "Echo-Intro": two ribbons of a short word drift past the title.
export default defineScreen({
  id: "cover-ribbon",
  shape: "cover",
  about: "Loud opening. Two ribbons of a short word, like the year, drift behind the title.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: { intro: 1600, loop: 8000 },
  waits: true,

  prepare(data, kit) {
    return {
      stamp: kit.fit(data.stamp, { font: "display", size: 160, min: 70, maxW: 640 }),
      title: kit.fit(data.title, { font: "display", size: 124, min: 70, maxW: 900, maxLines: 3 }),
      subtitle: data.subtitle ? kit.fit(data.subtitle, { font: "body", size: 46, min: 38, maxW: 800, maxLines: 3 }) : null,
      button: kit.fit(data.button, { font: "display", size: 48, min: 32, maxW: 620 }),
    };
  },

  draw(kit, s, f) {
    kit.ground("ink");
    const W = kit.W;
    kit.ribbon(f, s.stamp, {
      copies: 20, step: 3, twist: 2, spin: 1, faces: ["cream", "bubblegum", "tangerine"],
      path: (u) => ({
        x: -450 + u * (W + 900),
        y: 400 - (u - 0.5) * 350 + (150 + 50 * Math.sin(f.turn(1))) * Math.sin(Math.PI * 2 * 1.2 * u + f.turn(1)) + 80 * Math.sin(Math.PI * 2 * 0.45 * u - f.turn(1) + 2),
      }),
    });
    kit.ribbon(f, s.stamp, {
      copies: 20, step: 2, twist: 1, spin: -1, faces: ["bubblegum", "tangerine", "cobalt"],
      path: (u) => ({
        x: W + 450 - u * (W + 900),
        y: 1600 + (u - 0.5) * 240 + (135 + 50 * Math.sin(f.turn(1) + 3)) * Math.sin(Math.PI * 2 * u - f.turn(1) + 1) + 64 * Math.sin(Math.PI * 2 * 0.6 * u + f.turn(1)),
      }),
    });

    const gap = 56, btnH = 140, subH = s.subtitle ? s.subtitle.h + gap : 0;
    const total = s.title.h + subH + gap + btnH;
    let y = 960 - total / 2;
    const p1 = kit.snap(f.t, 150);
    kit.at({ x: kit.safe.cx, y: y + s.title.h / 2, scale: 0.6 + 0.4 * p1, alpha: p1 * 3 }, () =>
      kit.text(s.title, { x: 0, y: 0, color: "cream", echo: "ink" }));
    y += s.title.h + gap;
    if (s.subtitle) {
      const p2 = kit.snap(f.t, 500);
      kit.at({ x: kit.safe.cx, y: y + s.subtitle.h / 2 + 60 * (1 - p2), alpha: p2 }, () =>
        kit.text(s.subtitle!, { x: 0, y: 0, color: "cream" }));
      y += s.subtitle.h + gap;
    }
    const p3 = kit.snap(f.t, 850), w = s.button.w + 140, pulse = 1 + 0.02 * Math.sin(f.turn(4));
    kit.at({ x: kit.safe.cx, y: y + btnH / 2, scale: p3 * pulse }, () => {
      kit.panel({ x: -w / 2, y: -btnH / 2, w, h: btnH, fill: "cream", shadows: ["bubblegum", "tangerine"] });
      kit.text(s.button, { x: 0, y: 0, color: "ink" });
    });
  },

  hits(kit) {
    return [{ id: "next", x: 0, y: 0, w: kit.W, h: kit.H, label: "Start" }];
  },
  sounds: [{ at: 150, play: "whoosh" }, { at: 850, play: "pop" }],
  describe: (d) => [d.title, d.subtitle].filter(Boolean).join(". "),
});
