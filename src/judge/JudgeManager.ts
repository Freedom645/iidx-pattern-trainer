import { Note, Judgement, JudgeResult, LaneIndex } from '../types';
import { JUDGE_WINDOWS, MISS_THRESHOLD_MS } from '../constants';

export class JudgeManager {
  /**
   * @param offset 判定オフセット(ms)。正=判定を遅らせる、負=早める
   * @returns deltaMs は符号付き: 負=FAST(早押し), 正=SLOW(遅押し)
   */
  evaluate(lane: LaneIndex, inputMs: number, notes: Note[], offset = 0): JudgeResult | null {
    const adjustedInput = inputMs - offset;
    let closest: Note | null = null;
    let closestAbsDelta = Infinity;

    for (const note of notes) {
      if (note.judged || note.lane !== lane) continue;
      const absDelta = Math.abs(note.timeMs - adjustedInput);
      if (absDelta < closestAbsDelta) {
        closestAbsDelta = absDelta;
        closest = note;
      }
    }

    if (!closest || closestAbsDelta > JUDGE_WINDOWS.bad) return null;

    let judgement: Judgement;
    if (closestAbsDelta <= JUDGE_WINDOWS.pgreat) {
      judgement = 'PGREAT';
    } else if (closestAbsDelta <= JUDGE_WINDOWS.great) {
      judgement = 'GREAT';
    } else if (closestAbsDelta <= JUDGE_WINDOWS.good) {
      judgement = 'GOOD';
    } else {
      judgement = 'BAD';
    }

    closest.judged = true;
    closest.judgement = judgement;
    // Signed delta: negative = FAST (input before note), positive = SLOW (input after note)
    const signedDelta = adjustedInput - closest.timeMs;
    return { note: closest, judgement, deltaMs: signedDelta };
  }

  checkMisses(currentMs: number, notes: Note[], onMiss: (note: Note) => void): void {
    for (const note of notes) {
      if (note.judged) continue;
      if (currentMs - note.timeMs > MISS_THRESHOLD_MS) {
        note.judged = true;
        note.judgement = 'POOR';
        onMiss(note);
      }
    }
  }
}
