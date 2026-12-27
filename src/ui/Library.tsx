import { useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from "react";
import { makeDeck, readFile, writeLibrary } from "../engine/transfer";
import type { Deck } from "../engine/types";
import { library } from "../store";
import { countStandings, go, Icon, notify, Page, plural, saveFile, showAnswer, standing, Strip, tint } from "./common";

const SAMPLE = [
  ["What's the powerhouse of the cell?", "Mitochondria"],
  ["What's the fastest land animal?", "Cheetah"],
  ["How many bones does an adult human have?", "206"],
  ["What is the capital of Canada?", "Ottawa"],
  ["What is the chemical symbol for gold?", "Au"],
  ["Which ocean is the largest?", "Pacific | Pacific Ocean"],
  ["Which planet is closest to the Sun?", "Mercury"],
  ["What gas do plants take in from the air?", "Carbon dioxide | CO2"],
].map(([question, answer]) => ({ question: question!, answer: answer! }));

function openDeck(deck: Deck) {
  library.addDecks([deck]);
  go(`/deck/${deck.id}`);
}

function NewDeck() {
  const [name, setName] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    openDeck(makeDeck(name));
  };
  return (
    <form className="new-deck" onSubmit={submit}>
      <label htmlFor="deck-name">Name a new deck</label>
      <div className="row">
        <input id="deck-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Biology 112" required maxLength={120} autoComplete="off" />
        <button className="primary">Create deck</button>
      </div>
    </form>
  );
}

function OpenFile() {
  const input = useRef<HTMLInputElement>(null);
  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const decks = readFile(await file.text(), file.name);
      library.addDecks(decks);
      notify(decks.length === 1 ? `Added “${decks[0]!.name}”.` : `Added ${decks.length} decks.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "That file couldn't be read.");
    }
  };
  return (
    <>
      <button type="button" onClick={() => input.current!.click()}>Open a file</button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={read} />
    </>
  );
}

/** The sample deck as a fan. Tap to flip the front card, tap again for the next one. */
function TryFan() {
  const [step, setStep] = useState(0);
  const at = Math.floor(step / 2) % SAMPLE.length;
  const flipped = step % 2 === 1;
  const card = SAMPLE[at]!;
  return (
    <div className="stage try">
      {[-3, 3, -2, 2, -1, 1].map((turn) => (
        <i key={turn} className={`chip ghost t${(at + turn + 7) % 7}`} style={{ "--turn": turn } as CSSProperties} />
      ))}
      <button type="button" key={at} className={`live flips${flipped ? " flipped" : ""}`} onClick={() => setStep(step + 1)}>
        <span className={`chip t${at % 7}`} aria-hidden={flipped}>
          <span className="top"><span className="question">{card.question}</span></span>
          <span className="label tap"><Icon name="flip" />Flip the card</span>
        </span>
        <span className={`chip back-face t${at % 7}`}>
          {flipped && (
            <>
              <span className="top"><span className="question">{showAnswer(card.answer)}</span></span>
              <span className="label tap"><Icon name="later" />Next card</span>
            </>
          )}
        </span>
      </button>
    </div>
  );
}

function Welcome() {
  return (
    <Page title="Flashcard Maker">
      <div className="welcome">
        <div>
          <h1>The cards you get wrong come back</h1>
          <p>Make a deck and practice it. You're asked every card, and any you get wrong come back at random until you get them right.</p>
          <NewDeck />
          <div className="row">
            <button type="button" onClick={() => openDeck(makeDeck("Sample deck", SAMPLE))}>Try the sample deck</button>
            <OpenFile />
          </div>
          <p className="hint">No account needed. Decks are saved in this browser.</p>
        </div>
        <TryFan />
      </div>
    </Page>
  );
}

function DeckTile({ deck }: { deck: Deck }) {
  const cards = deck.cards.map((card, index) => ({ id: card.id, tint: tint(deck, index), standing: standing(card) }));
  const count = countStandings(cards.map((card) => card.standing));
  return (
    <li className="deck">
      {deck.cards.length > 2 && <i className={`chip ghost ${tint(deck, 2)}`} />}
      {deck.cards.length > 1 && <i className={`chip ghost ${tint(deck, 1)}`} />}
      <div className={`chip ${tint(deck)}`}>
        <div className="top"><h2><a href={`#/deck/${deck.id}`}>{deck.name}</a></h2></div>
        <div className="label">
          <p>
            {plural(deck.cards.length, "card")}
            {count.again > 0 ? `, ${count.again} to practice` : count.right > 0 && `, ${count.right} known`}
          </p>
          <Strip cards={cards} />
          {deck.cards.length > 0
            ? <a className="button primary" href={`#/practice/${deck.id}`} aria-label={`Practice ${deck.name}`}>Practice</a>
            : <a className="button" href={`#/deck/${deck.id}`} aria-label={`Add cards to ${deck.name}`}>Add cards</a>}
        </div>
      </div>
    </li>
  );
}

export function Library({ decks }: { decks: Deck[] }) {
  if (decks.length === 0) return <Welcome />;
  return (
    <Page title="Flashcard Maker">
      <div className="library-head">
        <h1>Your decks</h1>
        <NewDeck />
      </div>
      <ul className="decks">
        {decks.map((deck) => <DeckTile key={deck.id} deck={deck} />)}
      </ul>
      <footer className="foot">
        <p>Decks are saved in this browser only. Back them up to move them or keep them safe.</p>
        <div className="row">
          <button type="button" onClick={() => saveFile("Flashcard backup", writeLibrary(decks, 2))}>Back up all decks</button>
          <OpenFile />
        </div>
      </footer>
    </Page>
  );
}
