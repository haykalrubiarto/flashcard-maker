# Flashcard Maker

A flashcard website where the cards you get wrong come back until you get them right, and a
simulation that tests how it picks the next card.

**[Try it in your browser](https://haykalrubiarto.github.io/flashcard-maker/)**

If a missed card becomes twice as likely to be drawn, do you finish the deck in fewer questions? In
this simulation, no. For a student with 20 cards, 3 of them hard, the website needs 27.9 questions
on average and the rule it replaced needs 88.9, but all of that gain comes from removing a card once
it is right. Drawing cards evenly, with no weights, also takes 27.9.

Doubling changes the order. By the tenth session, hard cards first come up around question 3. With
an even draw they stay around question 11.

![Line chart over ten practice sessions. Hard cards are first asked at question 11.2 in session 1 and 2.9 in session 10. Easy cards move from 11.5 to 16.2. With an even draw, hard cards stay at 11.2.](simulation/results/first-asked.svg)

## Background

I use flashcards to review and to memorize key terms. Writing them by hand is slow, and one mistake
can mean redoing the whole card. That is why I made the first version, a Java desktop app, for my
CPSC 210 project at UBC in early 2025. It doubled a card's chance of coming up after each wrong
answer.

In that project's write-up I said I would split its `Quiz` class into one part for the session and
another for choosing cards. This rewrite does that, in
[`session.ts`](src/engine/session.ts) and [`scheduler.ts`](src/engine/scheduler.ts).

## Method

The simulation runs three rules on the same student,
4,000 sessions each, until every card has been answered correctly once:

| Rule | How the next card is chosen | When a card leaves |
|---|---|---|
| Java rule | A wrong answer doubles the card's chance, a right one resets it to 1 | Never |
| Even draw | Every remaining card is equally likely | Once it is right |
| Website | A wrong answer doubles the card's chance, a right one halves it, and a card rests for up to 3 questions after being asked | Once it is right |

Going straight from the Java rule to the website changes two things at once, the weights and the
removal. The even draw changes only the removal, so it shows which of the two matters.

The website row runs the same `PracticeSession` code as the site.

Two results from probability check the simulation:

- A card known with probability *p* takes 1/*p* tries on average to get right once. Adding that up
  over the deck gives the fewest questions any rule can average: 3/0.3 + 17/0.95 = 27.89.
- With a student who is always right, the Java rule becomes the coupon collector problem, which
  averages *n*(1 + 1/2 + ... + 1/*n*) questions. The tests check that the simulation agrees.

## Results

Average questions per session, plus or minus one standard error:

| Student | Java rule | Even draw | Website | Fewest possible |
|---|---|---|---|---|
| 20 cards, 3 hard | 88.91 ± 0.46 | 27.92 ± 0.08 | 27.88 ± 0.08 | 27.89 |
| 20 cards, 10 hard | 124.27 ± 0.61 | 43.85 ± 0.14 | 43.89 ± 0.14 | 43.86 |
| 20 cards, 3 very hard | 123.76 ± 0.71 | 47.93 ± 0.26 | 48.09 ± 0.26 | 47.89 |
| 100 cards, 15 hard | 634.52 ± 2.35 | 139.57 ± 0.17 | 139.37 ± 0.17 | 139.47 |

Easy cards are answered correctly 95% of the time, hard ones 30% and very hard ones 10%.

- Removing right answers reaches the minimum for every student, with or without weights.
- For the first student, the same card comes up twice in a row in 6.8% of the website's questions,
  against 10.7% for the even draw and 9.5% for the Java rule. On the website this happens only when
  one card is left.
- Card chances are saved between sessions, which is what moves hard cards forward in the chart. This
  helps someone who stops early, because the cards they often miss tend to have come up by then.

The full tables are in [`simulation/results`](simulation/results).

## Run it

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
npm ci
npm run dev        # opens the website locally, at the address it prints
npm run simulate   # prints the tables and rewrites simulation/results
npm test
npm run build      # writes the finished site to dist/
```

The simulation uses a fixed seed, so it gives the same numbers every time.

## Assumptions and limitations

- The student is made up. The 95%, 30% and 10% are chosen values, not measured from real people.
- The student never learns, and each answer is independent of the last. The study measures how
  questions are shared out. It cannot show how much someone remembers.
- The Java app had no end to a session. Stopping it once every card has been right is a choice made
  for this comparison.
- The standard errors cover randomness in the simulation only. They do not say how close this
  student is to a real one.
- The website does not space practice over days, and it saves decks in one browser.

## The website

![A practice session. The card shows a wrong answer, the right one, and a note that the card will come back.](docs/practice.png)

- Type answers or flip the card. Typed answers ignore capitals, accents, sentence punctuation and a
  leading "the" or "a". A likely typo is shown next to the answer and you decide whether it counts.
- Answers with numbers or symbols must match exactly apart from capitals and spacing. Use `|`
  between accepted answers: `USA | United States`.
- Add cards one at a time or paste two columns from a spreadsheet.
- A share link holds the whole deck in the part of the address after `#`, which browsers do not send
  to the server. There is no account.
- Deck files are plain JSON that the Java version can also read.

A card's chance stays between a quarter of a new card's and 32 times it, and a wrong answer always
lifts it to at least twice a new card's. The Java version had no limit, so its `int` overflowed after 31 wrong answers in a row. Cards are drawn with a Fenwick tree,
which takes O(log n) per question where the Java version scanned the whole deck.

## Where things are

- `src/engine/`: card choice, practice sessions, answer checking and file formats. No interface code.
- `simulation/`: the three rules, the measurements, their tests and the saved results.
- `src/ui/` and `src/store.ts`: the pages, and the decks saved in the browser.

Built with React, TypeScript and Vite, and tested with Vitest. Released under the [MIT license](LICENSE).
