import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { seeded } from "../src/engine/seeded.ts";
import { lineChart } from "./chart.ts";
import { readLearners } from "./learners.ts";
import { acrossSessions, average, doublingOnly, evenDraw, fewestPossible, firstAsked, measure, website, type Rule, type Student } from "./simulate.ts";

/** Runs the study and writes every number and the chart used in the README. */

const SEED = 210;
const RUNS = 4000;
const RUNS_PER_LEARNER = 40;
const SESSIONS = 10;
const HARD = 3;

const learners = readLearners(readFileSync(new URL("./data/decks.csv", import.meta.url), "utf8"), HARD);
const madeUp = (cards: number, hard: number, hardAccuracy: number): Student => ({
  accuracy: Array.from({ length: cards }, (_, card) => (card < hard ? hardAccuracy : 0.95)),
  hard,
});
const usual = madeUp(20, HARD, 0.3);
const madeUpStudents: Record<string, Student> = {
  [`Made up: 20 cards, ${HARD} hard`]: usual,
  "Made up: 20 cards, 10 hard": madeUp(20, 10, 0.3),
  "Made up: 20 cards, 3 very hard": madeUp(20, 3, 0.1),
  "Made up: 100 cards, 15 hard": madeUp(100, 15, 0.3),
};
const rules: Record<string, Rule> = { "Doubling only": doublingOnly, "Even draw": evenDraw, Website: website };

/** The standard error is across decks here, because sessions on one deck are alike. */
function measureLearners(rule: Rule) {
  const random = seeded(SEED);
  const each = learners.map((learner) => measure(rule, learner, RUNS_PER_LEARNER, random));
  return { ...average(each.map(({ mean }) => mean)), repeats: average(each.map(({ repeats }) => repeats)).mean };
}

const questionRow = (student: string, rule: string, result: ReturnType<typeof measure>, fewest: number) => ({
  student,
  rule,
  questions: result.mean.toFixed(2),
  standard_error: result.standardError.toFixed(2),
  fewest_possible: fewest.toFixed(2),
  same_card_twice_in_a_row: `${((result.repeats / result.mean) * 100).toFixed(1)}%`,
});
const questions = [
  ...Object.entries(rules).map(([ruleName, rule]) =>
    questionRow(`${learners.length} decks from real learners`, ruleName, measureLearners(rule), average(learners.map(fewestPossible)).mean),
  ),
  ...Object.entries(madeUpStudents).flatMap(([name, student]) =>
    Object.entries(rules).map(([ruleName, rule]) =>
      questionRow(name, ruleName, measure(rule, student, RUNS, seeded(SEED)), fewestPossible(student)),
    ),
  ),
];

/**
 * When cards are first asked, averaged over students: hard and easy cards in each session on the website,
 * and hard cards with an even draw, which remembers nothing and so is the same in every session.
 */
function averageFirstAsked(students: Student[], runs: number) {
  const websiteRandom = seeded(SEED);
  const each = students.map((student) => acrossSessions(student, SESSIONS, runs, websiteRandom));
  const evenRandom = seeded(SEED);
  const evenHard = students.flatMap((student) =>
    Array.from({ length: runs }, () => firstAsked(evenDraw(student, evenRandom), student).hard),
  );
  return {
    website: Array.from({ length: SESSIONS }, (_, i) => ({
      hard: average(each.map((sessions) => sessions[i]!.hard)).mean,
      easy: average(each.map((sessions) => sessions[i]!.easy)).mean,
    })),
    evenDrawHard: average(evenHard).mean,
  };
}
const realFirstAsked = averageFirstAsked(learners, RUNS_PER_LEARNER);
const madeUpFirstAsked = averageFirstAsked([usual], RUNS);
const firstAskedRows = realFirstAsked.website.map(({ hard, easy }, i) => ({
  session: i + 1,
  real_hard: hard.toFixed(1),
  real_easy: easy.toFixed(1),
  real_hard_even_draw: realFirstAsked.evenDrawHard.toFixed(1),
  made_up_hard: madeUpFirstAsked.website[i]!.hard.toFixed(1),
  made_up_easy: madeUpFirstAsked.website[i]!.easy.toFixed(1),
  made_up_hard_even_draw: madeUpFirstAsked.evenDrawHard.toFixed(1),
}));

const csv = (rows: object[]) =>
  [Object.keys(rows[0]!), ...rows.map(Object.values)].map((row) => row.map((cell) => (String(cell).includes(",") ? `"${cell}"` : cell)).join(",")).join("\n") + "\n";

const results = new URL("./results/", import.meta.url);
mkdirSync(results, { recursive: true });
writeFileSync(new URL("questions.csv", results), csv(questions));
writeFileSync(new URL("first-asked.csv", results), csv(firstAskedRows));
writeFileSync(
  new URL("first-asked.svg", results),
  lineChart({
    title: "Doubling moves hard cards forward, but not by much for real learners",
    subtitle: `Average question at which the ${HARD} hardest of ${usual.accuracy.length} cards are first asked.`,
    xLabel: "Practice session",
    lines: [
      { name: "Real, even draw", colour: "#898781", dashed: true, values: realFirstAsked.website.map(() => realFirstAsked.evenDrawHard) },
      { name: "Real, website", colour: "#257de0", values: realFirstAsked.website.map(({ hard }) => hard) },
      { name: "Made up, website", colour: "#f47230", values: madeUpFirstAsked.website.map(({ hard }) => hard) },
    ],
  }),
);

const percentRight = (accuracy: number[]) => `${(average(accuracy).mean * 100).toFixed(1)}%`;
console.log(
  `Real learners get ${percentRight(learners.flatMap(({ accuracy }) => accuracy))} right,`,
  `and ${percentRight(learners.flatMap(({ accuracy }) => accuracy.slice(0, HARD)))} on their ${HARD} hardest words\n`,
);
console.log(`Questions until every card has been right once (seed ${SEED})`);
console.table(questions);
console.log("Average question at which hard and easy cards are first asked");
console.table(firstAskedRows);
