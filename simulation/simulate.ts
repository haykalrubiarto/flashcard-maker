import { PracticeSession } from "../src/engine/session.ts";
import { makeDeck } from "../src/engine/transfer.ts";
import type { Card } from "../src/engine/types.ts";

/**
 * Three ways of choosing the next card, each run on the same simulated student
 * until every card has been answered correctly once.
 *
 * The student has a fixed chance of knowing each card and never learns, so any
 * difference between the results comes from how cards are chosen.
 */
export interface Student {
  /** The chance of knowing each card, with the hard cards first. */
  accuracy: number[];
  /** How many cards count as hard when measuring what comes up first. */
  hard: number;
}

type Random = () => number;
/** Runs one session and returns the cards in the order they were asked. */
export type Policy = (student: Student, random: Random) => number[];

/**
 * The rule in the Java version's Quiz.java: draw in proportion to chance, double
 * it when wrong, reset it to 1 when right. Cards never leave the draw. The app
 * had no end, so the session stops once every card has been right once.
 */
export const javaRule: Policy = (student, random) => {
  const chance: number[] = Array(student.accuracy.length).fill(1);
  const known = new Set<number>();
  const asked: number[] = [];
  while (known.size < student.accuracy.length) {
    const target = Math.floor(random() * chance.reduce((a, b) => a + b, 0));
    let sum = 0;
    const card = chance.findIndex((c) => (sum += c) > target);
    asked.push(card);
    if (random() < student.accuracy[card]!) {
      known.add(card);
      chance[card] = 1;
    } else {
      chance[card]! *= 2;
    }
  }
  return asked;
};

/** No weights at all: draw evenly, and remove a card once it is right. */
export const evenDraw: Policy = (student, random) => {
  const left = Array.from({ length: student.accuracy.length }, (_, card) => card);
  const asked: number[] = [];
  while (left.length > 0) {
    const at = Math.floor(random() * left.length);
    const card = left[at]!;
    asked.push(card);
    if (random() < student.accuracy[card]!) left.splice(at, 1);
  }
  return asked;
};

const newCards = (count: number) =>
  makeDeck("", Array.from({ length: count }, (_, i) => ({ question: String(i), answer: "a" }))).cards;

/** Runs the website's real PracticeSession, and returns the cards with their new levels. */
function practice(cards: Card[], student: Student, random: Random) {
  const session = new PracticeSession(cards, random);
  const asked: number[] = [];
  for (;;) {
    const card = Number(session.current.question);
    asked.push(card);
    session.grade(random() < student.accuracy[card]!);
    if (session.finished) return { asked, cards: session.cards };
    session.advance();
  }
}

export const website: Policy = (student, random) => practice(newCards(student.accuracy.length), student, random).asked;

/**
 * The fewest questions any rule can average. A card known with probability p
 * takes 1/p tries on average to get right once, and every card needs that.
 */
export const fewestPossible = (student: Student) => student.accuracy.reduce((sum, p) => sum + 1 / p, 0);

/** The average of some values and its standard error. */
export function average(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
  return { mean, standardError: Math.sqrt(variance / values.length) };
}

/** Average questions per session, its standard error, and how often a card is asked twice in a row. */
export function measure(policy: Policy, student: Student, runs: number, random: Random) {
  const lengths: number[] = [];
  let repeats = 0;
  for (let i = 0; i < runs; i++) {
    const asked = policy(student, random);
    lengths.push(asked.length);
    repeats += asked.filter((card, at) => card === asked[at - 1]).length;
  }
  const total = lengths.reduce((a, b) => a + b, 0);
  return { ...average(lengths), repeatShare: repeats / total };
}

/** Average question number at which hard and easy cards are first asked. */
export function firstAsked(asked: number[], student: Student) {
  let hard = 0;
  let easy = 0;
  for (let card = 0; card < student.accuracy.length; card++) {
    const position = asked.indexOf(card) + 1;
    if (card < student.hard) hard += position / student.hard;
    else easy += position / (student.accuracy.length - student.hard);
  }
  return { hard, easy };
}

/** Practices one deck several times over, keeping card levels between sessions, and averages firstAsked. */
export function acrossSessions(student: Student, sessions: number, runs: number, random: Random) {
  const averages = Array.from({ length: sessions }, () => ({ hard: 0, easy: 0 }));
  for (let run = 0; run < runs; run++) {
    let cards = newCards(student.accuracy.length);
    for (const at of averages) {
      const result = practice(cards, student, random);
      const { hard, easy } = firstAsked(result.asked, student);
      at.hard += hard / runs;
      at.easy += easy / runs;
      cards = result.cards;
    }
  }
  return averages;
}
