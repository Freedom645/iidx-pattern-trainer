import { Note, Judgement, JudgeResult, LaneIndex } from '../types';
import { JUDGE_WINDOWS, MISS_THRESHOLD_MS } from '../constants';

export class JudgeManager {
  evaluate(lane: LaneIndex, inputMs: number, notes: Note[]): JudgeResult | null {
    let closest: Note | null = null;
    let closestDelta = Infinity;

    for (const note of notes) {
      if (note.judged || note.lane !== lane) continue;
      const delta = Math.abs(note.timeMs - inputMs);
      if (delta < closestDelta) {
        closestDelta = delta;
        closest = note;
      }
    }

    if (!closest || closestDelta > JUDGE_WINDOWS.bad) return null;

    let judgement: Judgement;
    if (closestDelta <= JUDGE_WINDOWS.pgreat) {
      judgement = 'PGREAT';
    } else if (closestDelta <= JUDGE_WINDOWS.great) {
      judgement = 'GREAT';
    } else if (closestDelta <= JUDGE_WINDOWS.good) {
      judgement = 'GOOD';
    } else {
      judgement = 'BAD';
    }

    closest.judged = true;
    closest.judgement = judgement;
    return { note: closest, judgement, deltaMs: closestDelta };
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
