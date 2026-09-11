import assert from "node:assert/strict";
import {
  DETECTIVE_CLUES,
  DETECTIVE_POOL_SIZE,
  DETECTIVE_QUESTION_COUNT,
  buildDetectiveQuestions,
  getDetectiveConfig,
  scoreDetectiveAnswer,
} from "./menuDetectiveRules.js";

const createSeededRandom = (initialSeed: number) => {
  let seed = initialSeed;
  return () => {
    seed = (seed * 48271) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
};

assert.equal(DETECTIVE_POOL_SIZE, 170);
assert.equal(new Set(DETECTIVE_CLUES.map((clue) => clue.id)).size, DETECTIVE_POOL_SIZE);
assert.equal(new Set(DETECTIVE_CLUES.map((clue) => clue.clue)).size, DETECTIVE_POOL_SIZE);

const questions = buildDetectiveQuestions(createSeededRandom(17));
assert.equal(questions.length, DETECTIVE_QUESTION_COUNT);
assert.equal(new Set(questions.map((question) => question.id)).size, DETECTIVE_QUESTION_COUNT);
assert.equal(new Set(questions.map((question) => question.answerId)).size, DETECTIVE_QUESTION_COUNT);
assert.equal(new Set(questions.map((question) => question.kind)).size, 3);
for (const question of questions) {
  assert.equal(question.options.length, 3);
  assert.equal(new Set(question.options.map((option) => option.id)).size, 3);
  assert.ok(question.options.some((option) => option.id === question.answerId));
}

const anotherUsersQuestions = buildDetectiveQuestions(createSeededRandom(2026));
const seenIds: string[] = [];
for (let round = 0; round < DETECTIVE_POOL_SIZE / DETECTIVE_QUESTION_COUNT; round += 1) {
  const next = buildDetectiveQuestions(createSeededRandom(round + 1), seenIds);
  assert.equal(next.length, DETECTIVE_QUESTION_COUNT);
  assert.equal(new Set(next.map((question) => question.answerId)).size, DETECTIVE_QUESTION_COUNT);
  for (const question of next) {
    assert.ok(!seenIds.includes(question.id), `Soru erken tekrarlandı: ${question.id}`);
    seenIds.push(question.id);
  }
}
const recycled = buildDetectiveQuestions(createSeededRandom(99), seenIds);
assert.equal(recycled.length, DETECTIVE_QUESTION_COUNT);
assert.notDeepEqual(
  questions.map((question) => question.id),
  anotherUsersQuestions.map((question) => question.id),
);

assert.deepEqual(getDetectiveConfig("focus"), {
  durationMs: 25_000,
  questionDurationMs: 3_000,
  correctPoints: 12,
  maxScore: 120,
});
assert.equal(getDetectiveConfig("ayran").durationMs, 28_000);
assert.equal(getDetectiveConfig("ayran").questionDurationMs, 2_500);
assert.equal(
  scoreDetectiveAnswer({ score: 119, correct: true, boostId: "focus", shieldAvailable: false }).score,
  120,
);
assert.equal(
  scoreDetectiveAnswer({ score: 3, correct: false, boostId: "ayran", shieldAvailable: false }).score,
  0,
);
assert.deepEqual(
  scoreDetectiveAnswer({ score: 40, correct: false, boostId: "doner", shieldAvailable: true }),
  { score: 40, shieldAvailable: false, blocked: true, points: 0 },
);

console.log("✅ Menü Dedektifi soru ve skor kuralları başarılı");
