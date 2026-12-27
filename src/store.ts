import { useSyncExternalStore } from "react";
import { readLibrary, writeLibrary } from "./engine/transfer";
import { newProgress, type Card, type Deck, type Progress } from "./engine/types";

/** The library of decks, saved in this browser after every change. */

const KEY = "flashcards.library";

interface State {
  decks: Deck[];
  /** False when the browser refused to save, for example because storage is full. */
  saved: boolean;
}

function load(): State {
  let text: string | null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    return { decks: [], saved: false };
  }
  if (!text) return { decks: [], saved: true };
  try {
    return { decks: readLibrary(text), saved: true };
  } catch {
    // Keep unreadable data under another key rather than overwrite it.
    try {
      localStorage.setItem(`${KEY}.unreadable`, text);
    } catch {
      return { decks: [], saved: false };
    }
    return { decks: [], saved: true };
  }
}

let state = load();
const listeners = new Set<() => void>();

function publish(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function update(change: (decks: Deck[]) => Deck[]) {
  const decks = change(state.decks);
  let saved = true;
  try {
    localStorage.setItem(KEY, writeLibrary(decks));
  } catch {
    saved = false;
  }
  publish({ decks, saved });
}

// Pick up changes made in another tab, so neither tab overwrites the other.
window.addEventListener("storage", (event) => {
  if (event.key === KEY || event.key === null) publish(load());
});

export function useLibrary(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** Counts from the oldest deck, so adding decks leaves the others alone. A deck not in the library counts as the next one. */
export const deckNumber = (deckId: string) => state.decks.length - state.decks.findIndex((deck) => deck.id === deckId);

const updateDeck = (deckId: string, change: (deck: Deck) => Deck) =>
  update((decks) => decks.map((deck) => (deck.id === deckId ? change(deck) : deck)));

const updateCards = (deckId: string, change: (cards: Card[]) => Card[]) =>
  updateDeck(deckId, (deck) => ({ ...deck, cards: change(deck.cards) }));

const updateCard = (deckId: string, cardId: string, change: Partial<Card>) =>
  updateCards(deckId, (cards) => cards.map((card) => (card.id === cardId ? { ...card, ...change } : card)));

export const library = {
  addDecks: (decks: Deck[], at = 0) => update((all) => all.toSpliced(at, 0, ...decks)),
  renameDeck: (deckId: string, name: string) => updateDeck(deckId, (deck) => ({ ...deck, name })),
  /** Removes a deck and returns a function that puts it back. */
  removeDeck(deckId: string): () => void {
    const at = state.decks.findIndex((deck) => deck.id === deckId);
    const deck = state.decks[at]!;
    update((decks) => decks.filter((other) => other.id !== deckId));
    return () => library.addDecks([deck], at);
  },
  /** Clears what a deck remembers and returns a function that restores it. */
  resetProgress(deckId: string): () => void {
    const before = new Map(
      state.decks
        .find((deck) => deck.id === deckId)!
        .cards.map(({ id, level, seen, correct }) => [id, { level, seen, correct }]),
    );
    updateCards(deckId, (cards) => cards.map((card) => ({ ...card, ...newProgress() })));
    return () => updateCards(deckId, (cards) => cards.map((card) => ({ ...card, ...before.get(card.id) })));
  },

  addCards: (deckId: string, added: Card[], at?: number) =>
    updateCards(deckId, (cards) => cards.toSpliced(at ?? cards.length, 0, ...added)),
  editCard: (deckId: string, cardId: string, question: string, answer: string) =>
    updateCard(deckId, cardId, { question, answer }),
  setProgress: (deckId: string, cardId: string, progress: Progress) => updateCard(deckId, cardId, progress),
  moveCard: (deckId: string, from: number, to: number) =>
    updateCards(deckId, (cards) => {
      const card = cards[from];
      return card && to >= 0 && to < cards.length ? cards.toSpliced(from, 1).toSpliced(to, 0, card) : cards;
    }),
  removeCard(deckId: string, cardId: string): () => void {
    const cards = state.decks.find((deck) => deck.id === deckId)!.cards;
    const at = cards.findIndex((card) => card.id === cardId);
    const card = cards[at]!;
    updateCards(deckId, (all) => all.filter((other) => other.id !== cardId));
    return () => library.addCards(deckId, [card], at);
  },
};
