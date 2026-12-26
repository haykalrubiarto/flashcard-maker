export interface Progress {
  /** Draw chance as a power of two; see scheduler.ts. */
  level: number;
  seen: number;
  correct: number;
}

export interface CardText {
  question: string;
  answer: string;
}

export interface Card extends CardText, Progress {
  id: string;
}

export interface Deck {
  id: string;
  name: string;
  cards: Card[];
}

export const newProgress = (): Progress => ({ level: 0, seen: 0, correct: 0 });

// crypto.randomUUID only exists on https and localhost, so build ids by hand.
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, "0")).join("");

export const newCard = ({ question, answer }: CardText, progress = newProgress()): Card => ({
  id: newId(),
  question,
  answer,
  ...progress,
});
