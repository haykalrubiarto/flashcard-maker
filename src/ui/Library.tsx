import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { makeDeck, readFile, writeLibrary } from "../engine/transfer";
import type { Deck } from "../engine/types";
import { library } from "../store";
import { go, notify, Page, plural, saveFile } from "./common";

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

function Welcome() {
  return (
    <Page
      title="Flashcard Maker"
      band={
        <div className="welcome">
          <div>
            <p className="brand">Flashcard Maker</p>
            <h1>The cards you get wrong come back</h1>
            <p>Make a deck and practice it. You're asked every card, and any you get wrong come back at random until you get them right.</p>
            <NewDeck />
            <div className="row">
              <button type="button" onClick={() => openDeck(makeDeck("Sample deck", SAMPLE))}>Try the sample deck</button>
              <OpenFile />
            </div>
            <p className="small">No account needed. Decks are saved in this browser.</p>
          </div>
          <div className="stack" aria-hidden="true">
            <div className="index-card" />
            <div className="index-card" />
            <div className="index-card">
              <p className="card-head">Question</p>
              <p className="question">What's the powerhouse of the cell?</p>
              <p className="given">Mitochondria</p>
            </div>
          </div>
        </div>
      }
    />
  );
}

export function Library({ decks }: { decks: Deck[] }) {
  if (decks.length === 0) return <Welcome />;
  return (
    <Page
      title="Flashcard Maker"
      band={
        <div className="library-head">
          <h1>Your decks</h1>
          <NewDeck />
        </div>
      }
    >
      <ul className="decks">
        {decks.map((deck) => {
          const raised = deck.cards.filter((card) => card.level > 0).length;
          return (
            <li key={deck.id} className="index-card">
              <p className="card-head">{plural(deck.cards.length, "card")}</p>
              <h2><a href={`#/deck/${deck.id}`}>{deck.name}</a></h2>
              <p className="deck-foot">
                {raised > 0 && <mark>{raised} to practice</mark>}
                {deck.cards.length > 0 && <a className="button primary" href={`#/practice/${deck.id}`} aria-label={`Practice ${deck.name}`}>Practice</a>}
              </p>
            </li>
          );
        })}
      </ul>
      <footer className="page-foot">
        <p>Decks are saved in this browser only. Back them up to move them or keep them safe.</p>
        <div className="row">
          <button type="button" onClick={() => saveFile("Flashcard backup", writeLibrary(decks, 2))}>Back up all decks</button>
          <OpenFile />
        </div>
      </footer>
    </Page>
  );
}
