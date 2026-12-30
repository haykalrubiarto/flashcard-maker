import { mkdirSync, writeFileSync } from "node:fs";
import { lineChart } from "./chart.ts";
import { seeded } from "../src/engine/seeded.ts";
import { acrossSessions, evenDraw, fewestPossible, firstAsked, javaRule, measure, website, type Student } from "./simulate.ts";

/** Runs the study and writes every number and the chart used in the README. */

const SEED = 210;
const RUNS = 4000;
const SESSIONS = 10;

const madeUp = (cards: number, hard: number, hardAccuracy: number): Student => ({
  accuracy: Array.from({ length: cards }, (_, card) => (card < hard ? hardAccuracy : 0.95)),
  hard,
});
const usual = madeUp(20, 3, 0.3);
const students: Record<string, Student> = {
  "20 cards, 3 hard": usual,
  "20 cards, 10 hard": madeUp(20, 10, 0.3),
  "20 cards, 3 very hard": madeUp(20, 3, 0.1),
  "100 cards, 15 hard": madeUp(100, 15, 0.3),
};
const policies = { "Java rule": javaRule, "Even draw": evenDraw, Website: website };

const questions = Object.entries(students).flatMap(([name, student]) =>
  Object.entries(policies).map(([rule, policy]) => {
    const { mean, standardError, repeatShare } = measure(policy, student, RUNS, seeded(SEED));
    return {
      student: name,
      rule,
      questions: mean.toFixed(2),
      standard_error: standardError.toFixed(2),
      fewest_possible: fewestPossible(student).toFixed(2),
      same_card_twice_in_a_row: `${(repeatShare * 100).toFixed(1)}%`,
    };
  }),
);

const random = seeded(SEED);
let evenHard = 0;
for (let i = 0; i < RUNS; i++) evenHard += firstAsked(evenDraw(usual, random), usual).hard / RUNS;
const sessions = acrossSessions(usual, SESSIONS, RUNS, seeded(SEED));
const order = sessions.map(({ hard, easy }, i) => ({
  session: i + 1,
  website_hard_cards: hard.toFixed(1),
  website_easy_cards: easy.toFixed(1),
  even_draw_hard_cards: evenHard.toFixed(1),
}));

const csv = (rows: object[]) =>
  [Object.keys(rows[0]!), ...rows.map(Object.values)].map((row) => row.map((cell) => (String(cell).includes(",") ? `"${cell}"` : cell)).join(",")).join("\n") + "\n";

const results = new URL("./results/", import.meta.url);
mkdirSync(results, { recursive: true });
writeFileSync(new URL("questions.csv", results), csv(questions));
writeFileSync(new URL("first-asked.csv", results), csv(order));
writeFileSync(
  new URL("first-asked.svg", results),
  lineChart({
    title: "Hard cards move to the front as sessions go by",
    subtitle: `Average question at which a card is first asked. 20 cards, 3 hard, ${RUNS.toLocaleString("en")} simulated students.`,
    xLabel: "Practice session",
    lines: [
      { name: "Website, easy cards", colour: "#f47230", values: sessions.map(({ easy }) => easy) },
      { name: "Even draw, hard cards", colour: "#898781", dashed: true, values: sessions.map(() => evenHard) },
      { name: "Website, hard cards", colour: "#257de0", values: sessions.map(({ hard }) => hard) },
    ],
  }),
);

console.log(`Questions until every card has been right once (${RUNS} sessions each, seed ${SEED})`);
console.table(questions);
console.log("Average question at which a card is first asked, 20 cards with 3 hard");
console.table(order);
