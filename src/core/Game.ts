import { Chart, Note, Judgement, PlaySettings, LaneIndex, GamepadMapping } from '../types';
import { InputManager } from '../input/InputManager';
import { JudgeManager } from '../judge/JudgeManager';
import { AudioManager } from '../audio/AudioManager';
import { Renderer } from '../renderer/Renderer';

export interface GameResult {
  counts: Record<Judgement, number>;
  maxCombo: number;
  score: number;
  totalNotes: number;
  meanDeltaMs: number;   // average signed delta (excluding POOR)
  fastCount: number;
  slowCount: number;
}

export class Game {
  private input: InputManager;
  private judge: JudgeManager;
  private audio: AudioManager;
  private renderer: Renderer;

  private chart!: Chart;
  private settings!: PlaySettings;
  private startTime = 0;
  private rafId = 0;
  private running = false;

  private combo = 0;
  private maxCombo = 0;
  private score = 0;
  private counts: Record<Judgement, number> = {
    PGREAT: 0, GREAT: 0, GOOD: 0, BAD: 0, POOR: 0,
  };
  private lastJudgement: Judgement | null = null;
  private lastJudgeTime = 0;
  private lastDeltaMs = 0; // signed: negative=FAST, positive=SLOW
  private headIndex = 0;

  // FAST/SLOW tracking
  private deltaSum = 0;
  private deltaCount = 0;
  private fastCount = 0;
  private slowCount = 0;

  // Metronome
  private lastMetronomeBeat = -1;

  private onFinish: ((result: GameResult) => void) | null = null;

  constructor(canvas: HTMLCanvasElement, gamepadMapping?: GamepadMapping, gamepadIndex?: number | null) {
    this.input = new InputManager(gamepadMapping, gamepadIndex);
    this.judge = new JudgeManager();
    this.audio = new AudioManager();
    this.renderer = new Renderer(canvas);
  }

  start(chart: Chart, settings: PlaySettings, onFinish: (result: GameResult) => void): void {
    this.chart = chart;
    this.settings = settings;
    this.onFinish = onFinish;

    this.combo = 0;
    this.maxCombo = 0;
    this.score = 0;
    this.counts = { PGREAT: 0, GREAT: 0, GOOD: 0, BAD: 0, POOR: 0 };
    this.lastJudgement = null;
    this.lastJudgeTime = 0;
    this.lastDeltaMs = 0;
    this.headIndex = 0;
    this.deltaSum = 0;
    this.deltaCount = 0;
    this.fastCount = 0;
    this.slowCount = 0;
    this.lastMetronomeBeat = -1;

    for (const note of chart.notes) {
      note.judged = false;
      note.judgement = null;
    }

    this.audio.init();
    this.startTime = performance.now();
    this.running = true;
    this.rafId = requestAnimationFrame(this.loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.input.destroy();
  }

  private loop = (): void => {
    if (!this.running) return;

    const currentMs = performance.now() - this.startTime;
    const activeNotes = this.getActiveNotes(currentMs);

    // Process input
    const inputs = this.input.poll();
    for (const input of inputs) {
      if (input.pressed) {
        this.audio.playKeySound(input.lane);
        const adjustedTime = input.timestampMs - this.startTime;
        const result = this.judge.evaluate(input.lane, adjustedTime, activeNotes, this.settings.judgeOffset);
        if (result) {
          this.applyJudgement(result.judgement, currentMs, result.deltaMs);
        }
      }
    }

    // Check misses
    this.judge.checkMisses(currentMs, activeNotes, () => {
      this.applyJudgement('POOR', currentMs);
    });

    // Metronome
    if (this.settings.metronome) {
      const msPerBeat = 60000 / this.chart.bpm;
      const currentBeat = Math.floor(currentMs / msPerBeat);
      if (currentBeat > this.lastMetronomeBeat && currentMs > 0) {
        this.lastMetronomeBeat = currentBeat;
        this.audio.playMetronomeTick();
      }
    }

    // Render
    this.renderer.draw({
      settings: this.settings,
      bpm: this.chart.bpm,
      totalMeasures: this.chart.totalMeasures,
      notes: activeNotes,
      currentMs,
      combo: this.combo,
      score: this.score,
      maxCombo: this.maxCombo,
      lastJudgement: this.lastJudgement,
      lastJudgeTime: this.lastJudgeTime,
      lastDeltaMs: this.lastDeltaMs,
      lanePressed: (lane: LaneIndex) => this.input.isLanePressed(lane),
      counts: this.counts,
    });

    // Check if finished
    const lastNoteTime = this.chart.notes[this.chart.notes.length - 1]?.timeMs ?? 0;
    if (currentMs > lastNoteTime + 2000) {
      this.finish();
      return;
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private getActiveNotes(currentMs: number): Note[] {
    const WINDOW = 5000;
    const result: Note[] = [];
    for (let i = this.headIndex; i < this.chart.notes.length; i++) {
      const note = this.chart.notes[i];
      if (note.timeMs < currentMs - WINDOW) {
        if (note.judged) this.headIndex = i + 1;
        continue;
      }
      if (note.timeMs > currentMs + WINDOW) break;
      result.push(note);
    }
    return result;
  }

  private applyJudgement(judgement: Judgement, currentMs: number, deltaMs = 0): void {
    this.counts[judgement]++;
    this.lastJudgement = judgement;
    this.lastJudgeTime = currentMs;
    this.lastDeltaMs = deltaMs;

    // Track FAST/SLOW (exclude POOR/miss)
    if (judgement !== 'POOR') {
      this.deltaSum += deltaMs;
      this.deltaCount++;
      if (deltaMs < 0) this.fastCount++;
      else if (deltaMs > 0) this.slowCount++;
    }

    if (judgement === 'PGREAT' || judgement === 'GREAT') {
      this.combo++;
    } else {
      this.combo = 0;
    }
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }

    const scoreMap: Record<Judgement, number> = {
      PGREAT: 2, GREAT: 1, GOOD: 0, BAD: 0, POOR: 0,
    };
    this.score += scoreMap[judgement];
  }

  private finish(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.input.destroy();

    if (this.onFinish) {
      this.onFinish({
        counts: { ...this.counts },
        maxCombo: this.maxCombo,
        score: this.score,
        totalNotes: this.chart.notes.length,
        meanDeltaMs: this.deltaCount > 0 ? this.deltaSum / this.deltaCount : 0,
        fastCount: this.fastCount,
        slowCount: this.slowCount,
      });
    }
  }
}
