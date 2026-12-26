import { useEffect, useState } from "react";
import { decodeShared } from "../engine/transfer";
import type { Deck } from "../engine/types";
import { library } from "../store";
import { go, Page, plural, showAnswer } from "./common";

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
      <Page
        title="Link not working"
        band={
          <>
            <h1>This link doesn't work</h1>
            <p>Part of it may have been cut off. Ask for the link again, or for the deck as a file.</p>
            <a className="button primary" href="#/">Go to your decks</a>
          </>
        }
      />
    );
  }
  if (!deck) return <Page title="Shared deck" band={<h1>Opening shared deck…</h1>} />;
  return (
    <Page
      title={deck.name}
      band={
        <>
          <p>Someone shared a deck with you</p>
          <h1>{deck.name}</h1>
          <div className="row">
            <button
              type="button"
              className="primary big"
              onClick={() => {
                library.addDecks([deck]);
                // Replace, so Back doesn't return here and add a second copy.
                window.location.replace(`#/deck/${deck.id}`);
              }}
            >
              Add to my decks
            </button>
            <button type="button" className="big" onClick={() => go("/")}>No thanks</button>
          </div>
        </>
      }
    >
      <section>
        <h2>{plural(deck.cards.length, "card")}</h2>
        <ul className="cards">
          {deck.cards.map((card) => (
            <li key={card.id} className="card-row">
              <div className="card-text">
                <p>{card.question}</p>
                <p className="answer">{showAnswer(card.answer)}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
