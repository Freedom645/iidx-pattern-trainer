import { Note, Judgement, PlaySettings, LaneIndex } from '../types';
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, LANE_WIDTHS, TOTAL_LANE_WIDTH,
  getLaneOffset, getLaneColor, getNoteFillColor,
  JUDGE_LINE_BASE_Y, NOTE_HEIGHT, LEAD_IN_MS,
  greenNumberToHiSpeed, greenNumberToScrollPxPerMs,
  liftToPixels, suddenToPixels,
} from '../constants';

export interface GameRenderState {
  settings: PlaySettings;
  bpm: number;
  totalMeasures: number;
  notes: Note[];
  currentMs: number;
  combo: number;
  score: number;
  maxCombo: number;
  lastJudgement: Judgement | null;
  lastJudgeTime: number;
  lastDeltaMs: number; // signed: negative=FAST, positive=SLOW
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
    const is2P = settings.playSide === '2P';
    // HI-SPEED is for display only; scroll speed is derived directly from green number
    const hiSpeed = greenNumberToHiSpeed(settings.greenNumber, state.bpm, settings.lift, settings.sudden);

    // Scale factor: fit CANVAS_HEIGHT (design coords) into actual canvas height
    const sy = ch / CANVAS_HEIGHT;
    const laneScale = sy;
    const scaledLaneWidth = Math.round(TOTAL_LANE_WIDTH * laneScale);
    const areaLeft = Math.round((cw - scaledLaneWidth) / 2);

    // Convert white numbers to scaled pixels
    const liftPx = liftToPixels(settings.lift) * sy;
    const suddenPx = suddenToPixels(settings.sudden, settings.lift) * sy;
    const judgeLineY = Math.round(JUDGE_LINE_BASE_Y * sy - liftPx);
    // Scroll speed: BPM-independent, derived from green number definition
    const pxPerMs = greenNumberToScrollPxPerMs(settings.greenNumber, settings.sudden) * sy;
    const noteH = Math.round(NOTE_HEIGHT * sy);

    // Helper: lane X and width in scaled coordinates
    const laneX = (lane: LaneIndex) => areaLeft + Math.round(getLaneOffset(lane, is2P) * laneScale);
    const laneW = (lane: LaneIndex) => Math.round(LANE_WIDTHS[lane] * laneScale);

    // Background
    ctx.fillStyle = '#111';
    ctx.fillRect(areaLeft, 0, scaledLaneWidth, ch);

    // Lane separators and backgrounds
    for (let i = 0; i <= 7; i++) {
      const lane = i as LaneIndex;
      const lx = laneX(lane);
      const w = laneW(lane);
      const baseColor = getLaneColor(lane);

      ctx.fillStyle = state.lanePressed(lane) ? baseColor + '30' : baseColor + '10';
      ctx.fillRect(lx, 0, w, ch);

      if (state.lanePressed(lane)) {
        ctx.fillStyle = baseColor + '40';
        ctx.fillRect(lx, judgeLineY - Math.round(60 * sy), w, Math.round(60 * sy));
      }

      ctx.fillStyle = '#333';
      ctx.fillRect(lx, 0, 1, ch);
    }
    ctx.fillStyle = '#333';
    ctx.fillRect(areaLeft + scaledLaneWidth, 0, 1, ch);

    // Measure lines
    const msPerMeasure = (60000 / state.bpm) * 4; // 4 beats per measure
    for (let m = 0; m <= state.totalMeasures; m++) {
      const measureMs = LEAD_IN_MS + m * msPerMeasure;
      const deltaMs = measureMs - state.currentMs;
      const lineY = judgeLineY - (deltaMs * pxPerMs);
      if (lineY < suddenPx || lineY > judgeLineY + noteH) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(areaLeft, Math.round(lineY), scaledLaneWidth, 1);
    }

    // Notes
    for (const note of state.notes) {
      if (note.judged) continue;
      const deltaMs = note.timeMs - state.currentMs;
      const noteY = judgeLineY - (deltaMs * pxPerMs);

      if (noteY > judgeLineY + noteH) continue; // don't draw below judge line
      if (noteY < -noteH) continue;
      if (noteY < suddenPx) continue;

      const nx = laneX(note.lane);
      const w = laneW(note.lane);

      ctx.fillStyle = getNoteFillColor(note.lane);
      ctx.fillRect(nx, noteY - noteH / 2, w, noteH);

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(nx, noteY - noteH / 2, w, 2);
    }

    // Judge line
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(areaLeft, judgeLineY - 1, scaledLaneWidth, 3);

    // Sudden+ cover
    if (suddenPx > 0) {
      ctx.fillStyle = '#000000cc';
      ctx.fillRect(areaLeft, 0, scaledLaneWidth, suddenPx);
    }

    // Lift area (covers from judge line to bottom)
    if (liftPx > 0) {
      ctx.fillStyle = '#000000dd';
      ctx.fillRect(areaLeft, judgeLineY + 2, scaledLaneWidth, ch - judgeLineY);
    }

    // Bottom area below original judge line position (always dark)
    const baseJudgeY = Math.round(JUDGE_LINE_BASE_Y * sy);
    ctx.fillStyle = '#000000';
    ctx.fillRect(areaLeft, baseJudgeY + 2, scaledLaneWidth, ch - baseJudgeY);

    // Judge text + Combo (IIDX style: centered in visible play field)
    const visibleTop = suddenPx;
    const visibleBottom = judgeLineY;
    const fieldCenterY = (visibleTop + visibleBottom) / 2 + (visibleBottom - visibleTop) * 0.12;
    const fontSize = Math.round(28 * sy);
    const comboFontSize = Math.round(36 * sy);

    if (state.lastJudgement && state.currentMs - state.lastJudgeTime < 600) {
      const elapsed = state.currentMs - state.lastJudgeTime;
      const alpha = elapsed < 400 ? 1 : 1 - (elapsed - 400) / 200;
      ctx.globalAlpha = alpha;

      // FAST/SLOW (above judgement text)
      if (state.lastJudgement !== 'POOR' && state.lastDeltaMs !== 0) {
        const fsFontSize = Math.round(16 * sy);
        ctx.font = `bold ${fsFontSize}px "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = 'center';
        if (state.lastDeltaMs < 0) {
          ctx.fillStyle = '#4488ff';
          ctx.fillText('FAST', cw / 2, fieldCenterY - Math.round(24 * sy));
        } else {
          ctx.fillStyle = '#ff4444';
          ctx.fillText('SLOW', cw / 2, fieldCenterY - Math.round(24 * sy));
        }
      }

      // Judgement text
      ctx.fillStyle = JUDGE_COLORS[state.lastJudgement];
      ctx.font = `bold ${fontSize}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(state.lastJudgement, cw / 2, fieldCenterY);
      ctx.globalAlpha = 1;
    }

    if (state.combo > 1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${comboFontSize}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(state.combo), cw / 2, fieldCenterY + Math.round(38 * sy));
    }

    // HUD
    const hudFontSize = Math.max(12, Math.round(12 * sy));
    ctx.textAlign = 'left';
    ctx.font = `${hudFontSize}px monospace`;
    const hudX = areaLeft + Math.round(6 * sy);
    const topY = Math.max(suddenPx + Math.round(18 * sy), Math.round(18 * sy));
    ctx.fillStyle = '#888';
    ctx.fillText(`BPM ${state.bpm} | GN ${settings.greenNumber} | HS ${hiSpeed.toFixed(2)}`, hudX, topY);

    ctx.textAlign = 'right';
    ctx.font = `bold ${Math.max(14, Math.round(14 * sy))}px monospace`;
    ctx.fillStyle = '#00d4ff';
    ctx.fillText(`${state.score}`, areaLeft + scaledLaneWidth - Math.round(6 * sy), topY);
    ctx.textAlign = 'left';

    // Judge counts on the right side
    const sideX = areaLeft + scaledLaneWidth + Math.round(14 * sy);
    const countFontSize = Math.max(12, Math.round(12 * sy));
    if (sideX + 100 < cw) {
      ctx.font = `${countFontSize}px monospace`;
      let countY = Math.round(100 * sy);
      for (const j of ['PGREAT', 'GREAT', 'GOOD', 'BAD', 'POOR'] as Judgement[]) {
        ctx.fillStyle = JUDGE_COLORS[j];
        ctx.fillText(`${j}: ${state.counts[j]}`, sideX, countY);
        countY += Math.round(18 * sy);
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
    const pxPerMs = greenNumberToScrollPxPerMs(greenNumber, sudden);

    const liftPx = liftToPixels(lift);
    const suddenPx = suddenToPixels(sudden, lift);

    const areaLeft = Math.round((CANVAS_WIDTH - TOTAL_LANE_WIDTH) / 2 * scaleX);
    const laneWidth = Math.round(TOTAL_LANE_WIDTH * scaleX);
    const judgeY = Math.round((JUDGE_LINE_BASE_Y - liftPx) * scaleY);
    const suddenY = Math.round(suddenPx * scaleY);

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
      const rawY = (JUDGE_LINE_BASE_Y - liftPx) - (deltaMs * pxPerMs);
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
    if (suddenPx > 0) {
      ctx.fillStyle = '#000000dd';
      ctx.fillRect(areaLeft, 0, laneWidth, suddenY);
      ctx.fillStyle = '#ff8800';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SUD+', areaLeft + laneWidth / 2, Math.max(suddenY - 3, 10));
    }

    // Lift area
    if (liftPx > 0) {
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
