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
  cards: number;
  /** The first `hard` cards are the hard ones. */
  hard: number;
  hardAccuracy: number;
  easyAccuracy: number;
}

type Random = () => number;
/** Runs one session and returns the cards in the order they were asked. */
export type Policy = (student: Student, random: Random) => number[];

const accuracy = (student: Student, card: number) =>
  card < student.hard ? student.hardAccuracy : student.easyAccuracy;

/**
 * The rule in the Java version's Quiz.java: draw in proportion to chance, double
 * it when wrong, reset it to 1 when right. Cards never leave the draw. The app
 * had no end, so the session stops once every card has been right once.
 */
export const javaRule: Policy = (student, random) => {
  const chance: number[] = Array(student.cards).fill(1);
  const known = new Set<number>();
  const asked: number[] = [];
  while (known.size < student.cards) {
    const target = Math.floor(random() * chance.reduce((a, b) => a + b, 0));
    let sum = 0;
    const card = chance.findIndex((c) => (sum += c) > target);
    asked.push(card);
    if (random() < accuracy(student, card)) {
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
  const left = Array.from({ length: student.cards }, (_, card) => card);
  const asked: number[] = [];
  while (left.length > 0) {
    const at = Math.floor(random() * left.length);
    const card = left[at]!;
    asked.push(card);
    if (random() < accuracy(student, card)) left.splice(at, 1);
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
    session.grade(random() < accuracy(student, card));
    if (session.finished) return { asked, cards: session.cards };
    session.advance();
  }
}

export const website: Policy = (student, random) => practice(newCards(student.cards), student, random).asked;

/**
 * The fewest questions any rule can average. A card known with probability p
 * takes 1/p tries on average to get right once, and every card needs that.
 */
export const fewestPossible = (student: Student) =>
  student.hard / student.hardAccuracy + (student.cards - student.hard) / student.easyAccuracy;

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
  const mean = total / runs;
  const variance = lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / (runs - 1);
  return { mean, standardError: Math.sqrt(variance / runs), repeatShare: repeats / total };
}

/** Average question number at which hard and easy cards are first asked. */
export function firstAsked(asked: number[], student: Student) {
  let hard = 0;
  let easy = 0;
  for (let card = 0; card < student.cards; card++) {
    const position = asked.indexOf(card) + 1;
    if (card < student.hard) hard += position / student.hard;
    else easy += position / (student.cards - student.hard);
  }
  return { hard, easy };
}

/** Practices one deck several times over, keeping card levels between sessions, and averages firstAsked. */
export function acrossSessions(student: Student, sessions: number, runs: number, random: Random) {
  const averages = Array.from({ length: sessions }, () => ({ hard: 0, easy: 0 }));
  for (let run = 0; run < runs; run++) {
    let cards = newCards(student.cards);
    for (const average of averages) {
      const result = practice(cards, student, random);
      const { hard, easy } = firstAsked(result.asked, student);
      average.hard += hard / runs;
      average.easy += easy / runs;
      cards = result.cards;
    }
  }
  return averages;
}
