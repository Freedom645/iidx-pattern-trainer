import { LaneIndex } from './types';

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 700;

export const LANE_WIDTHS: Record<number, number> = {
  0: 52,
  1: 42, 2: 36, 3: 42, 4: 36, 5: 42, 6: 36, 7: 42,
};

export const TOTAL_LANE_WIDTH = Object.values(LANE_WIDTHS).reduce((a, b) => a + b, 0);

/** 1P lane order: SCR,1,2,3,4,5,6,7 */
const LANE_ORDER_1P: LaneIndex[] = [0, 1, 2, 3, 4, 5, 6, 7];
/** 2P lane order: 1,2,3,4,5,6,7,SCR (keys same, scratch on right) */
const LANE_ORDER_2P: LaneIndex[] = [1, 2, 3, 4, 5, 6, 7, 0];

/** Returns the X offset of a lane relative to the play area left edge */
export function getLaneOffset(lane: LaneIndex, is2P = false): number {
  const order = is2P ? LANE_ORDER_2P : LANE_ORDER_1P;
  let x = 0;
  for (const l of order) {
    if (l === lane) return x;
    x += LANE_WIDTHS[l];
  }
  return x;
}

export function getLaneColor(lane: LaneIndex): string {
  if (lane === 0) return '#cc2222';
  return lane % 2 === 1 ? '#e0e0e0' : '#4488ee';
}

export function getNoteFillColor(lane: LaneIndex): string {
  if (lane === 0) return '#ff3333';
  return lane % 2 === 1 ? '#ffffff' : '#5599ff';
}

export const JUDGE_LINE_BASE_Y = 640;
export const NOTE_HEIGHT = 8;

export const JUDGE_WINDOWS = {
  pgreat: 20,
  great: 40,
  good: 100,
  bad: 200,
};

export const MISS_THRESHOLD_MS = 200;

/** 緑数字1あたりの視認時間(ms) = 1000/600 */
const MS_PER_GREEN_NUMBER = 1000 / 600;

export const LEAD_IN_MS = 2000;

/**
 * 本家IIDX準拠の緑数字計算
 * 参照: https://note.com/masaoblue/n/n02ecb7426a76
 *
 * 緑数字の定義:
 *   緑数字 = ノーツが見えてから判定ラインに到達するまでの時間
 *   緑数字10 = 1/60秒、緑数字300 = 0.5秒、緑数字600 = 1.0秒
 *   → 視認時間(秒) = 緑数字 / 600
 *   → 視認時間(ms)  = 緑数字 * 1000 / 600
 *
 * 緑数字はBPMに依存しない。同じ緑数字なら同じ視認時間。
 *
 * HI-SPEED計算（表示用）:
 *   Speed = BPM × HS × SUDDEN+換算倍率
 *   緑数字 = 174000 / Speed
 *   HS = 174000 / (緑数字 × BPM × SUDDEN+換算倍率)
 *
 * スクロール速度:
 *   実スクロール速度 = BPM × HS ∝ 174000 / (緑数字 × SUDDEN+換算倍率)
 *   → BPMはキャンセルされ、速度はBPM非依存
 *   → pxPerMs = JUDGE_LINE_BASE_Y * 0.6 / (緑数字 × SUDDEN+換算倍率)
 *
 * SUDDEN+換算倍率 = 1000 / (1000 - 白数字)
 * LIFTは判定ラインを上げるだけで速度には影響しない(本家同様)
 */

/**
 * LIFT/SUDDEN+ は本家IIDX同様に白数字(0-1000)で管理する。
 * PlaySettings.lift = LIFT白数字 (0-1000)
 * PlaySettings.sudden = SUDDEN+白数字 (0-1000)
 */

/** LIFT白数字(0-1000)をピクセルに変換 */
export function liftToPixels(liftWN: number): number {
  return (liftWN / 1000) * JUDGE_LINE_BASE_Y;
}

/** SUDDEN+白数字(0-1000)をピクセルに変換（LIFT考慮） */
export function suddenToPixels(suddenWN: number, liftWN: number): number {
  const liftPx = liftToPixels(liftWN);
  const visibleArea = JUDGE_LINE_BASE_Y - liftPx;
  return (suddenWN / 1000) * visibleArea;
}

/** 白数字からSUDDEN+換算倍率を計算 */
export function suddenMultiplier(whiteNumber: number): number {
  if (whiteNumber >= 1000) return 10;
  return 1000 / (1000 - whiteNumber);
}

/** 緑数字 + BPM + SUDDEN+白数字 → HI-SPEED値を計算 (LIFTは速度に影響しない) */
export function greenNumberToHiSpeed(greenNumber: number, bpm: number, _lift: number, sudden: number): number {
  if (greenNumber <= 0 || bpm <= 0) return 1;
  const sm = suddenMultiplier(sudden);
  const hs = 174000 / (greenNumber * bpm * sm);
  return Math.max(0.5, Math.min(hs, 20));
}

/** HI-SPEED + BPM + SUDDEN+白数字 → 緑数字を計算 */
export function hiSpeedToGreenNumber(hiSpeed: number, bpm: number, _lift: number, sudden: number): number {
  if (hiSpeed <= 0 || bpm <= 0) return 999;
  const sm = suddenMultiplier(sudden);
  return Math.round(174000 / (bpm * hiSpeed * sm));
}

/**
 * 緑数字からスクロール速度(design px/ms)を計算。BPM非依存。
 *
 * 緑数字 = 視認時間(ms) / MS_PER_GREEN_NUMBER
 * 視認時間(ms) = 緑数字 * MS_PER_GREEN_NUMBER
 * 視認距離 = JUDGE_LINE_BASE_Y / SUDDEN+換算倍率
 * スクロール速度 = 視認距離 / 視認時間
 *   = JUDGE_LINE_BASE_Y / (SUDDEN+換算倍率 × 緑数字 × MS_PER_GREEN_NUMBER)
 *
 * LIFTは速度に影響しない（本家同様）
 */
export function greenNumberToScrollPxPerMs(greenNumber: number, sudden: number): number {
  if (greenNumber <= 0) return 1;
  const sm = suddenMultiplier(sudden);
  return JUDGE_LINE_BASE_Y / (sm * greenNumber * MS_PER_GREEN_NUMBER);
}
