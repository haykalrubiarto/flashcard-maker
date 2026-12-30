import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { seeded } from "../src/engine/seeded.ts";
import { lineChart } from "./chart.ts";
import { readLearners } from "./learners.ts";
import { acrossSessions, average, evenDraw, fewestPossible, firstAsked, doublingOnly, measure, website, type Policy, type Student } from "./simulate.ts";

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
  "Made up: 20 cards, 3 hard": usual,
  "Made up: 20 cards, 10 hard": madeUp(20, 10, 0.3),
  "Made up: 20 cards, 3 very hard": madeUp(20, 3, 0.1),
  "Made up: 100 cards, 15 hard": madeUp(100, 15, 0.3),
};
const policies: Record<string, Policy> = { "Doubling only": doublingOnly, "Even draw": evenDraw, Website: website };

/** The standard error is across learners here, because sessions by one learner are alike. */
function measureLearners(policy: Policy) {
  const random = seeded(SEED);
  const each = learners.map((learner) => measure(policy, learner, RUNS_PER_LEARNER, random));
  const { mean, standardError } = average(each.map((learner) => learner.mean));
  const repeats = average(each.map((learner) => learner.mean * learner.repeatShare)).mean;
  return { mean, standardError, repeatShare: repeats / mean };
}

const questionRow = (student: string, rule: string, result: ReturnType<typeof measure>, fewest: number) => ({
  student,
  rule,
  questions: result.mean.toFixed(2),
  standard_error: result.standardError.toFixed(2),
  fewest_possible: fewest.toFixed(2),
  same_card_twice_in_a_row: `${(result.repeatShare * 100).toFixed(1)}%`,
});
const questions = [
  ...Object.entries(policies).map(([rule, policy]) =>
    questionRow(`${learners.length} real learners`, rule, measureLearners(policy), average(learners.map(fewestPossible)).mean),
  ),
  ...Object.entries(madeUpStudents).flatMap(([name, student]) =>
    Object.entries(policies).map(([rule, policy]) =>
      questionRow(name, rule, measure(policy, student, RUNS, seeded(SEED)), fewestPossible(student)),
    ),
  ),
];

/** When hard and easy cards are first asked in each session, averaged over students. */
function order(students: Student[], runs: number) {
  const random = seeded(SEED);
  const each = students.map((student) => acrossSessions(student, SESSIONS, runs, random));
  return Array.from({ length: SESSIONS }, (_, i) => ({
    hard: average(each.map((sessions) => sessions[i]!.hard)).mean,
    easy: average(each.map((sessions) => sessions[i]!.easy)).mean,
  }));
}
/** The even draw remembers nothing, so this is the same in every session. */
function evenDrawOrder(students: Student[], runs: number) {
  const random = seeded(SEED);
  const hard = students.flatMap((student) => Array.from({ length: runs }, () => firstAsked(evenDraw(student, random), student).hard));
  return average(hard).mean;
}
const real = order(learners, RUNS_PER_LEARNER);
const realEven = evenDrawOrder(learners, RUNS_PER_LEARNER);
const invented = order([usual], RUNS);
const inventedEven = evenDrawOrder([usual], RUNS);
const firstAskedRows = real.map(({ hard, easy }, i) => ({
  session: i + 1,
  real_hard: hard.toFixed(1),
  real_easy: easy.toFixed(1),
  real_hard_even_draw: realEven.toFixed(1),
  made_up_hard: invented[i]!.hard.toFixed(1),
  made_up_easy: invented[i]!.easy.toFixed(1),
  made_up_hard_even_draw: inventedEven.toFixed(1),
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
    subtitle: "Average question at which the 3 hardest of 20 cards are first asked.",
    xLabel: "Practice session",
    lines: [
      { name: "Real, even draw", colour: "#898781", dashed: true, values: real.map(() => realEven) },
      { name: "Real, website", colour: "#257de0", values: real.map(({ hard }) => hard) },
      { name: "Made up, website", colour: "#f47230", values: invented.map(({ hard }) => hard) },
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
