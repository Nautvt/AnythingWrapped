# How to find the fun in data

Goal: 6 to 10 findings that make someone say "wait, really?" Little data? Fewer is fine.

This is a method, not a list of jokes. Copying examples makes every wrapped look the same.

## 1. Look before you count
No clear data? Stop, and go back to the first part of `AGENTS.md`.

Write down:
- What is one row? (a play, a run, a payment)
- Which columns hold time, amount, names, places?
- First and last date. Is the year complete? Are there gaps?
- No dates? Ask the user which period the data covers. `story.json` needs it.
- What is wrong or double? Test rows, refunds, transfers to yourself, plays of 2 seconds.
- Which names mean the same? Join them: `great tit` and `Great Tit `, `AH to go` and `Albert Heijn`.
- Dates written in two ways? `04/12` can be April or December. Look for a day above 12, or at the rows around it.
- Empty values? The row counts, the empty value doesn't. Say so in `how`.
- Which time zone? A play at 00:30 can land on the wrong day.

## 2. Pick the main measure
One thing to add up. Ask: what would the person brag about?

| Data | Usually |
|---|---|
| Music, games, series | time |
| Sport, travel | distance |
| Bank, sales | money |
| Photos, books, orders | count |
| Chats, mail | messages |

Can't it be added up, such as a weight or a temperature? Then use the average, highest or lowest. Skip the total and the shares.

## 3. See which blocks you can use
A wrapped is built from six blocks. The columns decide which ones you can use. Data missing? Skip the block. Never fill a gap with a guess.

| Block | Question | Needs |
|---|---|---|
| 1. Total | How much in all? | Something to add up, or rows to count |
| 2. Split | Who, what or where? | A column with names, types or places |
| 3. Second measure | How many different ones? How much on average? | Names to count, or another number |
| 4. Timing | When? | Dates |
| 5. Cross | What if you combine two splits? | Two ways to split. Time counts as one |
| 6. Moment | What stands out? | Separate rows, or totals per day |

## 4. Calculate, always with code
Keep the code in `work/`, because you need it for `how`.

Every finding in blocks 1 to 5 is made of four choices:

> **measure × group × calculation × compared with**

| Choice | Options |
|---|---|
| Measure | The main one, the number of rows, a second number |
| Group | Who, what, where, when |
| Calculation | Total, share, average, how many different, longest streak |
| Compared with | The person's own normal, another group, another part of the same data |

Example: *payments* × *one store* × *average per week* × *earlier in the data*.

Try the combinations that make sense. Then keep the surprising ones.

**1. Total.** One number, on a comparison screen (`scale-time`, `scale-distance`, `scale-money`, `scale-text` or `scale-count`). You give the number and the screen finds the comparison: 8 million words is 10 Bibles.
- People like these screens best. Use one to three, each with another measure: hours and plays, words and messages, kilometers and rides.
- Don't make up your own comparison in a text. Comparing with something from the person's own life? Put it in the field `own`.

**2. Split.** Try at least two, because the first is usually what people expect.
- 3 to 7 groups that matter.
- One group above 60%? Boring. Go one level deeper, or split another way.
- Many tiny groups? Join them as "Other". Other may not be the biggest.

**3. Second measure.**
- How many different ones are there?
- What is the average per row, day or group? Outliers? Use the median.
- Does the top list change with this measure? Most visits and most money can be two different stores.

**4. Timing.**
- Peak: best month, week, day.
- Habit: which hour, which weekday. Per weekday, divide by how often that weekday occurs.
- Streak: longest run of days in a row, longest pause.
- New and gone: what started, what stopped? Don't call something new when the data has only just begun.
- Change: first part against second part. Make both equally long and complete, without gaps. Do this only within the data. Older data from the user is a bonus, never expect it.

**5. Cross.** The biggest group often wins every cross, just because it is big. So use shares:
- Compare the share in this part with the share in all the data. A song with 20% of all plays and 45% of Monday's plays is a story.
- Only for groups with at least 20 rows in that part. Below that it is chance.

**6. Moment.**
- Longest, smallest, latest, furthest. The thing that happened only once.
- Divide by the person's own median day or month. Three times the median is worth a look.
- Always check the day with the most rows and the day with the highest total. Is one far above the rest? Look what happened there.
- Look at **when**: one song 32 times in one evening is a story. 32 times in a year is not.
- Look for two things on the same date.
- Don't guess why. Say what happened. The person knows why.

## 5. Score
Give each finding 0 to 2 points for each question. Keep the highest.

| Question | 2 points |
|---|---|
| Surprising? | They could not have guessed it |
| Personal? | It could only be about them |
| Clear? | One number and one sentence |
| Provable? | The code shows it, no guess |

Zero for "provable" means: out.

## 6. Put them in order
From "I knew that" to "wait, really?":

1. Cover
2. Total, with a comparison
3. Split
4. Second measure, with a comparison if the number is big
5. Timing
6. Cross
7. Moment, the best one you have
8. Finale with the best 3 to 5 findings again

- No finding or no screen for a step? Skip it.
- Enough good findings? Use a block twice, but don't put the same kind of screen twice in a row.
- Many single numbers? Join small ones: put the second number in `line`.

## 7. Ask first
Show the user the list, like this:

| | Finding | Number | How |
|---|---|---|---|
| 1 | Spent this year | € 9,662 | All payments, minus refunds, without savings |
| 2 | Friday is delivery day | 26 of 32 | Delivery payments per weekday |

Ask two things:
- Is anything wrong?
- Should anything stay out?

Suggest leaving out: health, debt, other people's names, addresses, anything sad.

Do the answers change a number on the list? Show the new list before you build.

## Writing
- Short. One idea per text.
- Talk to the person: "you".
- A joke may tease the data, never the person.
- Made your own comparison, for the field `own`? Check it with code and make it a fact.
