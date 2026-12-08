import type { Assessment, Question } from '../../types/course';
import { WRITTEN_TYPES } from '../../types/course';

export type Answers = Record<string, string[]>;

export interface GradeResult {
  earned: number;
  /** Marks that can be scored automatically. Written answers are excluded. */
  total: number;
  /** 0-100, one decimal, from automatic questions only. */
  percent: number;
  passed: boolean;
  correctByQuestion: Record<string, boolean>;
  /** Written questions waiting for an admin to mark them. */
  awaitingMarking: number;
}

/** All-or-nothing marking: a question scores only when the chosen set equals the correct set. */
export function isAnswerCorrect(question: Question, chosen: string[]): boolean {
  const correct = question.options.filter((o) => o.correct).map((o) => o.id).sort();
  const picked = [...chosen].sort();
  return correct.length === picked.length && correct.every((id, index) => id === picked[index]);
}

export function isWritten(question: Question): boolean {
  return WRITTEN_TYPES.includes(question.type);
}

export function gradeAssessment(assessment: Assessment, answers: Answers): GradeResult {
  let earned = 0;
  let total = 0;
  let awaitingMarking = 0;
  const correctByQuestion: Record<string, boolean> = {};
  for (const question of assessment.questions) {
    if (isWritten(question)) {
      awaitingMarking += 1;
      continue;
    }
    total += question.marks;
    const correct = isAnswerCorrect(question, answers[question.id] ?? []);
    correctByQuestion[question.id] = correct;
    if (correct) earned += question.marks;
  }
  const percent = total > 0 ? Math.round((earned / total) * 1000) / 10 : 0;
  return { earned, total, percent, passed: percent >= assessment.passingPercent, correctByQuestion, awaitingMarking };
}

/** Deterministic shuffle so a running attempt keeps a stable order across re-renders. */
export function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  let state = seed || 1;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    const swap = state % (index + 1);
    const current = result[index] as T;
    result[index] = result[swap] as T;
    result[swap] = current;
  }
  return result;
}
