import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import { checkAnswer } from "../engine/grading";
import { PracticeSession } from "../engine/session";
import type { Card, Deck } from "../engine/types";
import { library } from "../store";
import { BackLink, go, Icon, Page, plural, showAnswer, Strip, tint } from "./common";
import { readAnswerStyle } from "./settings";

/**
 * asking:   waiting for an answer
 * deciding: the answer is showing and the person says whether they had it
 * graded:   the result is recorded
 */
type Phase = "asking" | "deciding" | "graded" | "finished";

/** How far a card must be dragged sideways to count as an answer. */
const THROW = 110;
/** How many cards show on each side of the fan. */
const FAN = 3;

const vars = (values: Record<string, string | number>) => values as CSSProperties;

/** Long questions get smaller type; the sizes are in styles.css. */
const sizeOf = (text: string) => (text.length < 45 ? "short" : text.length < 100 ? "medium" : text.length < 220 ? "long" : "longest");

export function Practice({ deck, onRestart }: { deck: Deck; onRestart: () => void }) {
  const [typing] = useState(() => readAnswerStyle() === "type");
  // The session is mutable; every action below also sets state, which redraws it.
  const [session] = useState(() => new PracticeSession(deck.cards));
  const [phase, setPhase] = useState<Phase>("asking");
  const [given, setGiven] = useState("");
  const [correct, setCorrect] = useState(false);
  const [question, setQuestion] = useState(1);
  /** Right answers in a row before this card. */
  const [streak, setStreak] = useState(0);
  /** The card on its way back to the fan, drawn only while it moves. */
  const [leaving, setLeaving] = useState<{ tint: string; correct: boolean; from: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const grabbed = useRef<number | null>(null);
  const card = session.current;
  const colour = (one: Card) => tint(deck, session.cards.indexOf(one));

  // Keep the keyboard on whatever comes next, so Enter works all the way through.
  useEffect(() => {
    (phase === "asking" && typing ? input : action).current?.focus({ preventScroll: true });
  }, [phase, question, typing]);

  const grade = (result: boolean) => {
    library.setProgress(deck.id, card.id, session.grade(result));
    setCorrect(result);
    setPhase("graded");
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (phase !== "asking" || !given.trim()) return;
    const verdict = checkAnswer(card.answer, given);
    if (verdict === "close") setPhase("deciding");
    else grade(verdict === "right");
  };
  const next = (result = correct, from = 0) => {
    if (session.finished) return setPhase("finished");
    setLeaving({ tint: colour(card), correct: result, from });
    setStreak(result ? streak + 1 : 0);
    session.advance();
    setGiven("");
    setQuestion(question + 1);
    setPhase("asking");
  };
  const choose = (result: boolean, from = 0) => {
    grade(result);
    // After flipping, the answer has been read already, so move straight on.
    if (!typing) next(result, from);
  };
  const end = () => (session.attempts > 0 ? setPhase("finished") : go(`/deck/${deck.id}`));

  // Once flipped, the card can be thrown: right for "I had it", left for "I got it wrong".
  const canThrow = !typing && phase === "deciding";
  const drag = (distance: number) => {
    live.current!.style.setProperty("--dx", `${distance}px`);
    live.current!.style.setProperty("--pull", String(Math.max(-1, Math.min(1, distance / THROW))));
  };
  const release = (event: PointerEvent, throwIt: boolean) => {
    if (grabbed.current === null) return;
    const distance = event.clientX - grabbed.current;
    grabbed.current = null;
    live.current!.classList.remove("held");
    if (throwIt && Math.abs(distance) >= THROW) choose(distance > 0, distance);
    else drag(0);
  };

  if (phase === "finished") return <Results deck={deck} session={session} onRestart={onRestart} />;

  const { right, comingBack, notAsked } = session.progress;
  const others = session.cards.filter((one) => one !== card);
  const toGo = others.filter((one) => session.standing(one) !== "right").slice(0, FAN);
  const done = others.filter((one) => session.standing(one) === "right").slice(-FAN);
  const run = phase !== "graded" ? streak : correct ? streak + 1 : 0;
  const solution = showAnswer(card.answer);
  // No need to repeat an answer that was typed exactly.
  const repeats = given.trim().toLowerCase() === solution.toLowerCase();
  const face = `chip ${colour(card)}`;

  return (
    <Page
      title={`Practice ${deck.name}`}
      back={<h1 className="practice-name">{deck.name}</h1>}
      action={<button type="button" onClick={end}>End practice</button>}
    >
      <div
        className="practice"
        onKeyDown={(e) => {
          if (!canThrow || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
          e.preventDefault();
          choose(e.key === "ArrowRight");
        }}
      >
        <div className="progress">
          <Strip cards={session.cards.map((one) => ({ id: one.id, tint: colour(one), standing: session.standing(one) }))} />
          <p>
            <span><b>{right}</b> right</span>
            <span><b>{comingBack}</b> coming back</span>
            <span><b>{notAsked}</b> not asked yet</span>
            {run > 2 && <span className="run">{run} right in a row</span>}
          </p>
        </div>

        <div className="stage">
          {toGo.map((one, i) => <i key={one.id} className={`chip ghost ${colour(one)}`} style={vars({ "--turn": i - toGo.length })} />)}
          {done.map((one, i) => <i key={one.id} className={`chip ghost ${colour(one)}`} style={vars({ "--turn": done.length - i })} />)}
          {leaving && (
            <i
              key={question}
              className={`chip ghost leaving ${leaving.tint}`}
              style={vars({ "--turn": leaving.correct ? 1 : -1, "--from": `${leaving.from}px` })}
              onAnimationEnd={() => setLeaving(null)}
            />
          )}
          <div
            key={`live-${question}`}
            ref={live}
            className={`live ${sizeOf(card.question)}${typing ? "" : " flips"}${!typing && phase !== "asking" ? " flipped" : ""}`}
            onClick={() => !typing && phase === "asking" && setPhase("deciding")}
            // Touching the card would take focus off the buttons, and the arrow keys with it.
            onMouseDown={(e) => !typing && e.preventDefault()}
            onPointerDown={(e) => {
              if (!canThrow || e.button !== 0) return;
              grabbed.current = e.clientX;
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.classList.add("held");
            }}
            onPointerMove={(e) => grabbed.current !== null && drag(e.clientX - grabbed.current)}
            onPointerUp={(e) => release(e, true)}
            onPointerCancel={(e) => release(e, false)}
          >
            <div className={face} aria-hidden={!typing && phase !== "asking"}>
              <div className="top"><p className="question">{card.question}</p></div>
              {typing ? (
                <div className={`label ${phase === "graded" ? (correct ? "was-right" : "was-wrong") : ""}`}>
                  <form id="answer-form" onSubmit={submit}>
                    <input
                      ref={input}
                      id="answer"
                      aria-label="Your answer"
                      placeholder={phase === "asking" ? "Type your answer" : "No answer"}
                      value={given}
                      onChange={(e) => setGiven(e.target.value)}
                      readOnly={phase !== "asking"}
                      autoComplete="off"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                    />
                  </form>
                  <div className="verdict" aria-live="polite">
                    {phase !== "asking" && !repeats && <p className="solution">{solution}</p>}
                    {phase === "graded" && (
                      <p className={correct ? "yes" : "no"}>
                        <Icon name={correct ? "right" : "wrong"} />
                        <strong>{correct ? "Correct." : "Incorrect."}</strong> {!correct && "This card will come back."}
                      </p>
                    )}
                    {phase === "deciding" && <p><strong>Very close.</strong> Was that a typo?</p>}
                  </div>
                </div>
              ) : (
                <p className="label tap"><Icon name="flip" />Tap to flip</p>
              )}
            </div>
            {!typing && (
              <div className={`${face} back-face`} aria-live="polite">
                {phase !== "asking" && (
                  <>
                    <div className="top"><p className={`question ${sizeOf(solution)}`}>{solution}</p></div>
                    <p className="label asked">{card.question}</p>
                    <span className="stamp yes" aria-hidden="true"><Icon name="right" />I had it</span>
                    <span className="stamp no" aria-hidden="true"><Icon name="again" />Coming back</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="actions">
          {phase === "asking" && typing && (
            <>
              <button type="button" onClick={() => { setGiven(""); grade(false); }}>I don't know</button>
              <button className="primary" form="answer-form">Check</button>
            </>
          )}
          {phase === "asking" && !typing && (
            <button ref={action} type="button" className="primary" onClick={() => setPhase("deciding")}>Show answer</button>
          )}
          {phase === "deciding" && (
            <>
              <button type="button" onClick={() => choose(false)}>{typing ? "No, count it wrong" : "I got it wrong"}</button>
              <button ref={action} type="button" className="primary" onClick={() => choose(true)}>{typing ? "Yes, count it right" : "I had it"}</button>
            </>
          )}
          {phase === "graded" && (
            <>
              {!correct && given && <button type="button" onClick={() => grade(true)}>I was right</button>}
              <button ref={action} type="button" className="primary" onClick={() => next()}>
                {session.finished ? "See results" : "Next card"}
              </button>
            </>
          )}
        </div>
        {!typing && <p className="hint">{canThrow ? "Swipe right if you had it, left if not. Arrow keys work too." : "Say the answer, then flip."}</p>}
      </div>
    </Page>
  );
}

function summary(session: PracticeSession): { heading: string; detail: string } {
  const total = session.cards.length;
  const wrong = session.missed().length;
  if (!session.finished) {
    const { right } = session.progress;
    return {
      heading: `You got ${right} of ${plural(total, "card")} right`,
      detail: `You stopped with ${plural(total - right, "card")} left.`,
    };
  }
  return {
    heading: total === 1 ? "You got the card right" : `You got all ${total} cards right`,
    detail: wrong === 0 ? "No wrong answers this time." : `${total - wrong} on the first try, and ${wrong} after coming back.`,
  };
}

/** The whole deck fanned out, with the cards that were missed pulled up. */
function ResultFan({ deck, session, missed }: { deck: Deck; session: PracticeSession; missed: Set<string> }) {
  // shortcut: shows the first 40 cards, raise it if big decks need the full picture.
  const cards = session.cards.slice(0, 40);
  const step = Math.min(12, 100 / cards.length);
  return (
    <div className="result-fan" aria-hidden="true">
      {cards.map((card, i) => (
        <i
          key={card.id}
          className={`chip ${tint(deck, i)}${missed.has(card.id) ? " missed" : ""}`}
          style={vars({ "--angle": `${(i - (cards.length - 1) / 2) * step}deg` })}
        />
      ))}
    </div>
  );
}

function Results({ deck, session, onRestart }: { deck: Deck; session: PracticeSession; onRestart: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current!.focus(), []);
  const { heading, detail } = summary(session);
  const missed = session.missed();
  return (
    <Page title={`Results for ${deck.name}`} back={<BackLink to={`/deck/${deck.id}`}>{deck.name}</BackLink>}>
      <div className="results">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>{heading}</h1>
          <p>{detail}</p>
          <div className="row">
            <button type="button" className="primary" onClick={onRestart}>Practice again</button>
            <a className="button" href={`#/deck/${deck.id}`}>Back to deck</a>
          </div>
        </div>
        <ResultFan deck={deck} session={session} missed={new Set(missed.map(({ card }) => card.id))} />
      </div>
      {missed.length > 0 && (
        <section>
          <div className="list-head"><h2>Wrong answers</h2></div>
          <ul className="chips">
            {missed.map(({ card, times }) => (
              <li key={card.id} className={`chip ${tint(deck, session.cards.indexOf(card))}`}>
                <div className="top"><p className="question">{card.question}</p></div>
                <div className="label">
                  <p className="answer">{showAnswer(card.answer)}</p>
                  <p className="standing again"><Icon name="again" />Wrong {plural(times, "time")}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
