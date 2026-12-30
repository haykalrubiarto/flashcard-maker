# Flashcard Maker

A flashcard website where the cards you get wrong come back until you get them right, and a
simulation that tests how it picks the next card.

**[Try it in your browser](https://haykalrubiarto.github.io/flashcard-maker/)**

If a missed card becomes twice as likely to be drawn, do you finish the deck in fewer questions? In
this simulation, no. On 500 decks with accuracy taken from real Duolingo learners, the website needs
22.3 questions on average. A rule that only doubles, and never removes a card, needs 77.4. All of
that gain comes from removing a card once it is right, because drawing cards evenly, with no weights,
also takes 22.3.

Doubling does bring hard cards up earlier, but only slightly for these learners: from question 10.9
in the first session to 9.4 in the tenth. For a made-up student who misses hard cards 70% of the
time, they move from question 11.2 to 2.9.

![Line chart over ten practice sessions. For real learners, the hardest cards are first asked at question 10.9 in session 1 and 9.4 in session 10. For the made-up student they go from 11.2 to 2.9. With an even draw, real learners' hardest cards stay at 11.0.](simulation/results/first-asked.svg)

## Method

The simulation runs three rules on the same students until every card has been answered correctly
once:

| Rule | How the next card is chosen | When a card leaves |
|---|---|---|
| Doubling only | A wrong answer doubles the card's chance, a right one resets it to 1 | Never |
| Even draw | Every remaining card is equally likely | Once it is right |
| Website | A wrong answer doubles the card's chance, a right one halves it, and a card rests for up to 3 questions after being asked | Once it is right |

The website doubles chances and also removes cards. The even draw only removes them, and the first
rule only doubles, so together they show which of the two matters. The website row runs the same
`PracticeSession` code as the site.

The students come from two places:

- Real learners: 500 decks of 20 words from the [practice records Duolingo
  published](simulation/data), 40 sessions each. A card's chance of being right is that learner's
  own record on that word. They get 90.6% right overall and 78.0% on their 3 hardest words.
- Made-up students, 4,000 sessions each: easy cards are right 95% of the time, hard ones 30% and
  very hard ones 10%. They test decks that are harder or longer than the real ones.

In the results table, every session starts with new cards, so nothing carries over. The chart at the
top follows each deck through ten sessions in a row, with the website keeping each card's chance from
one session to the next, as it does for a saved deck. It repeats those ten sessions 40 times per real
deck and 4,000 times for the made-up student.

Two results from probability check the simulation:

- A card known with probability *p* takes 1/*p* tries on average to get right once. Adding that up
  over the deck gives the fewest questions any rule can average. With 3 cards at 30% and 17 at 95%,
  that is 3/0.3 + 17/0.95 = 27.89.
- With a student who is always right, the "doubling only" rule is the coupon collector problem, which
  averages *n*(1 + 1/2 + ... + 1/*n*) questions. The tests check that the simulation agrees.

## Results

Average questions per session, plus or minus one standard error:

| Student | Doubling only | Even draw | Website | Fewest possible |
|---|---|---|---|---|
| 500 decks from real learners | 77.42 ± 0.22 | 22.32 ± 0.05 | 22.31 ± 0.05 | 22.31 |
| Made up: 20 cards, 3 hard | 88.91 ± 0.46 | 27.92 ± 0.08 | 27.88 ± 0.08 | 27.89 |
| Made up: 20 cards, 10 hard | 124.27 ± 0.61 | 43.85 ± 0.14 | 43.89 ± 0.14 | 43.86 |
| Made up: 20 cards, 3 very hard | 123.76 ± 0.71 | 47.93 ± 0.26 | 48.09 ± 0.26 | 47.89 |
| Made up: 100 cards, 15 hard | 634.52 ± 2.35 | 139.57 ± 0.17 | 139.37 ± 0.17 | 139.47 |

- Removing right answers reaches the minimum for every student, with or without weights.
- For real learners, the same card comes up twice in a row in 0.7% of the website's questions,
  against 2.0% for the even draw and 5.4% for the "doubling only" rule. On the website this happens only when
  one card is left.
- Doubling matters most when some cards are missed often. Real learners usually get even their
  hardest words right the first time, so most of those cards never build up a higher chance. Halving
  also takes some of it back: a new card missed once and then answered right ends the session with
  the same chance it started with.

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

- The real learners used Duolingo, not this website, and were practicing languages. Its exercises may
  be easier than recalling an answer from nothing.
- Each deck is one learner studying one language, so someone who studied two languages could be
  behind two of the 500 decks. The extract has no learner IDs to check this with.
- The extract keeps only words answered at least 10 times by learners with 20 or more such words, so
  it leans toward people who practiced a lot. With as few as 10 answers, a word's true accuracy is
  also uncertain, and picking the 3 lowest makes them look a little harder than they are.
- The made-up accuracies of 95%, 30% and 10% are chosen values.
- Simulated students never learn, and each answer is independent of the last. The study measures how
  questions are shared out. It cannot show how much someone remembers.
- The "doubling only" rule never ends by itself. Stopping it once every card has been right is a
  choice made for this comparison.
- For real learners the standard error is across the 500 decks. For made-up students it covers
  randomness in the simulation only.
- The website does not space practice over days, and it saves decks in one browser.

## The website

![A practice session. The card shows a wrong answer, the right one, and a note that the card will come back.](docs/practice.png)

- Type answers or flip the card. Typed answers ignore capitals, accents, sentence punctuation and a
  leading "the" or "a". A likely typo is shown next to the answer and you decide whether it counts.
- Answers with numbers or symbols must match exactly apart from capitals and extra spaces, so `3cm`
  does not match `3 cm`. Use `|` between accepted answers: `3 cm | 3cm`.
- Add cards one at a time or paste two columns from a spreadsheet.
- A share link holds the whole deck in the part of the address after `#`, which browsers do not send
  to the server. There is no account.
- Decks can be saved to and opened from plain JSON files.

A card's chance stays between a quarter of a new card's and 32 times it, and a wrong answer always
lifts it to at least twice a new card's.

## Where things are

- `src/engine/`: card choice, practice sessions, answer checking and file formats. No interface code.
  Cards are drawn with a Fenwick tree, which takes O(log n) per question where scanning the whole
  deck would take O(n).
- `simulation/`: the three rules, the measurements, their tests, the learner data and the saved
  results.
- `src/ui/` and `src/store.ts`: the pages, and the decks saved in the browser.

Built with React, TypeScript and Vite, and tested with Vitest. Released under the [MIT license](LICENSE).
