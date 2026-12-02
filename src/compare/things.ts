// Everything the screens can compare with, sorted into brackets by size.
// The number decides the bracket: a walk is compared with a bridge, a year of driving with the way to the Moon.
//
// Add a thing: put one line in the bracket where its size belongs, and its name in words/en.ts and words/nl.ts.
// Every size must be checked. Put the source in SOURCES.md.

/** How the sentence starts. The words are in words/*.ts. */
export type Lead = "high" | "deep" | "long" | "far" | "time" | "much" | "many" | "fill" | "buy";
export type Metric = "time" | "distance" | "money" | "text" | "count";
export interface Prices { EUR?: number; USD?: number; GBP?: number }

export interface Thing {
  readonly id: string;
  /** In the base unit of the metric: seconds, meters, money, words, or just a count. */
  readonly size: number | Prices;
  readonly icon: string;
  /** 3: a child knows it. 2: most people. 1: some people. */
  readonly fame: 1 | 2 | 3;
  readonly lead: Lead;
  /** The size is rounded, or it changes over time. The screen then says "about". */
  readonly about?: boolean;
  /** Only for viewers from this country: "nl", "us" or "gb". */
  readonly only?: string;
  /** Viewers from this country get it more often. */
  readonly best?: string;
}
export interface Bracket {
  /** Numbers from here up to the next bracket belong in this one. */
  readonly from: number;
  readonly name: string;
  readonly things: readonly Thing[];
}

const t = (id: string, size: number | Prices, icon: string, fame: 1 | 2 | 3, lead: Lead, more: Partial<Thing> = {}): Thing => ({ id, size, icon, fame, lead, ...more });
const about = { about: true }, nl = { only: "nl" };

export const brackets: Readonly<Record<Metric, readonly Bracket[]>> = {
  // ---------- meters ----------
  distance: [
    { from: 0, name: "in your hand", things: [t("lego-figure", 0.04, "figure", 2, "high", about), t("credit-card", 0.0856, "card", 2, "long"), t("a4", 0.297, "paper", 2, "long")] },
    { from: 1, name: "in a room", things: [t("giraffe", 5.5, "giraffe", 3, "high", about), t("bus", 11.23, "bus", 2, "long", about), t("trex", 12.3, "dino", 3, "long", about), t("bowling", 18.288, "pins", 2, "long")] },
    { from: 20, name: "in a street", things: [t("whale", 30, "whale", 3, "long", about), t("pool", 50, "pool", 3, "long"), t("jumbo", 76.3, "plane", 2, "long"), t("liberty", 93, "statue", 3, "high"), t("pitch", 105, "pitch", 3, "long"), t("domtoren", 112.3, "church", 2, "high", nl), t("pyramid", 138.5, "pyramid", 3, "high", about)] },
    { from: 200, name: "on the skyline", things: [t("titanic-ship", 269, "ship", 3, "long"), t("eiffel", 330, "eiffel", 3, "high"), t("empire", 443.2, "skyscraper", 2, "high"), t("burj", 828, "skyscraper", 2, "high")] },
    { from: 1500, name: "a walk", things: [t("champs", 1910, "arch", 2, "long"), t("golden-gate", 2737, "bridge", 3, "long"), t("monaco", 3337, "racecar", 2, "far"), t("montblanc", 4807, "mountain", 2, "high"), t("everest", 8849, "mountain", 3, "high")] },
    { from: 10e3, name: "a run", things: [t("mariana", 10935, "submarine", 2, "deep", about), t("manhattan", 21600, "taxi", 2, "long", about), t("afsluitdijk", 32000, "windmill", 2, "long", nl), t("marathon", 42195, "shoe", 3, "far"), t("channel", 50450, "train", 2, "long")] },
    { from: 75e3, name: "a road trip", things: [t("panama", 82e3, "ship", 2, "long", about), t("space", 100e3, "rocket", 3, "far"), t("elfsteden", 200e3, "skate", 3, "far", { ...nl, about: true }), t("london-paris", 343600, "train", 3, "far"), t("amsterdam-paris", 429900, "train", 3, "far", { best: "nl" }), t("iss", 415e3, "satellite", 2, "far", about)] },
    { from: 750e3, name: "across a country", things: [t("paris-rome", 1105300, "car", 3, "far"), t("tour", 3333e3, "bike", 3, "far", about), t("route66", 3940e3, "sign", 2, "long", about), t("ny-la", 3935800, "plane", 3, "far")] },
    { from: 5e6, name: "across a continent", things: [t("amsterdam-ny", 5863200, "plane", 3, "far", { best: "nl" }), t("nile", 6650e3, "boat", 2, "long", about), t("transsib", 9289e3, "train", 2, "long"), t("london-tokyo", 9558600, "plane", 3, "far"), t("earth-through", 12742e3, "globe", 2, "far"), t("london-sydney", 16994e3, "plane", 3, "far")] },
    { from: 2e7, name: "around the world", things: [t("great-wall", 21196180, "wall", 3, "long"), t("equator", 40075e3, "globe", 3, "far"), t("vendee", 44996e3, "boat", 1, "far", about)] },
    { from: 1.5e8, name: "to the Moon", things: [t("moon", 3.844e8, "moon", 3, "far"), t("webb", 1.5e9, "telescope", 1, "far", about), t("sun-around", 4.371e9, "sun", 1, "far")] },
    { from: 1e10, name: "to the planets", things: [t("venus", 3.82e10, "planet", 2, "far", about), t("mars", 5.46e10, "rover", 3, "far", about), t("sun", 1.496e11, "sun", 3, "far"), t("jupiter", 5.885e11, "planet", 2, "far", about), t("neptune", 4.319e12, "planet", 2, "far", about)] },
    { from: 1e13, name: "to the stars", things: [t("voyager", 2.59e13, "satellite", 1, "far", about), t("lightyear", 9.4607e15, "star", 2, "far"), t("proxima", 4.0175e16, "star", 2, "far")] },
  ],

  // ---------- seconds ----------
  time: [
    { from: 0, name: "seconds", things: [t("heartbeat", 60 / 70, "heart", 3, "time", about), t("pitstop", 1.8, "racecar", 2, "time"), t("bolt", 9.58, "shoe", 3, "time")] },
    { from: 60, name: "minutes", things: [t("bohemian", 355, "vinyl", 3, "time"), t("sunlight", 499, "sun", 2, "time", about), t("friends-episode", 1320, "tv", 3, "time", about)] },
    { from: 3600, name: "hours", things: [t("football", 5400, "ball", 3, "time"), t("iss-orbit", 5574, "satellite", 2, "time", about), t("marathon-wr", 7170, "shoe", 2, "time"), t("titanic-film", 11640, "ship", 3, "time"), t("ams-ny-flight", 29700, "plane", 3, "time", about)] },
    { from: 36e3, name: "a day", things: [t("lotr", 40980, "ring", 3, "time", about), t("hp-films", 70740, "wand", 3, "time"), t("lemans", 86400, "racecar", 1, "time"), t("workweek", 144e3, "briefcase", 3, "time")] },
    { from: 172800, name: "days", things: [t("got", 252840, "sword", 3, "time", about), t("office", 265320, "briefcase", 2, "time", about), t("tour-win", 273632, "bike", 2, "time"), t("friends-all", 311520, "tv", 3, "time", about), t("week", 604800, "calendar", 2, "time"), t("apollo11", 703115, "rocket", 3, "time")] },
    { from: 1.5e6, name: "months", things: [t("summer-nl", 3628800, "sun", 3, "time", nl), t("columbus", 6048e3, "boat", 2, "time"), t("fogg", 6912e3, "balloon", 2, "time"), t("perseverance", 17539200, "rover", 2, "time")] },
    { from: 2.5e7, name: "years", things: [t("year", 31536e3, "calendar", 2, "time"), t("empire-build", 35424e3, "skyscraper", 2, "time"), t("elephant", 57855600, "elephant", 3, "time", about), t("eiffel-build", 68688e3, "eiffel", 3, "time"), t("magellan", 93484800, "ship", 1, "time"), t("worldcup", 126230400, "trophy", 3, "time"), t("sistine", 126230400, "painting", 2, "time", about), t("pluto", 299203200, "rocket", 2, "time")] },
    { from: 6e8, name: "a lifetime", things: [t("elizabeth", 2227564800, "crown", 3, "time"), t("lifetime", 2313172080, "heart", 2, "time", about), t("halley", 2398377600, "comet", 2, "time", about)] },
    { from: 3e9, name: "centuries", things: [t("hundred-war", 3.673e9, "sword", 1, "time", about), t("notredame", 5743483200, "church", 2, "time", about), t("rome-empire", 15841915200, "column", 3, "time")] },
    { from: 1e11, name: "ages", things: [t("pyramid-age", 1.447e11, "pyramid", 3, "time", about), t("iceage", 3.692e11, "ice", 3, "time", about), t("dinos", 2.0828e15, "dino", 3, "time", about)] },
  ],

  // ---------- words ----------
  text: [
    { from: 0, name: "a line", things: [t("smallstep", 11, "moon", 2, "much", about), t("birthday", 16, "cake", 3, "much"), t("tweet", 280 / 5.7, "bubble", 3, "much", about)] },
    { from: 100, name: "a page", things: [t("caterpillar", 224, "caterpillar", 3, "much", about), t("gettysburg", 272, "scroll", 1, "much"), t("wildthings", 338, "crown", 1, "much", about)] },
    { from: 1e3, name: "some pages", things: [t("cathat", 1629, "hat", 2, "much", about), t("dream", 1667, "mic", 2, "much", about), t("constitution", 4543, "scroll", 1, "much", { best: "us" })] },
    { from: 8e3, name: "a booklet", things: [t("day-talk", 12792, "bubble", 3, "much", about), t("littleprince", 16535, "planet", 3, "much", about), t("animalfarm", 29966, "book", 2, "much"), t("hamlet", 30e3, "skull", 2, "much", about)] },
    { from: 40e3, name: "a book", things: [t("gatsby", 47094, "book", 2, "much"), t("hp1", 76944, "wand", 3, "much"), t("orwell", 88942, "eye", 2, "much", about), t("hobbit", 95356, "ring", 2, "much"), t("hungergames", 99750, "book", 3, "much"), t("pride", 122189, "book", 2, "much")] },
    { from: 150e3, name: "a thick book", things: [t("moby", 209117, "whale", 2, "much", about), t("hp5", 257045, "wand", 2, "much"), t("lotr-books", 481103, "ring", 3, "much", about), t("warpeace", 587287, "sword", 2, "much", about), t("bible", 783137, "bible", 3, "much", about), t("shakespeare", 884647, "skull", 3, "much")] },
    { from: 1e6, name: "a whole series", things: [t("hp-all", 1084170, "wand", 3, "much"), t("proust", 1267069, "book", 1, "much", about), t("asoiaf", 177e4, "sword", 2, "much", about)] },
    { from: 5e6, name: "a library", things: [t("britannica", 44e6, "books", 2, "much", about), t("oed", 59e6, "books", 2, "much", about), t("wikipedia", 5.31e9, "globe", 3, "much", about)] },
  ],

  // ---------- money, prices of late 2026 ----------
  money: [
    { from: 0, name: "a snack", things: [t("cappuccino", { EUR: 3.4, USD: 4.36, GBP: 3.97 }, "cup", 3, "buy", about), t("bigmac", { EUR: 6.19, USD: 6.22, GBP: 5.49 }, "burger", 3, "buy", about), t("cinema", { EUR: 10.8, USD: 13.46, GBP: 8.01 }, "popcorn", 3, "buy", about)] },
    { from: 12, name: "a treat", things: [t("netflix", { EUR: 15.99, USD: 19.99, GBP: 13.99 }, "tv", 3, "buy"), t("lp", { EUR: 28, USD: 30, GBP: 27 }, "vinyl", 2, "buy", about), t("billy", { EUR: 49.99, USD: 79, GBP: 55 }, "shelf", 2, "buy"), t("sneakers", { EUR: 119.99, USD: 115, GBP: 109.99 }, "shoe", 3, "buy", about)] },
    { from: 150, name: "a gadget", things: [t("airpods", { EUR: 249, USD: 249, GBP: 219 }, "earbuds", 2, "buy"), t("switch2", { EUR: 499.99, USD: 499.99, GBP: 419.99 }, "gamepad", 2, "buy"), t("ps5", { EUR: 649.99, USD: 649.99, GBP: 569.99 }, "gamepad", 3, "buy")] },
    { from: 800, name: "a big buy", things: [t("iphone", { EUR: 1119, USD: 899, GBP: 899 }, "phone", 3, "buy"), t("macbook", { EUR: 1429, USD: 1299, GBP: 1299 }, "laptop", 2, "buy", about), t("rolex", { EUR: 11100, USD: 11350, GBP: 9500 }, "watch", 3, "buy", about), t("tesla", { EUR: 36990, USD: 36990, GBP: 37990 }, "car", 3, "buy", about)] },
    { from: 100e3, name: "a house", things: [t("ferrari", { EUR: 291150, USD: 342e3, GBP: 259575 }, "racecar", 3, "buy", about), t("house-nl", { EUR: 504658 }, "house", 3, "buy", { ...nl, about: true }), t("house-us", { USD: 416700 }, "house", 3, "buy", { only: "us", about: true }), t("house-uk", { GBP: 273e3 }, "house", 3, "buy", { only: "gb", about: true }), t("bugatti", { EUR: 3.8e6 }, "racecar", 2, "buy"), t("superbowl", { USD: 8e6 }, "tv", 2, "buy", about)] },
    { from: 2e7, name: "a jet", things: [t("falcon9", { USD: 74e6 }, "rocket", 2, "buy", about), t("jet", { USD: 79e6 }, "plane", 3, "buy", about), t("neymar", { EUR: 222e6 }, "ball", 2, "much"), t("salvator", { USD: 450.3e6 }, "painting", 2, "buy")] },
    { from: 1e9, name: "a blockbuster", things: [t("burj-cost", { USD: 1.5e9 }, "skyscraper", 2, "much", about), t("eras", { USD: 2077618725 }, "mic", 3, "much"), t("perseverance-cost", { USD: 2.725e9 }, "rover", 2, "buy", about), t("avatar", { USD: 2923706026 }, "popcorn", 2, "much"), t("webb-cost", { USD: 97e8 }, "telescope", 1, "buy", about)] },
    { from: 2e10, name: "a mission", things: [t("twitter", { USD: 44e9 }, "bubble", 3, "buy"), t("iss-cost", { USD: 150e9 }, "satellite", 2, "buy", about), t("apollo-cost", { USD: 309e9 }, "moon", 2, "much", about)] },
    { from: 1e12, name: "an economy", things: [t("gdp-nl", { EUR: 1170.579e9 }, "windmill", 2, "much", { best: "nl", about: true }), t("apple", { USD: 5.1e12 }, "phone", 3, "buy", about), t("gdp-us", { USD: 30.86e12 }, "statue", 2, "much", about), t("gdp-world", { USD: 128e12 }, "globe", 3, "much", about)] },
  ],

  // ---------- how many ----------
  count: [
    { from: 0, name: "a handful", things: [t("team", 11, "ball", 3, "fill"), t("teeth", 32, "tooth", 2, "many"), t("cards", 52, "cards", 3, "fill"), t("chess", 64, "chess", 2, "fill"), t("piano", 88, "piano", 2, "many")] },
    { from: 100, name: "hundreds", things: [t("tweedekamer", 150, "column", 2, "fill", nl), t("bones", 206, "bone", 3, "many"), t("yeardays", 365, "calendar", 1, "many"), t("domstairs", 465, "stairs", 2, "many", nl), t("a380", 525, "plane", 2, "fill", about), t("buckingham", 775, "crown", 2, "fill")] },
    { from: 1e3, name: "a thousand", things: [t("pokemon", 1025, "creature", 3, "many"), t("eiffelsteps", 1665, "eiffel", 3, "many"), t("versailles", 2300, "crown", 2, "fill", about), t("empirewindows", 6514, "skyscraper", 2, "many"), t("falcon-lego", 7541, "brick", 2, "many"), t("stars-eye", 9096, "star", 2, "many", about)] },
    { from: 1e4, name: "ten thousands", things: [t("taxis", 13587, "taxi", 2, "many"), t("blinks", 15e3, "eye", 2, "many", about), t("msg", 19812, "mic", 2, "fill", about), t("breaths", 23e3, "cloud", 2, "many", about), t("monaco-people", 38857, "people", 2, "many", about), t("hive", 5e4, "bee", 2, "fill", about), t("arena", 55865, "stadium", 3, "fill", { ...nl, about: true }), t("daysec", 86400, "clock", 1, "many"), t("wembley", 9e4, "stadium", 3, "fill"), t("heartbeats", 100800, "heart", 3, "many", about), t("hairs", 1e5, "comb", 2, "many", about)] },
    { from: 150e3, name: "hundred thousands", things: [t("iceland", 394324, "people", 3, "many", about), t("yearmin", 525600, "clock", 2, "many"), t("amsterdam-people", 941927, "people", 3, "many", { best: "nl", about: true })] },
    { from: 15e5, name: "millions", things: [t("paris-people", 2103778, "people", 3, "many", about), t("screen4k", 8294400, "tv", 1, "fill"), t("london-people", 9089736, "people", 3, "many", about), t("nl-people", 18130208, "people", 3, "many", { best: "nl", about: true }), t("yearsec", 31536e3, "clock", 2, "many")] },
    { from: 1e8, name: "hundred millions", things: [t("us-people", 341784857, "people", 3, "many", about), t("eu-people", 452e6, "people", 2, "many", about), t("world-people", 8.3e9, "globe", 3, "many", about)] },
    { from: 2e10, name: "billions", things: [t("neurons", 8.6e10, "brain", 2, "many", about), t("milkyway", 1e11, "galaxy", 3, "many", about), t("everlived", 1.17e11, "people", 2, "many", about)] },
    { from: 2e12, name: "trillions", things: [t("trees", 3.04e12, "tree", 3, "many", about), t("cells", 3.6e13, "cell", 2, "many", about), t("ants", 2e16, "ant", 3, "many", about)] },
  ],
};

/** Rates for things with a price in one currency only. 1 euro, European Central Bank, 2 December 2026. */
export const perEuro: Readonly<Record<string, number>> = { EUR: 1, USD: 1.0856, GBP: 0.83385 };
/** How text is counted: an English word with its space, a page of a paperback, a step. */
export const CHARS_PER_WORD = 5.7, WORDS_PER_PAGE = 275, METERS_PER_STEP = 0.75;
