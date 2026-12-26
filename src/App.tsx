import { useState } from "react";
import { useLibrary } from "./store";
import { Notice, Page, useRoute } from "./ui/common";
import { DeckPage } from "./ui/DeckPage";
import { Library } from "./ui/Library";
import { Practice } from "./ui/Practice";
import { SharedDeck } from "./ui/SharedDeck";

function Screen() {
  const { decks } = useLibrary();
  const [run, setRun] = useState(0);
  const [page, id] = useRoute().split("/");

  if (!page) return <Library decks={decks} />;
  if (page === "shared" && id) return <SharedDeck key={id} payload={id} />;
  const deck = decks.find((candidate) => candidate.id === id);
  if (deck && page === "practice" && deck.cards.length > 0) {
    return <Practice key={`${deck.id}-${run}`} deck={deck} onRestart={() => setRun(run + 1)} />;
  }
  if (deck) return <DeckPage key={deck.id} deck={deck} />;
  return (
    <Page
      title="Deck not found"
      band={
        <>
          <h1>That deck isn't in this browser</h1>
          <p>It may have been deleted, or made on another device.</p>
          <a className="button primary" href="#/">Go to your decks</a>
        </>
      }
    />
  );
}

export function App() {
  const { saved } = useLibrary();
  return (
    <>
      {!saved && (
        <p className="unsaved" role="alert">
          This browser isn't saving your changes. Its storage may be full or turned off. Save your decks to a file before closing this page.
        </p>
      )}
      <Screen />
      <Notice />
    </>
  );
}
