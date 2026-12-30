import { describe, expect, it } from "vitest";
import { FenwickTree } from "./fenwick.ts";
import { checkAnswer, editDistance } from "./grading.ts";
import { MAX_LEVEL, MIN_LEVEL, nextLevel, restLength, Scheduler, weightOf } from "./scheduler.ts";
import { seeded } from "./seeded.ts";
import { PracticeSession } from "./session.ts";
import { decodeShared, encodeShared, makeDeck, readFile, readLibrary, readPastedCards, writeDeckFile, writeLibrary } from "./transfer.ts";

describe("FenwickTree", () => {
  it("agrees with a plain cumulative scan at every size and after updates", () => {
    const random = seeded(1);
    for (let size = 1; size <= 40; size++) {
      const weights = Array.from({ length: size }, () => Math.floor(random() * 5));
      weights[size - 1]! += 1;
      const tree = new FenwickTree(weights);
      for (let round = 0; round < 10; round++) {
        const total = weights.reduce((a, b) => a + b, 0);
        expect(tree.total).toBe(total);
        for (let target = 0; target < total; target++) {
          let sum = 0;
          const expected = weights.findIndex((weight) => (sum += weight) > target);
          expect(tree.find(target)).toBe(expected);
        }
        const index = Math.floor(random() * size);
        weights[index] = Math.floor(random() * 9);
        tree.set(index, weights[index]!);
      }
    }
  });
});

describe("levels", () => {
  it("doubles the chance on each miss and halves it on each right answer", () => {
    expect(weightOf(nextLevel(0, false))).toBe(2 * weightOf(0));
    expect(weightOf(nextLevel(2, true))).toBe(weightOf(2) / 2);
  });
  it("lifts a well-known card above normal after one miss", () => {
    expect(nextLevel(MIN_LEVEL, false)).toBe(1);
  });
  it("stays inside its limits", () => {
    expect(nextLevel(MAX_LEVEL, false)).toBe(MAX_LEVEL);
    expect(nextLevel(MIN_LEVEL, true)).toBe(MIN_LEVEL);
  });
});

describe("Scheduler", () => {
  it("draws in proportion to weight", () => {
    // Two cards at level 2 and two at 0. With a rest of 2 the frequencies flatten,
    // so check the first draw, which nothing is resting for.
    const random = seeded(2);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 20000; i++) counts[new Scheduler([2, 2, 0, 0], random).next()]!++;
    expect((counts[0]! + counts[1]!) / 20000).toBeCloseTo(0.8, 1);
  });
  it.each([1, 2, 3, 4, 5, 6, 7, 30])("rests cards between repeats in a deck of %i", (size) => {
    const scheduler = new Scheduler(Array(size).fill(0), seeded(size));
    const recent: number[] = [];
    for (let i = 0; i < 2000; i++) {
      const index = scheduler.next();
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(size);
      expect(recent).not.toContain(index);
      recent.push(index);
      if (recent.length > restLength(size)) recent.shift();
      scheduler.update(index, i % 3 ? MAX_LEVEL : MIN_LEVEL, true);
    }
  });
  it("asks removed cards never again, and still draws when every card left is resting", () => {
    const scheduler = new Scheduler(Array(8).fill(0), seeded(4));
    for (let i = 0; i < 6; i++) scheduler.update(scheduler.next(), 0, false);
    const left = new Set<number>();
    let previous = -1;
    for (let i = 0; i < 100; i++) {
      const index = scheduler.next();
      expect(index).not.toBe(previous);
      previous = index;
      left.add(index);
    }
    expect(left.size).toBe(2);
  });
  it("rejects an empty deck", () => {
    expect(() => new Scheduler([])).toThrow();
  });
});

describe("PracticeSession", () => {
  const cards = makeDeck("d", [{ question: "a", answer: "1" }, { question: "b", answer: "2" }]).cards;
  it("counts attempts and lists misses", () => {
    const session = new PracticeSession(cards, seeded(3));
    const first = session.current;
    session.grade(false);
    session.advance();
    session.grade(true);
    expect(session.attempts).toBe(2);
    expect(session.missed()).toEqual([{ card: first, times: 1 }]);
  });
  it.each([1, 2, 3, 8, 50])("asks all %i cards and brings wrong ones back until they are right", (size) => {
    const deck = makeDeck("d", Array.from({ length: size }, (_, i) => ({ question: `q${i}`, answer: "a" })));
    const random = seeded(size);
    const session = new PracticeSession(deck.cards, random);
    const rightAnswers = new Map<string, number>();
    let wrong = 0;
    for (;;) {
      const correct = random() < 0.5;
      session.grade(correct);
      if (correct) rightAnswers.set(session.current.id, (rightAnswers.get(session.current.id) ?? 0) + 1);
      else wrong++;
      const { right, comingBack, notAsked } = session.progress;
      const standings = session.cards.map((card) => session.standing(card));
      expect(["right", "again", "new"].map((one) => standings.filter((standing) => standing === one).length)).toEqual([right, comingBack, notAsked]);
      expect(right + comingBack + notAsked).toBe(size);
      if (session.finished) break;
      session.advance();
    }
    expect([...rightAnswers.values()]).toEqual(Array(size).fill(1));
    expect(session.attempts).toBe(size + wrong);
  });
  it("finishes when the last wrong answer is corrected", () => {
    const session = new PracticeSession(cards.slice(0, 1), seeded(3));
    session.grade(false);
    expect(session.finished).toBe(false);
    expect(session.progress).toEqual({ right: 0, comingBack: 1, notAsked: 0 });
    session.grade(true);
    expect(session.finished).toBe(true);
  });
  it("replaces a grade instead of counting it twice", () => {
    const session = new PracticeSession(cards, seeded(3));
    session.grade(false);
    expect(session.grade(true)).toEqual({ level: -1, seen: 1, correct: 1 });
    expect(session.attempts).toBe(1);
    expect(session.missed()).toEqual([]);
  });
  it("does not modify the cards it was given", () => {
    new PracticeSession(cards, seeded(3)).grade(false);
    expect(cards.every((card) => card.level === 0 && card.seen === 0)).toBe(true);
  });
});

describe("checkAnswer", () => {
  it.each([
    ["Cheetah", "cHeEtAh", "right"],
    ["You use your nose", "  you use  your nose. ", "right"],
    ["The mitochondria", "mitochondria", "right"],
    ["café", "cafe", "right"],
    ["well-known", "well known", "right"],
    ["USA | United States", "united states", "right"],
    ["Mitochondria", "mitocondria", "close"],
    ["their", "thier", "close"],
    ["afferent", "efferent", "close"],
    ["Cheetah", "Lion", "wrong"],
    ["cat", "bat", "wrong"],
    ["206", "207", "wrong"],
    ["C++", "C", "wrong"],
    ["-5", "5", "wrong"],
    ["3.14", "314", "wrong"],
    ["Mitosis", "Meiosis", "wrong"],
    ["東京", "京都", "wrong"],
    ["東京", "東京", "right"],
  ])("%s / %s is %s", (answer, given, verdict) => {
    expect(checkAnswer(answer, given)).toBe(verdict);
  });
  it("counts edits", () => {
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("form", "from")).toBe(1);
  });
});

describe("transfer", () => {
  const deck = makeDeck("Bio – 1", [{ question: "Où? 日本 <b>", answer: 'a "quote" | b' }, { question: "q", answer: "a" }]);
  const text = (d: typeof deck) => d.cards.map(({ question, answer }) => ({ question, answer }));

  it("reads a plain list of questions and answers", () => {
    const file = '[\n    {\n        "question": "What\'s the fastest land animal?",\n        "answer": "Cheetah"\n    }\n]';
    const [read] = readFile(file, "flashcardSet.json");
    expect(read!.name).toBe("flashcardSet");
    expect(read!.cards[0]).toMatchObject({ answer: "Cheetah", level: 0 });
  });
  it("round-trips deck files, backups and share links", async () => {
    expect(text(readFile(writeDeckFile(deck), "x.json")[0]!)).toEqual(text(deck));
    expect(readLibrary(writeLibrary([deck]))).toEqual([deck]);
    const link = await encodeShared(deck);
    expect(link).toMatch(/^[\w-]+$/);
    const shared = await decodeShared(link);
    expect(shared.name).toBe(deck.name);
    expect(text(shared)).toEqual(text(deck));
  });
  it("keeps progress in backups but gives imported decks new ids", () => {
    deck.cards[0]!.level = 3;
    const [read] = readFile(writeLibrary([deck]), "backup.json");
    expect(read!.cards[0]!.level).toBe(3);
    expect(read!.id).not.toBe(deck.id);
    expect(read!.cards[0]!.id).not.toBe(deck.cards[0]!.id);
  });
  it("repairs out-of-range progress and drops malformed cards", () => {
    const cards = [{ question: "q", answer: "a", level: 99, seen: 1, correct: 5 }, { question: 5, answer: "a" }, null, { question: " ", answer: "a" }];
    const [read] = readFile(JSON.stringify(cards), "x.json");
    expect(read!.cards).toHaveLength(1);
    expect(read!.cards[0]).toMatchObject({ level: MAX_LEVEL, seen: 1, correct: 1 });
  });
  it("explains unusable files and links", async () => {
    expect(() => readFile("nope", "x")).toThrow("isn't JSON");
    expect(() => readFile("[]", "x")).toThrow("No cards");
    expect(() => readFile("null", "x")).toThrow("No cards");
    await expect(decodeShared("not-a-deck")).rejects.toThrow();
    await expect(decodeShared("%%%")).rejects.toThrow();
  });
  it("reads pasted lines", () => {
    expect(readPastedCards("q1\ta - b\r\nq2 - a2 - more\n\nno separator\n - x")).toEqual({
      cards: [{ question: "q1", answer: "a - b" }, { question: "q2", answer: "a2 - more" }],
      skipped: 2,
    });
  });
});
