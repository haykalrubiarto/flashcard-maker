import { useState } from "react";
import { encodeShared, readPastedCards, writeDeckFile } from "../engine/transfer";
import { newCard, type Card, type Deck } from "../engine/types";
import { library } from "../store";
import { CardForm } from "./CardForm";
import { BackLink, ChanceBars, countStandings, go, Icon, notify, Page, plural, saveFile, showAnswer, standing, tint } from "./common";
import { useAnswerStyle } from "./settings";

const LONG_LINK = 8000;

function DeckName({ deck }: { deck: Deck }) {
  const [name, setName] = useState(deck.name);
  const save = () => {
    const next = name.replace(/\s+/g, " ").trim();
    if (!next) setName(deck.name);
    else if (next !== deck.name) library.renameDeck(deck.id, next);
  };
  return (
    <h1>
      <textarea
        className="deck-name"
        rows={2}
        aria-label="Deck name"
        value={name}
        maxLength={120}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          e.currentTarget.blur();
        }}
      />
    </h1>
  );
}

function StartPractice({ deck }: { deck: Deck }) {
  const [chosen, choose] = useAnswerStyle();
  return (
    <form
      className="start label"
      onSubmit={(event) => {
        event.preventDefault();
        go(`/practice/${deck.id}`);
      }}
    >
      <fieldset className="choice">
        <legend>How to answer</legend>
        <div>
          {(["type", "flip"] as const).map((style) => (
            <label key={style}>
              <input type="radio" name="style" checked={chosen === style} onChange={() => choose(style)} />
              <span>{style === "type" ? "Type it" : "Flip the card"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="primary">Practice</button>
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
          className="primary"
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

const STANDING = { right: "Known", again: "Needs practice", new: "Not practiced" };

function CardChip({ card, deck, index, movable }: { card: Card; deck: Deck; index: number; movable: boolean }) {
  const [editing, setEditing] = useState(false);
  const [dropping, setDropping] = useState(false);
  const colour = tint(deck, index);

  if (editing) {
    return (
      <li>
        <CardForm
          tint={colour}
          start={card}
          onCancel={() => setEditing(false)}
          onSave={({ question, answer }) => {
            library.editCard(deck.id, card.id, question, answer);
            setEditing(false);
          }}
        >
          <div className="row">
            <button className="primary">Save</button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </CardForm>
      </li>
    );
  }

  const now = standing(card);
  return (
    <li
      className={`chip ${colour}${dropping ? " dropping" : ""}`}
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
        library.moveCard(deck.id, Number(from), index);
      }}
    >
      <div
        className="top"
        draggable={movable}
        title={movable ? "Drag to move" : undefined}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/x-card", String(index));
          e.dataTransfer.effectAllowed = "move";
        }}
      >
        <p className="question">{card.question}</p>
      </div>
      <div className="label">
        <p className="answer">{showAnswer(card.answer)}</p>
        <p className={`standing ${now}`}>
          {now !== "new" && <Icon name={now} />}
          {STANDING[now]}
          {card.seen > 0 && <span>{card.correct} of {card.seen} right</span>}
        </p>
        <div className="tools">
          <button type="button" onClick={() => setEditing(true)} aria-label={`Edit: ${card.question}`} title="Edit"><Icon name="edit" /></button>
          {movable && (
            <>
              <button type="button" disabled={index === 0} onClick={() => library.moveCard(deck.id, index, index - 1)} aria-label={`Move earlier: ${card.question}`} title="Move earlier"><Icon name="earlier" /></button>
              <button type="button" disabled={index === deck.cards.length - 1} onClick={() => library.moveCard(deck.id, index, index + 1)} aria-label={`Move later: ${card.question}`} title="Move later"><Icon name="later" /></button>
            </>
          )}
          <button type="button" onClick={() => notify("Card deleted.", library.removeCard(deck.id, card.id))} aria-label={`Delete: ${card.question}`} title="Delete"><Icon name="delete" /></button>
        </div>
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
    <footer className="foot">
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
  const count = countStandings(deck.cards.map(standing));
  return (
    <Page title={deck.name} back={<BackLink to="/">All decks</BackLink>}>
      <div className="split">
        <aside>
          <div className={`chip cover ${tint(deck)}`}>
            <div className="top"><DeckName key={deck.name} deck={deck} /></div>
            {deck.cards.length > 0 ? <StartPractice deck={deck} /> : <p className="label">Add a card and you can start practicing.</p>}
          </div>
          {deck.cards.some((card) => card.seen > 0) && (
            <section className="known">
              <h2>{count.right} of {plural(deck.cards.length, "card")} known</h2>
              <p>{count.again} {count.again === 1 ? "needs" : "need"} practice, {count.new} not practiced yet</p>
              <ChanceBars deck={deck} />
            </section>
          )}
        </aside>
        <div>
          <div className="list-head">
            <h2>{deck.cards.length > 0 ? plural(deck.cards.length, "card") : "Write your first card"}</h2>
            {deck.cards.length > 5 && (
              <input type="search" id="search" aria-label="Search cards" placeholder="Search cards" value={search} onChange={(e) => setSearch(e.target.value)} />
            )}
          </div>
          <PasteCards deckId={deck.id} />
          <ul className="chips">
            {/* Hidden, not removed, so searching doesn't lose a half-written card. */}
            <li className="adder" hidden={!!wanted}>
              <CardForm tint={tint(deck, deck.cards.length)} onSave={(text) => library.addCards(deck.id, [newCard(text)])}>
                <button className="primary">Add card</button>
                <p className="hint">More than one right answer? Separate them with a bar: USA | United States</p>
              </CardForm>
            </li>
            {shown.map(({ card, index }) => (
              <CardChip key={card.id} card={card} deck={deck} index={index} movable={!wanted && deck.cards.length > 1} />
            ))}
          </ul>
          {shown.length === 0 && wanted && <p>No cards match “{search.trim()}”.</p>}
          <DeckActions deck={deck} />
        </div>
      </div>
    </Page>
  );
}
