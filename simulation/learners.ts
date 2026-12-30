import type { Student } from "./simulate.ts";

/** Reads decks.csv, one student per deck. Its words are already sorted hardest first. */
export function readLearners(csv: string, hard: number): Student[] {
  const decks = new Map<string, number[]>();
  for (const line of csv.trim().split("\n").slice(1)) {
    const [deck, seen, correct] = line.split(",");
    if (!decks.has(deck!)) decks.set(deck!, []);
    decks.get(deck!)!.push(Number(correct) / Number(seen));
  }
  return [...decks.values()].map((accuracy) => ({ accuracy, hard }));
}
