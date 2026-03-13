import { Note, Judgement, PlaySettings, LaneIndex } from '../types';
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, LANE_WIDTHS, TOTAL_LANE_WIDTH,
  getLaneOffset, getLaneColor, getNoteFillColor,
  JUDGE_LINE_BASE_Y, NOTE_HEIGHT, BASE_SCROLL_SPEED,
  greenNumberToHiSpeed,
} from '../constants';

export interface GameRenderState {
  settings: PlaySettings;
  bpm: number;
  notes: Note[];
  currentMs: number;
  combo: number;
  score: number;
  maxCombo: number;
  lastJudgement: Judgement | null;
  lastJudgeTime: number;
  lanePressed: (lane: LaneIndex) => boolean;
  counts: Record<Judgement, number>;
}

const JUDGE_COLORS: Record<Judgement, string> = {
  PGREAT: '#ffee00',
  GREAT: '#ffaa00',
  GOOD: '#00cc44',
  BAD: '#cc44ff',
  POOR: '#cc0000',
};

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private canvasEl: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvasEl = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  draw(state: GameRenderState): void {
    const cw = this.canvasEl.width;
    const ch = this.canvasEl.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, cw, ch);

    const { settings } = state;
    const hiSpeed = greenNumberToHiSpeed(settings.greenNumber, state.bpm, settings.lift, settings.sudden);
    const judgeLineY = JUDGE_LINE_BASE_Y - settings.lift;
    const pxPerMs = BASE_SCROLL_SPEED * hiSpeed;
    const areaLeft = Math.round((cw - TOTAL_LANE_WIDTH) / 2);

    // Background
    ctx.fillStyle = '#111';
    ctx.fillRect(areaLeft, 0, TOTAL_LANE_WIDTH, ch);

    // Lane separators and backgrounds
    for (let i = 0; i <= 7; i++) {
      const lane = i as LaneIndex;
      const lx = areaLeft + getLaneOffset(lane);
      const w = LANE_WIDTHS[lane];
      const baseColor = getLaneColor(lane);

      ctx.fillStyle = state.lanePressed(lane) ? baseColor + '30' : baseColor + '10';
      ctx.fillRect(lx, 0, w, ch);

      if (state.lanePressed(lane)) {
        ctx.fillStyle = baseColor + '40';
        ctx.fillRect(lx, judgeLineY - 60, w, 60);
      }

      ctx.fillStyle = '#333';
      ctx.fillRect(lx, 0, 1, ch);
    }
    ctx.fillStyle = '#333';
    ctx.fillRect(areaLeft + TOTAL_LANE_WIDTH, 0, 1, ch);

    // Notes
    for (const note of state.notes) {
      if (note.judged) continue;
      const deltaMs = note.timeMs - state.currentMs;
      const noteY = judgeLineY - (deltaMs * pxPerMs);

      if (noteY > ch + NOTE_HEIGHT) continue;
      if (noteY < -NOTE_HEIGHT) continue;
      if (noteY < settings.sudden) continue;

      const nx = areaLeft + getLaneOffset(note.lane);
      const w = LANE_WIDTHS[note.lane];

      ctx.fillStyle = getNoteFillColor(note.lane);
      ctx.fillRect(nx, noteY - NOTE_HEIGHT / 2, w, NOTE_HEIGHT);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(nx, noteY - NOTE_HEIGHT / 2, w, 2);
    }

    // Judge line
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(areaLeft, judgeLineY - 1, TOTAL_LANE_WIDTH, 3);

    // Sudden+ cover
    if (settings.sudden > 0) {
      ctx.fillStyle = '#000000cc';
      ctx.fillRect(areaLeft, 0, TOTAL_LANE_WIDTH, settings.sudden);
    }

    // Lift area
    if (settings.lift > 0) {
      ctx.fillStyle = '#000000dd';
      ctx.fillRect(areaLeft, judgeLineY + 2, TOTAL_LANE_WIDTH, settings.lift + 60);
    }

    // Judge text
    if (state.lastJudgement && state.currentMs - state.lastJudgeTime < 500) {
      const alpha = 1 - (state.currentMs - state.lastJudgeTime) / 500;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = JUDGE_COLORS[state.lastJudgement];
      ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.lastJudgement, cw / 2, judgeLineY + 50);
      ctx.globalAlpha = 1;
    }

    // Combo
    if (state.combo > 1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(state.combo), cw / 2, judgeLineY + 90);
      ctx.font = '13px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#aaa';
      ctx.fillText('COMBO', cw / 2, judgeLineY + 106);
    }

    // HUD
    ctx.textAlign = 'left';
    ctx.font = '12px monospace';
    const hudX = areaLeft + 6;
    const topY = Math.max(settings.sudden + 18, 18);
    ctx.fillStyle = '#888';
    ctx.fillText(`BPM ${state.bpm} | GN ${settings.greenNumber} | HS ${hiSpeed.toFixed(2)}`, hudX, topY);

    ctx.textAlign = 'right';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#00d4ff';
    ctx.fillText(`${state.score}`, areaLeft + TOTAL_LANE_WIDTH - 6, topY);
    ctx.textAlign = 'left';

    // Judge counts on the right side
    const sideX = areaLeft + TOTAL_LANE_WIDTH + 14;
    if (sideX + 100 < cw) {
      ctx.font = '12px monospace';
      let sy = 100;
      for (const j of ['PGREAT', 'GREAT', 'GOOD', 'BAD', 'POOR'] as Judgement[]) {
        ctx.fillStyle = JUDGE_COLORS[j];
        ctx.fillText(`${j}: ${state.counts[j]}`, sideX, sy);
        sy += 18;
      }
    }
  }
}

/**
 * Animated preview: draws lanes with scrolling notes to visualize speed settings
 */
export class PreviewRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId = 0;
  private startTime = 0;
  private running = false;

  private _greenNumber = 300;
  private _bpm = 150;
  private _lift = 0;
  private _sudden = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.startTime = performance.now();
    this.tick();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  update(greenNumber: number, bpm: number, lift: number, sudden: number): void {
    this._greenNumber = greenNumber;
    this._bpm = bpm;
    this._lift = lift;
    this._sudden = sudden;
  }

  private tick = (): void => {
    if (!this.running) return;
    this.drawFrame();
    this.rafId = requestAnimationFrame(this.tick);
  };

  private drawFrame(): void {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const scaleY = h / CANVAS_HEIGHT;
    const scaleX = w / CANVAS_WIDTH;

    const lift = this._lift;
    const sudden = this._sudden;
    const bpm = this._bpm;
    const greenNumber = this._greenNumber;

    const hiSpeed = greenNumberToHiSpeed(greenNumber, bpm, lift, sudden);
    const pxPerMs = BASE_SCROLL_SPEED * hiSpeed;

    const areaLeft = Math.round((CANVAS_WIDTH - TOTAL_LANE_WIDTH) / 2 * scaleX);
    const laneWidth = Math.round(TOTAL_LANE_WIDTH * scaleX);
    const judgeY = Math.round((JUDGE_LINE_BASE_Y - lift) * scaleY);
    const suddenY = Math.round(sudden * scaleY);

    const elapsed = performance.now() - this.startTime;

    // Background
    ctx.fillStyle = '#111';
    ctx.fillRect(areaLeft, 0, laneWidth, h);

    // Lane separators
    for (let i = 0; i <= 7; i++) {
      const lane = i as LaneIndex;
      const lx = areaLeft + Math.round(getLaneOffset(lane) * scaleX);
      const lw = Math.round(LANE_WIDTHS[lane] * scaleX);
      const baseColor = getLaneColor(lane);
      ctx.fillStyle = baseColor + '12';
      ctx.fillRect(lx, 0, lw, h);
      ctx.fillStyle = '#333';
      ctx.fillRect(lx, 0, 1, h);
    }

    // Scrolling notes (8th notes cycling through lanes)
    const msPerBeat = 60000 / bpm;
    const noteInterval = msPerBeat / 2;
    const ALL_LANES: LaneIndex[] = [1, 3, 5, 7, 2, 4, 6];
    const noteH = Math.max(3, Math.round(NOTE_HEIGHT * scaleY));

    for (let ni = -30; ni < 50; ni++) {
      const noteTimeOffset = ni * noteInterval;
      const deltaMs = noteTimeOffset - elapsed;
      const rawY = (JUDGE_LINE_BASE_Y - lift) - (deltaMs * pxPerMs);
      const noteY = Math.round(rawY * scaleY);

      if (noteY > h + noteH || noteY < -noteH) continue;
      if (noteY < suddenY) continue;

      const lane = ALL_LANES[((ni % ALL_LANES.length) + ALL_LANES.length) % ALL_LANES.length];
      const noteX = areaLeft + Math.round(getLaneOffset(lane) * scaleX);
      const noteW = Math.round(LANE_WIDTHS[lane] * scaleX);

      // Fade below judge line
      if (noteY > judgeY) {
        ctx.globalAlpha = Math.max(0, 1 - (noteY - judgeY) / 30) * 0.7;
      } else {
        ctx.globalAlpha = 0.85;
      }

      ctx.fillStyle = getNoteFillColor(lane);
      ctx.fillRect(noteX, noteY - noteH / 2, noteW, noteH);

      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(noteX, noteY - noteH / 2, noteW, 1);
    }
    ctx.globalAlpha = 1;

    // Judge line
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(areaLeft, judgeY - 1, laneWidth, 2);

    // Sudden+ cover
    if (sudden > 0) {
      ctx.fillStyle = '#000000dd';
      ctx.fillRect(areaLeft, 0, laneWidth, suddenY);
      ctx.fillStyle = '#ff8800';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SUD+', areaLeft + laneWidth / 2, Math.max(suddenY - 3, 10));
    }

    // Lift area
    if (lift > 0) {
      ctx.fillStyle = '#000000dd';
      ctx.fillRect(areaLeft, judgeY + 1, laneWidth, h - judgeY);
      ctx.fillStyle = '#ff8800';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LIFT', areaLeft + laneWidth / 2, judgeY + 13);
    }

    // Info overlay
    ctx.fillStyle = '#00ff44';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`GN ${greenNumber}`, areaLeft + laneWidth / 2, h - 6);

    ctx.fillStyle = '#aaa';
    ctx.font = '9px monospace';
    ctx.fillText(`HS ${hiSpeed.toFixed(2)}`, areaLeft + laneWidth / 2, h - 18);
  }
}
