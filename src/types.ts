export type LaneIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Note {
  id: number;
  lane: LaneIndex;
  beatTime: number;
  timeMs: number;
  judged: boolean;
  judgement: Judgement | null;
}

export type Judgement = 'PGREAT' | 'GREAT' | 'GOOD' | 'BAD' | 'POOR';

export interface Chart {
  bpm: number;
  notes: Note[];
  totalMeasures: number;
}

export type PatternType =
  | 'same-color-stairs'
  | 'mixed-color-stairs'
  | 'trill'
  | 'double-trill'
  | 'chord'
  | 'random'
  | 'scratch-mix';

export type PlaySide = '1P' | '2P';

export interface PlaySettings {
  greenNumber: number;
  lift: number;
  sudden: number;
  metronome: boolean;
  playSide: PlaySide;
  judgeOffset: number; // ms: positive = notes judged later, negative = earlier
}

export type GamepadMapping = Record<number, LaneIndex>;

export interface JudgeResult {
  note: Note;
  judgement: Judgement;
  deltaMs: number;
}

export interface InputEvent {
  lane: LaneIndex;
  pressed: boolean;
  timestampMs: number;
}

export interface GenerateOptions {
  bpm: number;
  measures: number;
  division: number;
}
