/**
 * right: matches, ignoring case, spacing, accents and sentence punctuation.
 * close: a likely typo. The person decides, because a one-letter slip and a
 *        different word ("afferent" / "efferent") look the same from here.
 */
export type Verdict = "right" | "close" | "wrong";

/** Accepted answers are separated by "|", as in "USA | United States". */
export function acceptedAnswers(answer: string): string[] {
  const parts = answer.split("|").map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [answer.trim()];
}

const collapse = (text: string) => text.normalize("NFC").toLowerCase().trim().replace(/\s+/g, " ");

// Numbers, formulas and code must match exactly: 206 is not 207, C is not C++.
const isPlainWords = (text: string) => /^[\p{L}\p{M}\s.,!?'’"“”-]+$/u.test(text);

const simplify = (text: string) =>
  collapse(
    text
      .normalize("NFD")
      .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
      .replace(/[.,!?'’"“”]/g, "")
      .replace(/-/g, " "),
  ).replace(/^(the|an|a) (?=.)/, "");

const allowedTypos = (length: number) => (length < 4 ? 0 : length < 8 ? 1 : 2);

/** Edit distance counting a swap of neighbouring letters as one edit. */
export function editDistance(from: string, to: string): number {
  const a = [...from];
  const b = [...to];
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, beforePrevious[j - 2]! + 1);
      }
      row.push(best);
    }
    beforePrevious = previous;
    previous = row;
  }
  return previous[b.length]!;
}

function compare(expected: string, given: string): Verdict {
  if (collapse(expected) === collapse(given)) return "right";
  if (!isPlainWords(expected)) return "wrong";
  const target = simplify(expected);
  const attempt = simplify(given);
  if (!target || !attempt) return "wrong";
  if (target === attempt) return "right";
  const limit = allowedTypos(target.length);
  if (Math.abs(target.length - attempt.length) > limit) return "wrong";
  return editDistance(target, attempt) <= limit ? "close" : "wrong";
}

export function checkAnswer(answer: string, given: string): Verdict {
  const verdicts = acceptedAnswers(answer).map((expected) => compare(expected, given));
  return verdicts.includes("right") ? "right" : verdicts.includes("close") ? "close" : "wrong";
}
