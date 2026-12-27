# Flashcard Maker

A flashcard website where the cards you get wrong come back until you get them right.

![A practice session. The card shows a wrong answer, the right one, and a note that the card will come back.](docs/practice.jpg)

- **Practice that adapts.** Every card is asked, and wrong ones return at a random point.
- **Type answers or flip the card.** Flipped cards can be swiped right or left. Typed answers
  forgive capitals, accents and punctuation, and a likely typo is yours to judge.
- **Easy to fill.** Add cards one at a time or paste two columns from a spreadsheet.
- **Easy to share.** A link holds the whole deck, so there is no account and no server.
- **Works on phones**, by keyboard, and in light and dark mode.

![The welcome page](docs/welcome.jpg)

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Then open the address it prints. `npm test` runs the tests, and `npm run build` writes the finished
site to `dist/`, which any static host can serve.

Built with React, TypeScript and Vite, and tested with Vitest. Decks are saved in the browser they
were made in.

## How practice works

A session asks every card in the deck. A right answer takes the card out. A wrong answer puts it back
to be asked again at a random point. The session ends when every card has been answered correctly, or
when you choose **End practice**.

This is a rewrite of a Java desktop app, and it keeps that version's central rule: every card has a
chance of being drawn, and a wrong answer doubles it. What changed:

| | Original | Now |
|---|---|---|
| When it ends | Only when you stop | When every card is right, or when you stop |
| Right answer | Resets the chance to 1 and the card can come straight back | Card is done for the session, and its chance halves for next time |
| Same card twice in a row | Possible at any time | Only when it is the last card left |
| Many wrong answers | `int` overflows after 31 in a row | Capped at 32 times a new card's chance |
| After closing | Chances are lost | Saved with the deck, so difficult cards tend to come up early next time |
| Cost per question | O(n), two passes over the deck | O(log n), using a Fenwick tree |

`src/engine/comparison.test.ts` runs both versions 4,000 times on a simulated student with 20 cards,
3 of them hard, until every card has been answered correctly once:

| | Original | Now |
|---|---|---|
| Questions needed | 89 | 28 |
| Same card twice in a row | 9.5% of questions | 6.8% of questions |

The simulated student never learns, so this measures how questions are shared out, not how much
someone remembers.

## How answers are checked

Capitals, spacing, accents, sentence punctuation and a leading "the" or "a" are ignored. A likely
typo is shown next to the answer and you decide whether it counts. Answers containing numbers or
symbols must match exactly apart from capitals and spacing. Use `|` between several accepted
answers: `USA | United States`.

## Files and links

- **Save to file** writes plain JSON that the Java version can also read, and **Open a file** reads files from either.
- **Back up all decks** also keeps progress.
- **Copy share link** puts the whole deck in the part of the address after `#`, which browsers do not
  send to the server.

## Where things are

- `src/engine/`: card choice, practice sessions, answer checking and file formats. No interface code.
- `src/store.ts`: the saved library of decks.
- `src/ui/`: the pages.
