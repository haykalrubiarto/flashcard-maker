import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seeded } from "../src/engine/seeded.ts";
import { readLearners } from "./learners.ts";
import { acrossSessions, evenDraw, fewestPossible, firstAsked, doublingOnly, measure, website, type Student } from "./simulate.ts";

const student: Student = { accuracy: [...Array(3).fill(0.3), ...Array(17).fill(0.95)], hard: 3 };
const perfect: Student = { accuracy: Array(20).fill(1), hard: 3 };
const RUNS = 4000;

describe("checks against results known from theory", () => {
  it("doubling only with a perfect student is the coupon collector problem: n(1 + 1/2 + ... + 1/n) questions", () => {
    let expected = 0;
    for (let k = 1; k <= 20; k++) expected += 20 / k;
    const { mean, standardError } = measure(doublingOnly, perfect, RUNS, seeded(1));
    expect(Math.abs(mean - expected)).toBeLessThan(3 * standardError);
  });
  it.each([["even draw", evenDraw], ["website", website]])("%s asks a perfect student each card once", (_, policy) => {
    expect(measure(policy, perfect, 50, seeded(2))).toEqual({ mean: 20, standardError: 0, repeatShare: 0 });
  });
  it.each([["even draw", evenDraw], ["website", website]])("%s averages the fewest questions possible", (_, policy) => {
    const { mean, standardError } = measure(policy, student, RUNS, seeded(3));
    expect(Math.abs(mean - fewestPossible(student))).toBeLessThan(3 * standardError);
  });
});

describe("what the website changes", () => {
  it("needs fewer questions than the doubling only", () => {
    expect(measure(website, student, RUNS, seeded(4)).mean).toBeLessThan(measure(doublingOnly, student, RUNS, seeded(4)).mean / 2);
  });
  it("repeats a card straight away only when it is the last one left", () => {
    const random = seeded(5);
    for (let i = 0; i < 500; i++) {
      const asked = website(student, random);
      const firstRepeat = asked.findIndex((card, at) => card === asked[at - 1]);
      if (firstRepeat > 0) expect(new Set(asked.slice(firstRepeat)).size).toBe(1);
    }
  });
  it("asks hard cards earlier as sessions go by", () => {
    const [first, , third] = acrossSessions(student, 3, 500, seeded(6));
    expect(third!.hard).toBeLessThan(first!.hard / 2);
    expect(third!.easy).toBeGreaterThan(first!.easy);
  });
});

it("finds where hard and easy cards are first asked", () => {
  const small: Student = { accuracy: [0.5, 0.5, 1, 1], hard: 2 };
  expect(firstAsked([2, 0, 0, 1, 3], small)).toEqual({ hard: 3, easy: 3 });
});

it("reads the real learners, with their hardest words first", () => {
  const learners = readLearners(readFileSync(new URL("./data/decks.csv", import.meta.url), "utf8"), 3);
  expect(learners).toHaveLength(500);
  for (const { accuracy } of learners) {
    expect(accuracy).toHaveLength(20);
    expect(accuracy).toEqual(accuracy.toSorted((a, b) => a - b));
    // A word that was never right would never leave the deck.
    expect(accuracy[0]).toBeGreaterThan(0);
    expect(accuracy[19]).toBeLessThanOrEqual(1);
  }
});
