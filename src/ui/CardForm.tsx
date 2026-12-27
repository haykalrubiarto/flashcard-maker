import { useRef, type FormEvent, type ReactNode } from "react";
import type { CardText } from "../engine/types";

/** A blank chip to write on: question on the colour, answer on the label. */
export function CardForm({ tint, start, onSave, onCancel, children }: {
  tint: string;
  /** The card being edited. Leave out to add a new one. */
  start?: CardText;
  onSave: (text: CardText) => void;
  onCancel?: () => void;
  children: ReactNode;
}) {
  const question = useRef<HTMLTextAreaElement>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = { question: String(data.get("question")).trim(), answer: String(data.get("answer")).trim() };
    if (!text.question || !text.answer) return;
    onSave(text);
    if (start) return;
    form.reset();
    question.current!.focus();
  };
  return (
    <form className={`chip ${tint}`} onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onCancel?.()}>
      <div className="top">
        <textarea
          ref={question}
          name="question"
          aria-label="Question"
          placeholder="Question"
          defaultValue={start?.question}
          rows={3}
          required
          autoFocus={!!start}
          autoComplete="off"
          onKeyDown={(e) => {
            // Enter saves, as in any one-line field. Shift+Enter starts a new line.
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form!.requestSubmit();
          }}
        />
      </div>
      <div className="label">
        <input name="answer" aria-label="Answer" placeholder="Answer" defaultValue={start?.answer} required autoComplete="off" />
        {children}
      </div>
    </form>
  );
}
