import { MAX_LEVEL, MIN_LEVEL } from "./scheduler.ts";
import { newCard, newId, type CardText, type Deck, type Progress } from "./types.ts";

/** Reading and writing decks: saved data, files, pasted text and share links. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;

function readProgress(value: Record<string, unknown>): Progress {
  const level = typeof value.level === "number" && Number.isFinite(value.level) ? Math.round(value.level) : 0;
  const seen = count(value.seen);
  return {
    level: Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level)),
    seen,
    correct: Math.min(seen, count(value.correct)),
  };
}

function readCardText(value: unknown): CardText | null {
  if (!isRecord(value) || typeof value.question !== "string" || typeof value.answer !== "string") return null;
  const question = value.question.trim();
  const answer = value.answer.trim();
  return question && answer ? { question, answer } : null;
}

function readCards(values: unknown, keepIds: boolean) {
  if (!Array.isArray(values)) return [];
  return values.flatMap((value) => {
    const text = readCardText(value);
    if (!text) return [];
    const card = newCard(text, readProgress(value));
    if (keepIds && typeof value.id === "string") card.id = value.id;
    return [card];
  });
}

export const makeDeck = (name: string, cards: CardText[] = []): Deck => ({
  id: newId(),
  name: name.trim() || "Untitled deck",
  cards: cards.map((card) => newCard(card)),
});

function readDecks(values: unknown[], keepIds: boolean): Deck[] {
  return values.filter(isRecord).map((value) => {
    const deck = makeDeck(typeof value.name === "string" ? value.name : "");
    if (keepIds && typeof value.id === "string") deck.id = value.id;
    deck.cards = readCards(value.cards, keepIds);
    return deck;
  });
}

/** Reads this browser's saved library, keeping ids so open links still work. */
export function readLibrary(text: string): Deck[] {
  const value: unknown = JSON.parse(text);
  if (!isRecord(value) || !Array.isArray(value.decks)) throw new Error("Not a saved library");
  return readDecks(value.decks, true);
}

export const writeLibrary = (decks: Deck[], indent?: number) =>
  JSON.stringify({ version: 1, decks }, null, indent);

/** The same array of question/answer objects the Java app reads and writes. */
export const writeDeckFile = (deck: Deck) =>
  JSON.stringify(deck.cards.map(({ question, answer }) => ({ question, answer })), null, 4);

/** Reads a deck file (Java app or website) or a full backup, as new decks. */
export function readFile(text: string, fileName: string): Deck[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("That file isn't JSON. Choose a deck saved from Flashcard Maker.");
  }
  const source = Array.isArray(value)
    ? [{ name: fileName.replace(/\.json$/i, ""), cards: value }]
    : isRecord(value) && Array.isArray(value.decks)
      ? value.decks
      : [];
  const decks = readDecks(source, false).filter((deck) => deck.cards.length > 0);
  if (decks.length === 0) throw new Error("No cards found in that file.");
  return decks;
}

/** One card per line: question, then a tab or " - ", then the answer. */
export function readPastedCards(text: string): { cards: CardText[]; skipped: number } {
  const cards: CardText[] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const separator = line.includes("\t") ? "\t" : " - ";
    const at = line.indexOf(separator);
    const question = at < 0 ? "" : line.slice(0, at).trim();
    const answer = at < 0 ? "" : line.slice(at + separator.length).trim();
    if (question && answer) cards.push({ question, answer });
    else skipped++;
  }
  return { cards, skipped };
}

const MAX_SHARED_BYTES = 2_000_000;

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  transform: CompressionStream | DecompressionStream,
  limit = Infinity,
): Promise<Uint8Array> {
  const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error("Shared deck is too large");
    }
    chunks.push(value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/** Packs a deck, without progress, into URL-safe text. */
export async function encodeShared(deck: Deck): Promise<string> {
  const json = JSON.stringify([deck.name, deck.cards.map((card) => [card.question, card.answer])]);
  const packed = await pipe(new TextEncoder().encode(json), new CompressionStream("deflate-raw"));
  let binary = "";
  for (const byte of packed) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function decodeShared(payload: string): Promise<Deck> {
  const binary = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
  const packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const json = await pipe(packed, new DecompressionStream("deflate-raw"), MAX_SHARED_BYTES);
  const value: unknown = JSON.parse(new TextDecoder().decode(json));
  if (!Array.isArray(value) || typeof value[0] !== "string" || !Array.isArray(value[1])) {
    throw new Error("Not a shared deck");
  }
  const cards = value[1].flatMap((pair: unknown) => {
    const text = Array.isArray(pair) ? readCardText({ question: pair[0], answer: pair[1] }) : null;
    return text ? [text] : [];
  });
  if (cards.length === 0) throw new Error("Shared deck has no cards");
  return makeDeck(value[0], cards);
}
