# How to fill the screens

`dist/catalogue.json` has the exact fields and text limits. This page shows how to use them well.

- Comparisons, map and graphs: [examples/numbers/story.json](../examples/numbers/story.json).
- Second number, versus, moment and closing poster: [examples/music/story.json](../examples/music/story.json).

## Which screen

| You have | Screen | Shape |
|---|---|---|
| Words, characters or pages | `scale-text` | scale |
| A time | `scale-time` | scale |
| A distance, or a height | `scale-distance` | scale |
| An amount of money | `scale-money` | scale |
| Any other count: messages, songs, photos | `scale-count` | scale |
| Places: an area or a route | `map-explorer` | map |
| A value over time, as a line | `series-line` | series |
| A value over time, as bars | `series-bars` | series |
| A split, as a circle | `share-donut` | share |
| A top 3 to 5, as a race of bars | `ranking-bars` | ranking |
| A second big number: a streak, an average, how many different ones | `number-odometer` | number |
| Two sides, and who won | `versus` | comparison |
| One special moment | `spotlight-ticket` | moment |
| The end of the story | `share-poster` | finale |

No screen for a shape yet? Use this:

| Shape | Use |
|---|---|
| `clock`, weekdays | `series-bars` with 7 values |
| `clock`, hours | `series-line` with 24 values |
| `calendar`, a streak | `number-odometer` |
| `journey` | `map-explorer` with a route |
| `profile`, `quiz` | Skip it |

## Comparison screens

You give one number. The screen finds what to compare it with.

```json
{ "screen": "scale-text", "data": {
  "intro": "On WhatsApp you sent",
  "value": { "fact": "wordsSent" },
  "unit": "words",
  "measure": "words"
} }
```

| Fact `wordsSent` | The screen says |
|---|---|
| 1,200 | That is as much as 5.4 Very Hungry Caterpillars |
| 100,000 | That is as much as The Hunger Games |
| 8,000,000 | That is as much as 10 Bibles |

`measure` tells the screen what it is counting:

| Kind | `measure` can be |
|---|---|
| Text | `words` `characters` `pages` |
| Time | `seconds` `minutes` `hours` `days` |
| Distance | `meters` `kilometers` `miles` `feet` `steps` |
| Height, such as climbing or a stack | `meters high` `feet high` |
| Money | `euros` `dollars` `pounds` |
| Count | `messages` `things` |

How it works:

1. The number is turned into one base unit. 12 hours becomes 43,200 seconds.
2. That puts it in a **bracket**, see the tables below.
3. Things from that bracket and its neighbours get points: well known is better, and "10 Bibles" is better than "0.3 of a library".
4. The best one is shown. The viewer taps to see two or three others.

Tips:

- **Give the real number, in the unit you want to show.** The screen rounds it, and converts it for the comparison.
- **Money:** give the fact the format `currency:EUR` and put what it was spent on in `unit`: "on coffee". With `unit` "euro" the € sign disappears, so it isn't there twice.
- **Counts:** `things` is compared with seats, rooms, steps or people. Know something closer to the data? Use `own`.
- **Don't repeat the comparison** in another screen's text. The screen already says it.
- The sources of all sizes are in `src/compare/SOURCES.md`. You don't need a fact for them.
- **Your own comparison** is often the funniest. Both numbers are facts:

```json
{ "screen": "scale-distance", "data": {
  "intro": "This year you cycled", "value": { "fact": "kmCycled" }, "unit": "kilometers", "measure": "kilometers",
  "own": "your ride to work", "ownSize": { "fact": "kmToWork" }
} }
```

- **English and Dutch are built in.** In any other language, give `own`, `ownSize` and `lead` ("Das ist so weit wie"). Otherwise the comparison is in English.

## The brackets

The row is chosen by the number. The screen looks in that row, the two above it and the one below it. So 8 million words, in the last row, can become 10 Bibles.

<!-- brackets -->

**Text, in words**

| From | Compared with |
|---|---|
| less than 100 words | the first words on the Moon, the Happy Birthday song, a full tweet |
| 100 | The Very Hungry Caterpillar, the Gettysburg Address, Where the Wild Things Are |
| 1,000 | The Cat in the Hat, the I Have a Dream speech, the US Constitution |
| 8,000 | a day of talking, The Little Prince, Animal Farm, Hamlet |
| 40,000 | The Great Gatsby, the first Harry Potter book, the book 1984, The Hobbit, The Hunger Games, Pride and Prejudice |
| 150,000 | Moby-Dick, the thickest Harry Potter book, all of The Lord of the Rings, War and Peace, the Bible, everything Shakespeare wrote |
| 1 million | all seven Harry Potter books, In Search of Lost Time, all Game of Thrones books |
| 5 million | the Encyclopaedia Britannica, the Oxford English Dictionary, all of English Wikipedia |

**Time**

| From | Compared with |
|---|---|
| less than 1 minute | a heartbeat, the fastest F1 pit stop, Usain Bolt's 100 meters |
| 1 minute | Bohemian Rhapsody, sunlight's trip to Earth, a Friends episode |
| 1 hour | a football match, a space station lap around Earth, the marathon world record, the movie Titanic, a flight from Amsterdam to New York |
| 10 hours | all Lord of the Rings movies, all Harry Potter movies, the 24 Hours of Le Mans, a work week |
| 2 days | all of Game of Thrones, all of The Office, the Tour de France winner's time, all of Friends, a week, the Apollo 11 trip to the Moon |
| 17 days | the Dutch summer break, Columbus's trip to America, Around the World in 80 Days, a flight to Mars |
| 9 months | a year, building the Empire State Building, an elephant pregnancy, building the Eiffel Tower, the first trip around the world, the wait for a World Cup, painting the Sistine Chapel, a flight to Pluto |
| 19 years | the reign of Queen Elizabeth, a lifetime, the wait for Halley's Comet |
| 95 years | the Hundred Years' War, building Notre-Dame, the Roman Empire |
| 3,000 years | the age of the Great Pyramid, the time since the Ice Age, the time since the dinosaurs |

**Distance**

| From | Compared with |
|---|---|
| less than 1 m | a LEGO figure, a bank card, a sheet of A4 paper |
| 1 m | a giraffe, a London bus, a T. rex, a bowling lane |
| 20 m | a blue whale, an Olympic pool, a jumbo jet, the Statue of Liberty, a football pitch, the Dom Tower, the Great Pyramid |
| 200 m | the Titanic, the Eiffel Tower, the Empire State Building, the Burj Khalifa |
| 1.5 km | the Champs-Élysées, the Golden Gate Bridge, a lap of the Monaco Grand Prix, Mont Blanc, Mount Everest |
| 10 km | the deepest point of the sea, all of Manhattan, the Afsluitdijk, a marathon, the Channel Tunnel |
| 75 km | the Panama Canal, the trip to the edge of space, the Elfstedentocht, the trip from London to Paris, the trip from Amsterdam to Paris, the trip up to the space station |
| 750 km | the trip from Paris to Rome, the Tour de France, Route 66, the trip from New York to Los Angeles |
| 5,000 km | the trip from Amsterdam to New York, the river Nile, the Trans-Siberian Railway, the trip from London to Tokyo, a trip straight through the Earth, the trip from London to Sydney |
| 20,000 km | the Great Wall of China, a trip around the world, the Vendée Globe sailing race |
| 150,000 km | the trip to the Moon, the trip to the Webb telescope, a trip around the Sun's equator |
| 10 million km | the trip to Venus, the trip to Mars, the trip to the Sun, the trip to Jupiter, the trip to Neptune |
| 10 billion km | the whole trip of Voyager 1, a light-year, the trip to the next star |

**Money, in euros, dollars or pounds**

| From | Compared with |
|---|---|
| less than 12 | a cappuccino, a Big Mac, a cinema ticket |
| 12 | a month of Netflix, a vinyl record, a BILLY bookcase, a pair of sneakers |
| 150 | a pair of AirPods Pro, a Nintendo Switch 2, a PlayStation 5 |
| 800 | an iPhone 17, a MacBook Air, a Rolex Submariner, a Tesla Model 3 |
| 100,000 | a Ferrari 296, an average Dutch house, a typical American home, an average British home, a Bugatti Tourbillon, a Super Bowl ad |
| 20 million | a rocket launch, a private jet, the Neymar transfer, the priciest painting ever sold |
| 1 billion | building the Burj Khalifa, all Eras Tour tickets, a Mars rover, all the movie Avatar made, the Webb telescope |
| 20 billion | Twitter, at Musk's price, the space station, the whole Apollo program |
| 1 trillion | a year of the Dutch economy, all of Apple, a year of the US economy, a year of the world economy |

**How many**

| From | Compared with |
|---|---|
| less than 100 | a football team, the teeth in your mouth, a deck of cards, a chessboard, the keys on a piano |
| 100 | the Dutch parliament, the bones in your body, the days in a year, the steps of the Dom Tower, an Airbus A380, Buckingham Palace |
| 1,000 | all Pokémon, the steps of the Eiffel Tower, the Palace of Versailles, the windows of the Empire State Building, the bricks of a LEGO Millennium Falcon, all stars you can see by eye |
| 10,000 | all yellow cabs in New York, your blinks in a day, Madison Square Garden, your breaths in a day, everyone in Monaco, a beehive, the Johan Cruijff ArenA, the seconds in a day, Wembley Stadium, your heartbeats in a day, the hairs on your head |
| 150,000 | everyone in Iceland, the minutes in a year, everyone in Amsterdam |
| 1.5 million | everyone in Paris, a 4K screen, everyone in London, everyone in the Netherlands, the seconds in a year |
| 100 million | everyone in the United States, everyone in the EU, everyone on Earth |
| 20 billion | the brain cells in your head, the stars in the Milky Way, everyone who ever lived |
| 2 trillion | all trees on Earth, the cells in your body, all ants on Earth |

<!-- end -->

Some things are only for viewers from one country, such as the Dom Tower. The screen sees the country in `locale` (`nl`, `en-GB`) and in the currency.

## Map

One screen, two uses. `show` decides.

**`route`**: a line from each place to the next. Leave out `value` and the screen measures the distance itself, in a straight line.

```json
{ "screen": "map-explorer", "data": {
  "intro": "You travelled", "show": "route",
  "places": [{ "label": "Amsterdam" }, { "label": "Barcelona" }, { "label": "Rome" }, { "label": "Amsterdam" }]
} }
```

**`area`**: lights up countries, continents, or a circle. Leave out `value` and the screen counts the places.

```json
{ "screen": "map-explorer", "data": {
  "intro": "You visited", "show": "area", "unit": "countries",
  "places": [{ "label": "Frankrijk", "place": "France" }, { "label": "Spanje", "place": "Spain" }]
} }
```

| You want | Write in `places` |
|---|---|
| A country, continent or big city | `{ "label": "Japan" }` |
| Another name on the screen | `{ "label": "Oma", "place": "Groningen" }` |
| An exact spot | `{ "label": "Our cabin", "at": "61.12,8.44" }` |
| A circle of some km around a spot | `{ "label": "Home", "at": "52.09,5.12", "radius": { "fact": "kmAround" } }` |
| A number at a place | `{ "label": "Paris", "value": { "fact": "nights" } }` |
| A real GPS track, or your own area | `"outline": { "fact": "track" }`: a list of latitude, longitude, latitude, longitude. At most 300 points, so leave some out. The first name in `places` stands at its start |

- `measure`: `km` or `miles`, for the distance the screen measures.
- Was it a drive or a walk? Then give your own `value`. The road is longer than the straight line.
- The map knows all countries, the continents, groups such as Benelux, and almost 700 cities. Anything else needs `at`.
- Home addresses are private. Use the city. Rounding `at` to two decimals is only enough when no other place is near.
- The viewer taps the map to fly to each place.

## Graphs

**Over time** (`series-line`, `series-bars`): 4 to 60 points. `highlight` is the peak in words, so it must be the highest point. A fact works too: `"{peakMonth}"`.

```json
{ "screen": "series-bars", "data": {
  "intro": "Your busiest month was", "highlight": "August", "line": "Holiday photos count too.",
  "labels": ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], "values": { "fact": "perMonth" }, "unit": "messages"
} }
```

Bars suit up to about 24 points and separate periods. A line suits many points.

They also show habits: 7 weekdays (`Mon` to `Sun`) or 24 hours (`0` to `23`). Use bars for weekdays and a line for hours.

**Parts of a whole** (`share-donut`): 2 to 6 parts, biggest first. Values from 0 to 1, together 1. Put the small ones in "Other".

```json
{ "screen": "share-donut", "data": {
  "title": "Where it went",
  "parts": [{ "label": "Rent", "value": { "fact": "share", "i": 0 } }, { "label": "Food", "value": { "fact": "share", "i": 1 } }]
} }
```

**A top 3 to 5** (`ranking-bars`): same fields as `top-list-tunnel`. Biggest first.

## Second number, versus, moment, closing poster

**A second big number** (`number-odometer`): same fields as `number-slinky`. Use `number-slinky` for the total and this one for what comes after it.

```json
{ "screen": "number-odometer", "data": {
  "intro": "Your longest streak", "value": { "fact": "streak" }, "unit": "days", "line": "Music every single day."
} }
```

**Two sides, and who won** (`versus`). The band between them moves to where the two numbers say. The same number on both sides is a draw.

```json
{ "screen": "versus", "data": {
  "title": "First or second half", "leftLabel": "First half", "leftValue": { "fact": "firstHalf" },
  "rightLabel": "Second half", "rightValue": { "fact": "secondHalf" }, "unit": "plays", "verdict": "You sped up."
} }
```

- Make it fair: two parts of the same length, or an average per day. Weekdays always beat the weekend in a total, because there are five of them.
- It can be more than a date: two people, two stores, coffee and tea.
- Parts of one whole? Use `share-donut`.

**One special moment** (`spotlight-ticket`). `title` is the star: a song, a place, a person. Keep it short, and put the number in `value`. More of them? Name the others in `line`: "Also seen once: {rare.1} and {rare.2}."

```json
{ "screen": "spotlight-ticket", "data": {
  "intro": "One evening stood out", "title": "{runSong}", "date": "{runDay}", "value": { "fact": "run" }, "unit": "in a row", "line": "We have questions."
} }
```

**The end** (`share-poster`): the best 2 to 5 findings again. People share this one.

```json
{ "screen": "share-poster", "data": {
  "title": "My 2026", "line": "Same again next year?", "tag": "{name}", "stats": [
    { "label": "Hours", "value": "{hours}" }, { "label": "On repeat", "value": "{topNames.0}" }, { "label": "Streak", "value": "{streak} days" }
  ]
} }
```

- Mix names and numbers. One short word looks best, because the text fills its panel.
- `tag` is the person's name. Ask first, because this picture gets shared.

## Add a comparison

1. Put one line in the right bracket in `src/compare/things.ts`.
2. Put its name in `src/compare/words/en.ts` and `nl.ts`.
3. Put its size and source in `src/compare/SOURCES.md`.
4. New picture? Draw it in `src/compare/icons.ts`.

Another language: copy `en.ts`, translate it, and add it to `WORDS` in `src/compare/engine.ts`.
