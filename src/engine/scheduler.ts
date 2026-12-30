import { FenwickTree } from "./fenwick.ts";

/**
 * Chooses which card to ask next.
 *
 * This is the original Quiz.java idea (every card has a chance of being drawn,
 * and a wrong answer doubles it) with these changes:
 *
 *  - A card leaves the draw once it is answered correctly, so a session asks
 *    every card and ends when there are none left.
 *  - A right answer halves the chance instead of resetting it, so cards that
 *    have been difficult still come up early next time.
 *  - A card that was just asked rests for a few questions, so you recall the
 *    answer rather than repeat what you just read.
 *  - Draws and updates are O(log n) rather than O(n), and chances are capped, so
 *    they cannot overflow.
 *
 * A card's chance is stored as a level: chance = 2^level, and 0 is a new card.
 */
export const MIN_LEVEL = -2;
export const MAX_LEVEL = 5;
const MAX_REST = 3;

export function nextLevel(level: number, correct: boolean): number {
  // A miss always lifts a card above normal, even one that was well known.
  return correct ? Math.max(MIN_LEVEL, level - 1) : Math.min(MAX_LEVEL, Math.max(level, 0) + 1);
}

/** Integer draw weight. Scaled so the lowest level weighs 1. */
export function weightOf(level: number): number {
  return 2 ** (level - MIN_LEVEL);
}

/** How many questions a card sits out after being asked. */
export function restLength(cardCount: number): number {
  return Math.min(MAX_REST, Math.floor(cardCount / 2));
}

export class Scheduler {
  private readonly levels: number[];
  private readonly tree: FenwickTree;
  private readonly removed = new Set<number>();
  private readonly resting: number[] = [];
  private readonly rest: number;
  private readonly random: () => number;

  constructor(levels: readonly number[], random: () => number = Math.random) {
    if (levels.length === 0) throw new Error("Cannot schedule an empty deck");
    this.levels = [...levels];
    this.tree = new FenwickTree(levels.map(weightOf));
    this.rest = restLength(levels.length);
    this.random = random;
  }

  /** Draws a card and starts its rest. */
  next(): number {
    if (this.removed.size === this.levels.length) throw new Error("No cards left to draw");
    // With only a few cards left they may all be resting. Wake the longest-rested.
    while (this.tree.total === 0) this.wakeOldest();
    const index = this.tree.find(Math.floor(this.random() * this.tree.total));
    if (this.rest > 0) {
      this.resting.push(index);
      this.reweigh(index);
      if (this.resting.length > this.rest) this.wakeOldest();
    }
    return index;
  }

  /** Records a card's new level and whether it should be asked again. */
  update(index: number, level: number, askAgain: boolean): void {
    this.levels[index] = level;
    if (askAgain) this.removed.delete(index);
    else this.removed.add(index);
    this.reweigh(index);
  }

  private wakeOldest(): void {
    this.reweigh(this.resting.shift()!);
  }

  private reweigh(index: number): void {
    const out = this.removed.has(index) || this.resting.includes(index);
    this.tree.set(index, out ? 0 : weightOf(this.levels[index]!));
  }
}
