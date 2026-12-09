import { SRS_INTERVALS, XP_PER_LEVEL } from '../services/game.service';

/** The SRS fields of one kanji for one learner. */
export interface SrsState { level: number; xp: number; nextReviewDate: Date | null }

/**
 * The same rule games apply to words (game.service submit): a correct answer
 * adds XP and every XP_PER_LEVEL correct answers move the kanji up a level;
 * a wrong answer drops one level and asks again in 10 minutes.
 */
export function applySrs(current: SrsState, correct: boolean, now = new Date()): SrsState {
  if (correct) {
    let level = current.level, xp = current.xp + 1;
    if (xp >= XP_PER_LEVEL && level < 5) { level += 1; xp = 0; }
    else if (level === 5) xp = Math.min(xp, XP_PER_LEVEL);
    return { level, xp, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[level]) };
  }
  return { level: Math.max(1, current.level - 1), xp: 0, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[1]) };
}

/** A kanji enters the review queue at level 1 once both writing exercises are done. */
export function firstReview(now = new Date()): SrsState {
  return { level: 1, xp: 0, nextReviewDate: new Date(now.getTime() + SRS_INTERVALS[1]) };
}
