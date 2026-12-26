import { useRef, useState, type FormEvent } from "react";
import { encodeShared, readPastedCards, writeDeckFile } from "../engine/transfer";
import { newCard, type Card, type Deck } from "../engine/types";
import { library } from "../store";
import { ChanceBars, go, notify, Page, plural, saveFile, showAnswer } from "./common";
import { useAnswerStyle } from "./settings";

const LONG_LINK = 8000;

function DeckName({ deck }: { deck: Deck }) {
  const [name, setName] = useState(deck.name);
  const save = () => {
    const next = name.trim();
    if (!next) setName(deck.name);
    else if (next !== deck.name) library.renameDeck(deck.id, next);
  };
  return (
    <h1>
      <input
        className="deck-name"
        aria-label="Deck name"
        value={name}
        maxLength={120}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
    </h1>
  );
}

function StartPractice({ deck }: { deck: Deck }) {
  const [chosen, choose] = useAnswerStyle();
  return (
    <form
      className="start"
      onSubmit={(event) => {
        event.preventDefault();
        go(`/practice/${deck.id}`);
      }}
    >
      <fieldset className="choice">
        <legend>How to answer</legend>
        {(["type", "flip"] as const).map((style) => (
          <label key={style}>
            <input type="radio" name="style" checked={chosen === style} onChange={() => choose(style)} />
            <span>{style === "type" ? "Type it" : "Flip the card"}</span>
          </label>
        ))}
      </fieldset>
      <button className="primary big">Practice</button>
    </form>
  );
}

function AddCard({ deckId }: { deckId: string }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const first = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    library.addCards(deckId, [newCard({ question: question.trim(), answer: answer.trim() })]);
    setQuestion("");
    setAnswer("");
    first.current!.focus();
  };
  return (
    <form className="add-card" onSubmit={submit}>
      <label>
        Question
        <input ref={first} id="new-question" value={question} onChange={(e) => setQuestion(e.target.value)} required autoComplete="off" />
      </label>
      <label>
        Answer
        <input id="new-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} required autoComplete="off" aria-describedby="answer-hint" />
      </label>
      <button className="primary">Add card</button>
      <p id="answer-hint" className="small">More than one right answer? Separate them with a bar: USA | United States</p>
    </form>
  );
}

function PasteCards({ deckId }: { deckId: string }) {
  const [text, setText] = useState("");
  const { cards, skipped } = readPastedCards(text);
  return (
    <details className="paste">
      <summary>Paste a list of cards</summary>
      <label htmlFor="paste">
        One card per line, with a tab or “ - ” between question and answer. Copying two columns from a spreadsheet works.
      </label>
      <textarea id="paste" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Capital of France - Paris\nCapital of Japan - Tokyo"} />
      <div className="row">
        <button
          type="button"
          disabled={cards.length === 0}
          onClick={() => {
            library.addCards(deckId, cards.map((card) => newCard(card)));
            notify(`Added ${plural(cards.length, "card")}.`);
            setText("");
          }}
        >
          Add {cards.length > 0 ? plural(cards.length, "card") : "cards"}
        </button>
        {skipped > 0 && <span className="problem">{plural(skipped, "line")} without both a question and an answer will be left out.</span>}
      </div>
    </details>
  );
}

function CardRow({ card, deckId, index, count, movable }: { card: Card; deckId: string; index: number; count: number; movable: boolean }) {
  const [editing, setEditing] = useState(false);
  const [dropping, setDropping] = useState(false);

  if (editing) {
    const save = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const question = String(data.get("question")).trim();
      const answer = String(data.get("answer")).trim();
      if (!question || !answer) return;
      library.editCard(deckId, card.id, question, answer);
      setEditing(false);
    };
    return (
      <li>
        <form className="edit-card" onSubmit={save} onKeyDown={(e) => e.key === "Escape" && setEditing(false)}>
          <label>Question<input name="question" defaultValue={card.question} required autoFocus autoComplete="off" /></label>
          <label>Answer<input name="answer" defaultValue={card.answer} required autoComplete="off" /></label>
          <div className="row">
            <button className="primary">Save</button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      className={dropping ? "card-row dropping" : "card-row"}
      onDragOver={(e) => {
        if (!movable || !e.dataTransfer.types.includes("application/x-card")) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={() => setDropping(false)}
      onDrop={(e) => {
        setDropping(false);
        const from = e.dataTransfer.getData("application/x-card");
        if (!movable || from === "") return;
        e.preventDefault();
        library.moveCard(deckId, Number(from), index);
      }}
    >
      {movable && (
        <span
          className="handle"
          draggable
          aria-hidden="true"
          title="Drag to move"
          onDragStart={(e) => {
            e.dataTransfer.setData("application/x-card", String(index));
            e.dataTransfer.effectAllowed = "move";
          }}
        >
          <svg viewBox="0 0 10 16"><path d="M2 2h.01M8 2h.01M2 8h.01M8 8h.01M2 14h.01M8 14h.01" /></svg>
        </span>
      )}
      <div className="card-text">
        <p>{card.question}</p>
        <p className="answer">{showAnswer(card.answer)}</p>
      </div>
      <p className="standing">
        {card.level > 0 && <mark>Needs practice</mark>}
        <span>{card.seen > 0 ? `${card.correct} of ${card.seen} right` : "Not practiced"}</span>
      </p>
      <div className="card-actions">
        {movable && (
          <>
            <button type="button" className="icon" disabled={index === 0} onClick={() => library.moveCard(deckId, index, index - 1)} aria-label={`Move up: ${card.question}`}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5" /></svg>
            </button>
            <button type="button" className="icon" disabled={index === count - 1} onClick={() => library.moveCard(deckId, index, index + 1)} aria-label={`Move down: ${card.question}`}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg>
            </button>
          </>
        )}
        <button type="button" onClick={() => setEditing(true)} aria-label={`Edit: ${card.question}`}>Edit</button>
        <button type="button" onClick={() => notify("Card deleted.", library.removeCard(deckId, card.id))} aria-label={`Delete: ${card.question}`}>Delete</button>
      </div>
    </li>
  );
}

function DeckActions({ deck }: { deck: Deck }) {
  const [link, setLink] = useState("");
  const share = async () => {
    const url = `${window.location.href.split("#")[0]}#/shared/${await encodeShared(deck)}`;
    try {
      await navigator.clipboard.writeText(url);
      setLink("");
      notify(
        url.length > LONG_LINK
          ? "Link copied. It's very long, so some apps may cut it off. Saving a file is safer."
          : "Link copied. Anyone who opens it can add their own copy.",
      );
    } catch {
      setLink(url);
    }
  };
  return (
    <footer className="page-foot">
      <div className="row">
        {deck.cards.length > 0 && (
          <>
            <button type="button" onClick={share}>Copy share link</button>
            <button type="button" onClick={() => saveFile(deck.name, writeDeckFile(deck))}>Save to file</button>
          </>
        )}
        {deck.cards.some((card) => card.seen > 0) && (
          <button type="button" onClick={() => notify("Progress reset.", library.resetProgress(deck.id))}>Reset progress</button>
        )}
        <button
          type="button"
          className="danger"
          onClick={() => {
            notify(`Deleted “${deck.name}”.`, library.removeDeck(deck.id));
            go("/");
          }}
        >
          Delete deck
        </button>
      </div>
      {link && (
        <label>
          Copy this link to share the deck
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </footer>
  );
}

export function DeckPage({ deck }: { deck: Deck }) {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const shown = deck.cards
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => !wanted || `${card.question}\n${card.answer}`.toLowerCase().includes(wanted));
  return (
    <Page
      title={deck.name}
      band={
        <>
          <a className="back" href="#/">All decks</a>
          <DeckName key={deck.name} deck={deck} />
          {deck.cards.length > 0 && <StartPractice deck={deck} />}
          {deck.cards.some((card) => card.seen > 0) && <ChanceBars cards={deck.cards} />}
        </>
      }
    >
      <section>
        <h2>Add a card</h2>
        <AddCard deckId={deck.id} />
        <PasteCards deckId={deck.id} />
      </section>
      {deck.cards.length > 0 && (
        <section>
          <div className="list-head">
            <h2>{plural(deck.cards.length, "card")}</h2>
            {deck.cards.length > 5 && (
              <input type="search" id="search" aria-label="Search cards" placeholder="Search cards" value={search} onChange={(e) => setSearch(e.target.value)} />
            )}
          </div>
          <ul className="cards">
            {shown.map(({ card, index }) => (
              <CardRow key={card.id} card={card} deckId={deck.id} index={index} count={deck.cards.length} movable={!wanted && deck.cards.length > 1} />
            ))}
          </ul>
          {shown.length === 0 && <p>No cards match “{search.trim()}”.</p>}
        </section>
      )}
      <DeckActions deck={deck} />
    </Page>
  );
}
