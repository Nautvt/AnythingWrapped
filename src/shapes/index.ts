// The shapes: what data goes into a screen.
// Every screen of the same shape takes exactly the same input.
// These are frozen. Changing one means changing every screen that uses it.

export type Field =
  | { kind: "text"; max: number; about: string; optional?: true }    // copy written by the AI; numbers only as {fact}
  | { kind: "name"; max: number; about: string; optional?: true }    // a name from the data; may contain digits
  | { kind: "number"; about: string; optional?: true }               // { "fact": "id" }
  | { kind: "numbers"; min: number; max: number; about: string; optional?: true } // { "fact": "id" } with a list
  | { kind: "names"; min: number; max: number; each: number; about: string; optional?: true }
  | { kind: "choice"; options: readonly string[]; about: string; optional?: true }
  | { kind: "list"; min: number; max: number; of: Record<string, Field>; about: string; optional?: true };

export interface Num {
  /** The real value. */
  readonly value: number;
  /** The value written out for the viewer's language. */
  readonly text: string;
  /** The value while counting up. `p` runs from 0 to 1. */
  at(p: number): string;
}

const text = <const M extends number>(max: M, about: string) => ({ kind: "text", max, about }) as const;
const name = <const M extends number>(max: M, about: string) => ({ kind: "name", max, about }) as const;
const num = (about: string) => ({ kind: "number", about }) as const;
const nums = (min: number, max: number, about: string) => ({ kind: "numbers", min, max, about }) as const;
const names = (min: number, max: number, each: number, about: string) => ({ kind: "names", min, max, each, about }) as const;
const choice = <const O extends readonly string[]>(options: O, about: string) => ({ kind: "choice", options, about }) as const;
const list = <const O extends Record<string, Field>>(min: number, max: number, of: O, about: string) => ({ kind: "list", min, max, of, about }) as const;
const opt = <const F extends Field>(f: F) => ({ ...f, optional: true }) as F & { optional: true };

export const shapes = {
  cover: {
    about: "The opening. Always first.",
    fields: {
      title: text(24, "The name of the story, like YOUR 2026 WRAPPED"),
      subtitle: opt(text(64, "One warm line under the title")),
      stamp: text(6, "A very short word that flies around, like the year"),
      button: text(14, "Start button, like LET'S GO"),
    },
    sample: { title: "Your 2026 wrapped", subtitle: "Twelve months, loud and layered. Ready for the replay?", stamp: "26", button: "Let's go" },
  },
  number: {
    about: "One big number. For a total, use a scale screen: that one compares it.",
    fields: {
      intro: text(32, "Leads up to the number: THIS YEAR YOU CLOCKED"),
      value: num("The number itself"),
      unit: text(14, "What it counts: HOURS"),
      line: opt(text(90, "A fun line that puts it in perspective")),
      ticker: opt(text(36, "Short text on the moving tape")),
    },
    sample: { intro: "This year you clocked", value: 1284, unit: "hours", line: "That's more than seven full weeks, non-stop.", ticker: "On repeat" },
  },
  ranking: {
    about: "A top 3 to 5.",
    fields: {
      title: text(16, "Like YOUR TOP ARTISTS"),
      subtitle: opt(text(32, "What it is ranked by")),
      badge: text(8, "Very short label that flies around: TOP 5"),
      items: list(3, 5, {
        label: name(22, "Name"),
        value: num("The number it is ranked by, biggest first"),
        note: opt(text(20, "Extra detail")),
      }, "Best first"),
      unit: text(14, "What the numbers count: plays"),
    },
    sample: {
      title: "Your top five", subtitle: "Most played, on repeat", badge: "TOP 5", unit: "plays",
      items: [
        { label: "Night Swim", value: 412, note: "your summer song" }, { label: "Velvet Static", value: 305 },
        { label: "Lemon Hour", value: 288 }, { label: "Paper Moons", value: 241 }, { label: "Tidal Hum", value: 199 },
      ],
    },
  },
  series: {
    about: "A value over time, with one peak.",
    fields: {
      intro: text(32, "Like YOUR PEAK MONTH WAS"),
      highlight: name(12, "The peak in words: MARCH"),
      line: opt(text(90, "A fun line about the peak")),
      labels: names(4, 60, 4, "Short label per point: J F M"),
      values: nums(4, 60, "One value per label"),
      unit: text(14, "What the values count"),
    },
    sample: { intro: "Your peak month was", highlight: "March", line: "Spring really had a hold on you.", labels: ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], values: [38, 52, 100, 61, 44, 57, 49, 33, 70, 66, 58, 80], unit: "hours" },
  },
  clock: {
    about: "When it happens: hours of the day or days of the week.",
    fields: {
      intro: text(32, "Like YOUR MAGIC HOUR"),
      highlight: name(12, "The peak in words: 11 PM"),
      line: opt(text(90, "A fun line about the habit")),
      per: choice(["hour", "weekday"], "24 values for hour, 7 for weekday (Monday first)"),
      values: nums(7, 24, "24 or 7 values"),
      unit: text(14, "What the values count"),
    },
    sample: { intro: "Your magic hour", highlight: "11 PM", line: "The rest of the house was asleep.", per: "hour", values: [8, 4, 2, 1, 0, 0, 1, 3, 5, 4, 4, 5, 6, 5, 4, 5, 6, 8, 9, 11, 14, 18, 22, 26], unit: "plays" },
  },
  calendar: {
    about: "Every day of the year, with a streak or a best day.",
    fields: {
      intro: text(32, "Like YOUR LONGEST STREAK"),
      value: num("The streak or the count of days"),
      unit: text(12, "Usually DAYS"),
      line: opt(text(90, "A fun line about it")),
      days: nums(28, 366, "One value per day, first day of the period first"),
      streakStart: opt(num("Position of the first streak day, counting from zero")),
    },
    sample: { intro: "Your longest streak", value: 46, unit: "days", line: "Not a single day off.", days: Array.from({ length: 365 }, (_, i) => (i * 7919) % 5), streakStart: 120 },
  },
  share: {
    about: "How a whole splits into 2 to 6 parts.",
    fields: {
      title: text(24, "Like WHERE IT WENT"),
      line: opt(text(90, "A fun line about the split")),
      parts: list(2, 6, { label: name(16, "Name"), value: num("Its share of the whole, from 0 to 1") }, "Biggest first, together 1"),
    },
    sample: { title: "Where it went", line: "Rent wins. Pizza came close.", parts: [{ label: "Rent", value: 0.41 }, { label: "Pizza", value: 0.28 }, { label: "Travel", value: 0.19 }, { label: "Other", value: 0.12 }] },
  },
  comparison: {
    about: "Two things against each other: then and now, this and that.",
    fields: {
      title: text(24, "Like THEN VERSUS NOW"),
      leftLabel: name(18, "Left side"), leftValue: num("Left number"),
      rightLabel: name(18, "Right side"), rightValue: num("Right number"),
      unit: text(14, "What both count"),
      verdict: text(60, "Who won, in a fun way"),
    },
    sample: { title: "Then versus now", leftLabel: "2025", leftValue: 840, rightLabel: "2026", rightValue: 1284, unit: "hours", verdict: "You went up a gear." },
  },
  journey: {
    about: "A trip or a total distance, with stops.",
    fields: {
      intro: text(32, "Like YOU TRAVELLED"),
      value: num("The distance"),
      unit: text(12, "Usually KM"),
      line: opt(text(90, "A fun line about the distance")),
      stops: list(2, 8, { label: name(16, "Place"), value: opt(num("A number for this stop")) }, "In order"),
    },
    sample: { intro: "You travelled", value: 8412, unit: "km", line: "Further than Amsterdam to Seattle.", stops: [{ label: "Utrecht" }, { label: "Lisbon" }, { label: "Tokyo" }, { label: "Utrecht" }] },
  },
  moment: {
    about: "One exceptional, personal thing.",
    fields: {
      intro: text(32, "Like THE NIGHT WE WON'T FORGET"),
      title: name(28, "What it was"),
      date: opt(name(20, "When it was")),
      value: opt(num("A number that goes with it")),
      unit: opt(text(12, "What the number counts")),
      line: text(90, "Why it is special"),
    },
    sample: { intro: "One night stood out", title: "Night Swim, 31 times", date: "14 March", value: 31, unit: "plays", line: "Same song, same evening. We have questions." },
  },
  profile: {
    about: "A playful type for the person.",
    fields: {
      intro: text(32, "Like THIS MAKES YOU"),
      title: text(20, "The type: THE NIGHT OWL"),
      line: text(90, "Why"),
      traits: list(2, 4, { label: text(18, "Trait"), value: num("From 0 to 1") }, "Traits with a score from the data"),
    },
    sample: { intro: "This makes you", title: "The night owl", line: "Most of your listening starts after dinner.", traits: [{ label: "Late nights", value: 0.82 }, { label: "Loyalty", value: 0.64 }, { label: "Variety", value: 0.31 }] },
  },
  quiz: {
    about: "The viewer guesses before the answer shows.",
    fields: {
      question: text(60, "The question"),
      options: list(2, 4, { label: name(18, "An answer") }, "The choices"),
      answer: num("Position of the right option, counting from zero"),
      reveal: text(90, "What shows after the guess"),
    },
    sample: { question: "Which song did you play the most?", options: [{ label: "Lemon Hour" }, { label: "Night Swim" }, { label: "Tidal Hum" }], answer: 1, reveal: "It was never close." },
  },
  finale: {
    about: "The closing poster people share. Always last.",
    fields: {
      title: text(16, "Like MY 2026"),
      stats: list(2, 5, { label: text(18, "What it is"), value: name(16, "The value in words, like {hours}") }, "The best facts again"),
      line: opt(text(60, "A goodbye line")),
      tag: opt(name(24, "A name or handle")),
    },
    sample: { title: "My 2026", stats: [{ label: "Hours", value: "1,284" }, { label: "On repeat", value: "Night Swim" }, { label: "Peak month", value: "March" }], line: "See you in 2027.", tag: "Sam" },
  },
  scale: {
    about: "One big number, compared with something everyone knows. The screen finds what to compare it with, at any size: 8 million words is 10 Bibles, 384,000 km is a trip to the Moon.",
    fields: {
      intro: text(32, "Leads up to the number: THIS YEAR YOU TYPED"),
      value: num("The number itself"),
      unit: text(14, "What it counts, for the viewer: WORDS"),
      measure: choice(["seconds", "minutes", "hours", "days", "meters", "kilometers", "miles", "feet", "steps", "meters high", "feet high", "euros", "dollars", "pounds", "words", "characters", "pages", "messages", "things"], "What the value is measured in, so the screen can compare it. meters high is for climbing and stacking. things is for any other count"),
      lead: opt(text(28, "Starts the comparison: THAT IS AS MUCH AS. Leave it out in English and Dutch, the screen knows those")),
      own: opt(name(28, "Compare with this instead: YOUR RIDE TO WORK. Always use it in languages other than English and Dutch")),
      ownSize: opt(num("How big your own thing is, in the same measure. Goes with own")),
    },
    sample: { intro: "This year you typed", value: 8000000, unit: "words", measure: "words" },
  },
  map: {
    about: "A globe. It lights up an area (countries, continents, or a circle around a place), or draws the distance between points.",
    fields: {
      intro: text(32, "Like YOU TRAVELLED or YOUR YEAR IN"),
      show: choice(["area", "route"], "area lights up every place. route draws a line from each place to the next"),
      value: opt(num("The big number. Leave it out: on a route the screen measures the distance, on an area it counts the places")),
      unit: opt(text(14, "What the number counts: KM or COUNTRIES")),
      measure: opt(choice(["km", "miles"], "For a distance the screen measures itself. Default km")),
      line: opt(text(90, "A fun line about it")),
      places: list(1, 12, {
        label: name(18, "Name on the screen, in the viewer's language"),
        place: opt(name(40, "What the map should look for: a country, continent or city in English, like Netherlands, Europe or New York. Leave it out if the label is such a name")),
        at: opt(name(24, "Or the exact spot, latitude and longitude: 52.09,5.12")),
        radius: opt(num("Show a circle of this many km around the spot")),
        value: opt(num("A number for this place")),
      }, "In order. A route needs at least two"),
      outline: opt(nums(6, 600, "Your own line or area: latitude, longitude, latitude, longitude")),
    },
    sample: {
      intro: "You travelled", show: "route", unit: "km", line: "Three cities, one carry-on.",
      places: [{ label: "Amsterdam" }, { label: "Barcelona" }, { label: "Rome" }, { label: "Amsterdam" }],
    },
  },
} as const satisfies Record<string, { about: string; fields: Record<string, Field>; sample: unknown }>;

export type ShapeName = keyof typeof shapes;

type Val<F> =
  F extends { kind: "text" | "name" } ? string :
  F extends { kind: "number" } ? Num :
  F extends { kind: "numbers" } ? readonly Num[] :
  F extends { kind: "names" } ? readonly string[] :
  F extends { kind: "choice"; options: readonly (infer O)[] } ? O :
  F extends { kind: "list"; of: infer O } ? readonly { [P in keyof O]: O[P] extends { optional: true } ? Val<O[P]> | undefined : Val<O[P]> }[] :
  never;

export type DataOf<K extends ShapeName> = {
  readonly [P in keyof (typeof shapes)[K]["fields"]]:
    (typeof shapes)[K]["fields"][P] extends { optional: true }
      ? Val<(typeof shapes)[K]["fields"][P]> | undefined
      : Val<(typeof shapes)[K]["fields"][P]>;
};
