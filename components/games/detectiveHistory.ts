import { DETECTIVE_CLUES } from "./menuDetectiveRules";

const validIds = new Set(DETECTIVE_CLUES.map((question) => question.id));
const key = (userId: number | undefined) => `foody-detective-history:${userId ?? "guest"}`;

export function readDetectiveHistory(userId: number | undefined): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key(userId)) ?? "[]");
    return Array.isArray(data)
      ? [...new Set(data.filter((id): id is string => typeof id === "string" && validIds.has(id)))]
      : [];
  } catch {
    return [];
  }
}

export function rememberDetectiveQuestion(userId: number | undefined, questionId: string) {
  try {
    const history = readDetectiveHistory(userId).filter((id) => id !== questionId);
    localStorage.setItem(key(userId), JSON.stringify([...history, questionId]));
  } catch {
    // Depolama kapalıysa oyun rastgele soru seçimiyle devam eder.
  }
}
