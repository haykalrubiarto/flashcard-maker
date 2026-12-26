import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Card } from "../engine/types";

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

export function Page({ title, band, children }: { title: string; band: ReactNode; children?: ReactNode }) {
  useEffect(() => {
    document.title = title === "Flashcard Maker" ? title : `${title} · Flashcard Maker`;
    window.scrollTo(0, 0);
  }, [title]);
  return (
    <>
      <header className={children ? "band" : "band full"}>
        <div className="wrap">{band}</div>
      </header>
      {children && <main className="wrap">{children}</main>}
    </>
  );
}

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

export const Tick = () => (
  <svg className="mark tick" viewBox="0 0 64 64" aria-hidden="true">
    <path pathLength="1" d="M8 36c6 5 10 11 14 18C30 34 42 18 58 8" />
  </svg>
);

export const Cross = () => (
  <svg className="mark cross" viewBox="0 0 64 64" aria-hidden="true">
    <path pathLength="1" d="M12 10c12 14 26 30 42 43" />
    <path pathLength="1" d="M52 9C40 24 24 40 10 54" />
  </svg>
);

/** One bar per card. Its height is how likely that card is to be drawn next. */
export function ChanceBars({ cards }: { cards: Card[] }) {
  if (cards.length > 150) return null;
  const raised = cards.filter((card) => card.level > 0).length;
  return (
    <figure className="chance">
      <div role="img" aria-label={`${raised} of ${plural(cards.length, "card")} marked as needing practice`}>
        {cards.map((card) => (
          <i
            key={card.id}
            className={card.level > 0 ? "raised" : undefined}
            style={{ height: `${((card.level + 3) / 8) * 100}%` }}
          />
        ))}
      </div>
      <figcaption>Each bar is a card. Taller bars tend to come up sooner.</figcaption>
    </figure>
  );
}
