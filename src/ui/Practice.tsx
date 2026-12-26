import { useEffect, useRef, useState, type FormEvent } from "react";
import { checkAnswer } from "../engine/grading";
import { PracticeSession } from "../engine/session";
import type { Deck } from "../engine/types";
import { library } from "../store";
import { Cross, go, Page, plural, showAnswer, Tick } from "./common";
import { readAnswerStyle } from "./settings";

/**
 * asking:   waiting for an answer
 * deciding: the answer is showing and the person says whether they had it
 * graded:   the result is recorded
 */
type Phase = "asking" | "deciding" | "graded" | "finished";

function ProgressBar({ session }: { session: PracticeSession }) {
  const { right, comingBack, notAsked } = session.progress;
  return (
    <div className="progress">
      <div aria-hidden="true">
        <i className="right" style={{ flexGrow: right }} />
        <i className="again" style={{ flexGrow: comingBack }} />
        <i style={{ flexGrow: notAsked }} />
      </div>
      <p>
        <span className="right">{right} right</span>
        <span className="again">{comingBack} coming back</span>
        <span>{notAsked} not asked yet</span>
      </p>
    </div>
  );
}

export function Practice({ deck, onRestart }: { deck: Deck; onRestart: () => void }) {
  const [typing] = useState(() => readAnswerStyle() === "type");
  // The session is mutable; every action below also sets state, which redraws it.
  const [session] = useState(() => new PracticeSession(deck.cards));
  const [phase, setPhase] = useState<Phase>("asking");
  const [given, setGiven] = useState("");
  const [correct, setCorrect] = useState(false);
  const [question, setQuestion] = useState(1);
  const input = useRef<HTMLInputElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const card = session.current;

  // Keep the keyboard on whatever comes next, so Enter works all the way through.
  useEffect(() => {
    (phase === "asking" && typing ? input : action).current?.focus();
  }, [phase, question, typing]);

  const grade = (result: boolean) => {
    library.setProgress(deck.id, card.id, session.grade(result));
    setCorrect(result);
    setPhase("graded");
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!given.trim()) return;
    const verdict = checkAnswer(card.answer, given);
    if (verdict === "close") setPhase("deciding");
    else grade(verdict === "right");
  };
  const next = () => {
    if (session.finished) return setPhase("finished");
    session.advance();
    setGiven("");
    setQuestion(question + 1);
    setPhase("asking");
  };
  const choose = (result: boolean) => {
    grade(result);
    // After flipping, the answer has been read already, so move straight on.
    if (!typing) next();
  };
  const end = () => (session.attempts > 0 ? setPhase("finished") : go(`/deck/${deck.id}`));

  if (phase === "finished") return <Results deck={deck} session={session} onRestart={onRestart} />;

  const long = card.question.length > 110;
  const cardClass = ["index-card", "asked", typing ? "typed" : "flipped", long && "long"].filter(Boolean).join(" ");
  const solution = showAnswer(card.answer);
  // No need to repeat an answer that was typed exactly.
  const repeats = given.trim().toLowerCase() === solution.toLowerCase();
  return (
    <Page
      title={`Practice ${deck.name}`}
      band={
        <div className="practice">
          <div className="practice-head">
            <h1>{deck.name}</h1>
            <button type="button" onClick={end}>End practice</button>
          </div>
          <div className={cardClass}>
            <p className="card-head">
              <span>Question {question}</span>
              <span>{session.progress.right} of {plural(session.cards.length, "card")} right</span>
            </p>
            <p className="question">{card.question}</p>
            {typing && (
              <form id="answer-form" onSubmit={submit}>
                <input
                  ref={input}
                  id="answer"
                  className="given"
                  aria-label="Your answer"
                  placeholder="Type your answer"
                  value={given}
                  onChange={(e) => setGiven(e.target.value)}
                  readOnly={phase !== "asking"}
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </form>
            )}
            <div aria-live="polite">
              {phase !== "asking" && (
                <>
                  {!repeats && <p className="solution">{solution}</p>}
                  {phase === "graded" && (
                    <p className="verdict">
                      <strong>{correct ? "Correct." : "Incorrect."}</strong> {!correct && "This card will come back."}
                    </p>
                  )}
                  {phase === "deciding" && <p className="verdict"><strong>{typing ? "Very close." : "Did you have it?"}</strong> {typing && "Was that a typo?"}</p>}
                </>
              )}
            </div>
            {phase === "graded" && (correct ? <Tick /> : <Cross />)}
          </div>
          <div className="practice-actions">
            {phase === "asking" && typing && (
              <>
                <button className="primary big" form="answer-form">Check</button>
                <button type="button" onClick={() => { setGiven(""); grade(false); }}>I don't know</button>
              </>
            )}
            {phase === "asking" && !typing && (
              <button ref={action} type="button" className="primary big" onClick={() => setPhase("deciding")}>Show answer</button>
            )}
            {phase === "deciding" && (
              <>
                <button ref={action} type="button" className="primary big" onClick={() => choose(true)}>{typing ? "Yes, count it right" : "I had it"}</button>
                <button type="button" className="big" onClick={() => choose(false)}>{typing ? "No, count it wrong" : "I got it wrong"}</button>
              </>
            )}
            {phase === "graded" && (
              <>
                <button ref={action} type="button" className="primary big" onClick={next}>
                  {session.finished ? "See results" : "Next card"}
                </button>
                {!correct && given && <button type="button" onClick={() => grade(true)}>I was right</button>}
              </>
            )}
          </div>
          <ProgressBar session={session} />
        </div>
      }
    />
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

function Results({ deck, session, onRestart }: { deck: Deck; session: PracticeSession; onRestart: () => void }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current!.focus(), []);
  const { heading, detail } = summary(session);
  const missed = session.missed();
  return (
    <Page
      title={`Results for ${deck.name}`}
      band={
        <div className="results">
          <a className="back" href={`#/deck/${deck.id}`}>{deck.name}</a>
          <h1 ref={headingRef} tabIndex={-1}>{heading}</h1>
          <p>{detail}</p>
          <div className="row">
            <button type="button" className="primary big" onClick={onRestart}>Practice again</button>
            <a className="button big" href={`#/deck/${deck.id}`}>Back to deck</a>
          </div>
        </div>
      }
    >
      {missed.length > 0 && (
        <section>
          <h2>Wrong answers</h2>
          <ul className="cards">
            {missed.map(({ card, times }) => (
              <li key={card.id} className="card-row">
                <div className="card-text">
                  <p>{card.question}</p>
                  <p className="answer">{showAnswer(card.answer)}</p>
                </div>
                <p className="standing"><span>Wrong {plural(times, "time")}</span></p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
