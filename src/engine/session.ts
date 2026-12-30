import { nextLevel, Scheduler } from "./scheduler.ts";
import type { Card, Progress } from "./types.ts";

/**
 * One practice run. Every card is asked, wrong ones go back in at random, and
 * the run is finished once each card has been answered correctly.
 */
export class PracticeSession {
  readonly cards: Card[];
  attempts = 0;
  current: Card;
  private readonly scheduler: Scheduler;
  private readonly indexById: Map<string, number>;
  private readonly done = new Set<string>();
  private readonly misses = new Map<string, number>();
  private last: { before: Progress; correct: boolean } | null = null;

  constructor(cards: readonly Card[], random?: () => number) {
    this.cards = cards.map((card) => ({ ...card }));
    this.indexById = new Map(cards.map((card, i) => [card.id, i]));
    this.scheduler = new Scheduler(cards.map((card) => card.level), random);
    this.current = this.cards[this.scheduler.next()]!;
  }

  get finished(): boolean {
    return this.done.size === this.cards.length;
  }

  /** How many cards are answered correctly, waiting to come back, and not asked yet. */
  get progress(): { right: number; comingBack: number; notAsked: number } {
    const right = this.done.size;
    const comingBack = this.missed().filter(({ card }) => !this.done.has(card.id)).length;
    return { right, comingBack, notAsked: this.cards.length - right - comingBack };
  }

  /** Where a card stands in this run. */
  standing(card: Card): "right" | "again" | "new" {
    if (this.done.has(card.id)) return "right";
    return this.misses.get(card.id) ? "again" : "new";
  }

  /** Moves to the next card. Only valid while the run is unfinished. */
  advance(): Card {
    this.last = null;
    this.current = this.cards[this.scheduler.next()]!;
    return this.current;
  }

  /**
   * Records the result for the current card and returns its new progress.
   * Calling it again before advance() replaces the earlier result, which is how
   * someone corrects a grade they disagree with.
   */
  grade(correct: boolean): Progress {
    const card = this.current;
    if (this.last) {
      Object.assign(card, this.last.before);
      this.attempts--;
      if (!this.last.correct) this.misses.set(card.id, this.misses.get(card.id)! - 1);
    }
    const before: Progress = { level: card.level, seen: card.seen, correct: card.correct };
    const after: Progress = {
      level: nextLevel(card.level, correct),
      seen: card.seen + 1,
      correct: card.correct + (correct ? 1 : 0),
    };
    this.last = { before, correct };
    Object.assign(card, after);
    this.attempts++;
    if (!correct) this.misses.set(card.id, (this.misses.get(card.id) ?? 0) + 1);
    if (correct) this.done.add(card.id);
    else this.done.delete(card.id);
    this.scheduler.update(this.indexById.get(card.id)!, after.level, !correct);
    return after;
  }

  /** Cards missed in this run, most-missed first. */
  missed(): { card: Card; times: number }[] {
    return [...this.misses]
      .filter(([, times]) => times > 0)
      .map(([id, times]) => ({ card: this.cards[this.indexById.get(id)!]!, times }))
      .sort((a, b) => b.times - a.times);
  }
}
