import { useState } from "react";

/** Whether to type answers or flip the card, remembered between visits. */
export type AnswerStyle = "type" | "flip";

const KEY = "flashcards.practice";

export function readAnswerStyle(): AnswerStyle {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}").style === "flip" ? "flip" : "type";
  } catch {
    return "type";
  }
}

export function useAnswerStyle() {
  const [style, set] = useState(readAnswerStyle);
  const change = (next: AnswerStyle) => {
    set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ style: next }));
    } catch {
      // The choice still applies until the page closes.
    }
  };
  return [style, change] as const;
}
