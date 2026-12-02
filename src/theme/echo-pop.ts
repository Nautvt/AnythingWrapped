// Echo Pop: every colour, font and motion rule of the look.
// Screens use the names in this file. They never use raw values.

const palette = {
  cobalt: "#2F2BFF",
  tangerine: "#FF5A1F",
  bubblegum: "#FF9ED8",
  cream: "#FFF3DC",
  ink: "#160B33",
} as const;

/** One shade darker than each ground, for patterns. Two palette colours never meet in a background. */
const shade = {
  cobalt: "#2622D6",
  tangerine: "#EB4B12",
  bubblegum: "#F383C6",
  cream: "#F0E2C6",
  ink: "#241450",
} as const;

export type Color = keyof typeof palette;

/** Lightest first. This order decides the echo stack. */
const echoOrder: readonly Color[] = ["bubblegum", "tangerine", "cobalt"];

/** Three echo layers, front to back, for text on this ground. The ground itself is never in its own stack. */
function echoStack(ground: Color): readonly [Color, Color, Color] {
  if (ground === "ink") return ["bubblegum", "tangerine", "cobalt"];
  const free = echoOrder.filter((c) => c !== ground);
  return [free[0], free[1], "ink"];
}

/** Text colour that is readable on a ground. */
function textOn(ground: Color): Color {
  return ground === "ink" || ground === "cobalt" ? "cream" : "ink";
}

export const theme = {
  id: "echo-pop",
  palette, shade, echoStack, textOn,
  fonts: {
    display: { family: "Unbounded", weight: 900, upper: true, tracking: -0.02, leading: 0.95 },
    label: { family: "Archivo", weight: 800, upper: true, tracking: 0.14, leading: 1.2 },
    body: { family: "Archivo", weight: 700, upper: false, tracking: 0, leading: 1.35 },
  },
  outline: 0.025,       // of the text size
  echoStep: 0.05,       // of the text size, 45 degrees down-right
  border: 8,            // panel border
  panelStep: 13,        // hard shadow step of a panel
  snap: [0.2, 1.6, 0.4, 1] as const, // entrance curve
  snapMs: 450,
  transitionMs: 620,
} as const;

export type FontRole = keyof typeof theme.fonts;
