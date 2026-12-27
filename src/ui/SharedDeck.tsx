import { useEffect, useState } from "react";
import { decodeShared } from "../engine/transfer";
import type { Deck } from "../engine/types";
import { library } from "../store";
import { go, Page, plural, showAnswer, tint } from "./common";

export function SharedDeck({ payload }: { payload: string }) {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    decodeShared(payload).then(
      (result) => current && setDeck(result),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [payload]);

  if (failed) {
    return (
      <Page title="Link not working">
        <div className="message">
          <h1>This link doesn't work</h1>
          <p>Part of it may have been cut off. Ask for the link again, or for the deck as a file.</p>
          <a className="button primary" href="#/">Go to your decks</a>
        </div>
      </Page>
    );
  }
  if (!deck) return <Page title="Shared deck"><div className="message"><h1>Opening shared deck…</h1></div></Page>;
  return (
    <Page title={deck.name}>
      <div className="split">
        <aside>
          <div className={`chip cover ${tint(deck)}`}>
            <div className="top"><h1>{deck.name}</h1></div>
            <div className="label">
              <p>Someone shared a deck with you</p>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  library.addDecks([deck]);
                  // Replace, so Back doesn't return here and add a second copy.
                  window.location.replace(`#/deck/${deck.id}`);
                }}
              >
                Add to my decks
              </button>
              <button type="button" onClick={() => go("/")}>No thanks</button>
            </div>
          </div>
        </aside>
        <div>
          <div className="list-head"><h2>{plural(deck.cards.length, "card")}</h2></div>
          <ul className="chips">
            {deck.cards.map((card, index) => (
              <li key={card.id} className={`chip ${tint(deck, index)}`}>
                <div className="top"><p className="question">{card.question}</p></div>
                <div className="label"><p className="answer">{showAnswer(card.answer)}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Page>
  );
}
