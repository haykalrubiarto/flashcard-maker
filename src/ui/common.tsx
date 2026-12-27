import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Card, Deck } from "../engine/types";
import { deckNumber } from "../store";

/* Routes live in the address after "#", so any static host can serve the site. */

export const go = (path: string) => {
  window.location.hash = path;
};

export const useRoute = () =>
  useSyncExternalStore(
    (listener) => {
      window.addEventListener("hashchange", listener);
      return () => window.removeEventListener("hashchange", listener);
    },
    () => window.location.hash.replace(/^#\/?/, ""),
  );

/* One short message at a time, with an optional undo. */

interface Message {
  text: string;
  undo?: () => void;
}

let message: Message | null = null;
let timer = 0;
const listeners = new Set<() => void>();

export function notify(text: string, undo?: () => void) {
  setMessage({ text, undo });
  window.clearTimeout(timer);
  timer = window.setTimeout(() => setMessage(null), undo ? 10_000 : 5_000);
}

function setMessage(next: Message | null) {
  message = next;
  listeners.forEach((listener) => listener());
}

export function Notice() {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => message,
  );
  return (
    <div className="notice" role="status">
      {current && (
        <p>
          {current.text}
          {current.undo && (
            <button
              type="button"
              onClick={() => {
                current.undo!();
                setMessage(null);
              }}
            >
              Undo
            </button>
          )}
        </p>
      )}
    </div>
  );
}

/** Every page: a slim bar with the way back (and an optional action), then the content. */
export function Page({ title, back, action, children }: { title: string; back?: ReactNode; action?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    document.title = title === "Flashcard Maker" ? title : `${title} · Flashcard Maker`;
    window.scrollTo(0, 0);
  }, [title]);
  return (
    <div className="page">
      <header className="bar">
        {back ?? <a className="brand" href="#/"><Logo />Flashcard Maker</a>}
        {action}
      </header>
      <main>{children}</main>
    </div>
  );
}

const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect className="t3" x="11" y="6" width="13" height="20" rx="2" transform="rotate(20 17 34)" />
    <rect className="t1" x="10" y="6" width="13" height="20" rx="2" transform="rotate(2 17 34)" />
    <rect className="t0" x="9" y="6" width="13" height="20" rx="2" transform="rotate(-16 17 34)" />
  </svg>
);

export const BackLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <a className="back" href={`#${to}`}>
    <Icon name="back" />
    <span>{children}</span>
  </a>
);

/* Colour. Neighbouring decks start on different colours, and a deck's cards run on from there. */

export const tint = (deck: Deck, index = 0) => `t${(deckNumber(deck.id) * 3 + index + 4) % 7}`;

/* Icons share one 16px grid and stroke. */

const ICONS = {
  back: "M13 8H3m4-4L3 8l4 4",
  earlier: "M13 8H3m4-4L3 8l4 4",
  later: "M3 8h10M9 4l4 4-4 4",
  edit: "M3 13l.6-2.8L10.7 3l2.3 2.3-7.2 7.1L3 13z",
  delete: "M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5",
  right: "M3 8.5l3.2 3.5L13 4.5",
  wrong: "M4 4l8 8M12 4l-8 8",
  again: "M13 8a5 5 0 1 1-1.6-3.7M13 2.5v2.6h-2.6",
  flip: "M3 6.5A5.2 5.2 0 0 1 12.6 5M13 2.5V5.2h-2.7M13 9.5A5.2 5.2 0 0 1 3.4 11M3 13.5v-2.7h2.7",
};

export const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "USA | United States" is stored with bars and shown as "USA or United States". */
export const showAnswer = (answer: string) =>
  answer
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" or ") || answer;

export function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "deck"}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/* What is known. The same three states are drawn the same way everywhere. */

export type Standing = "right" | "again" | "new";

/** Where a card stands across sessions. */
export const standing = (card: Card): Standing => (card.level > 0 ? "again" : card.seen > 0 ? "right" : "new");

export const countStandings = (all: Standing[]) => ({
  right: all.filter((one) => one === "right").length,
  again: all.filter((one) => one === "again").length,
  new: all.filter((one) => one === "new").length,
});

const ORDER: Standing[] = ["right", "again", "new"];

/** One segment per card, grouped by standing. Long decks get one segment per group. */
export function Strip({ cards }: { cards: { id: string; tint: string; standing: Standing }[] }) {
  const counts = countStandings(cards.map((card) => card.standing));
  return (
    <div className="strip" aria-hidden="true">
      {ORDER.flatMap((group) =>
        cards.length > 60
          ? [<i key={group} className={`t0 ${group}`} style={{ flexGrow: counts[group] }} />]
          : cards.filter((card) => card.standing === group).map((card) => <i key={card.id} className={`${card.tint} ${group}`} />),
      )}
    </div>
  );
}

/** One bar per card. Its height is how likely that card is to be drawn next. */
export function ChanceBars({ deck }: { deck: Deck }) {
  const { cards } = deck;
  if (cards.length > 150) return null;
  const raised = cards.filter((card) => card.level > 0).length;
  return (
    <figure className="chance">
      <div role="img" aria-label={`${raised} of ${plural(cards.length, "card")} marked as needing practice`}>
        {cards.map((card, index) => (
          <i key={card.id} className={`${tint(deck, index)} ${standing(card)}`} style={{ height: `${((card.level + 3) / 8) * 100}%` }} />
        ))}
      </div>
      <figcaption>Each bar is a card. Taller bars tend to come up sooner.</figcaption>
    </figure>
  );
}
