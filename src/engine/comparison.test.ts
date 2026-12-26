import { expect, it } from "vitest";
import { seeded } from "./seeded";
import { PracticeSession } from "./session";
import { makeDeck } from "./transfer";

/**
 * How many questions does it take until every card has been answered correctly?
 *
 * The original Quiz.java never ended by itself, so it is run until that point.
 * Both versions get the same simulated student: 20 cards, 3 of them hard
 * (answered correctly 30% of the time, against 95% for the rest), 4000 runs.
 */
const CARDS = 20;
const HARD = 3;
const RUNS = 4000;

type Run = (random: () => number, answer: (index: number) => boolean) => number[];

const original: Run = (random, answer) => {
  const chance: number[] = Array(CARDS).fill(1);
  const known = new Set<number>();
  const asked: number[] = [];
  while (known.size < CARDS) {
    const target = Math.floor(random() * chance.reduce((a, b) => a + b, 0));
    let sum = 0;
    const index = chance.findIndex((c) => (sum += c) > target);
    asked.push(index);
    const correct = answer(index);
    if (correct) known.add(index);
    chance[index] = correct ? 1 : chance[index]! * 2;
  }
  return asked;
};

const deck = makeDeck("d", Array.from({ length: CARDS }, (_, i) => ({ question: String(i), answer: "a" })));

const current: Run = (random, answer) => {
  const session = new PracticeSession(deck.cards, random);
  const asked: number[] = [];
  for (;;) {
    const index = Number(session.current.question);
    asked.push(index);
    session.grade(answer(index));
    if (session.finished) return asked;
    session.advance();
  }
};

function simulate(run: Run) {
  const random = seeded(210);
  let questions = 0;
  let repeats = 0;
  for (let i = 0; i < RUNS; i++) {
    const asked = run(random, (index) => random() < (index < HARD ? 0.3 : 0.95));
    questions += asked.length;
    repeats += asked.filter((index, at) => index === asked[at - 1]).length;
  }
  return { questionsPerSession: questions / RUNS, backToBackShare: repeats / questions };
}

it("gets through the deck in fewer questions, with fewer immediate repeats", () => {
  const before = simulate(original);
  const after = simulate(current);
  console.table({ original: before, new: after });
  expect(after.questionsPerSession).toBeLessThan(before.questionsPerSession);
  expect(after.backToBackShare).toBeLessThan(before.backToBackShare);
});
