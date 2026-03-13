import { LaneIndex } from './types';

export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 700;

export const LANE_WIDTHS: Record<number, number> = {
  0: 52,
  1: 42, 2: 36, 3: 42, 4: 36, 5: 42, 6: 36, 7: 42,
};

export const TOTAL_LANE_WIDTH = Object.values(LANE_WIDTHS).reduce((a, b) => a + b, 0);

/** Returns the X offset of a lane relative to the play area left edge */
export function getLaneOffset(lane: LaneIndex): number {
  let x = 0;
  for (let i = 0; i < lane; i++) {
    x += LANE_WIDTHS[i];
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

export const BASE_SCROLL_SPEED = 0.45;

export const LEAD_IN_MS = 2000;

/**
 * 本家IIDX準拠の緑数字計算
 * 参照: https://my.iesaba.com/posts/iidx-fhs-memo/
 *
 * Speed = BPM × HS × SUDDEN+換算倍率
 * SUDDEN+換算倍率 = 1000 / (1000 - 白数字)  ※白数字 = SUDDEN+のカバー量
 * 緑数字 = 174000 / Speed
 *
 * 本アプリでの対応:
 * - 白数字(SUDDEN+カバー量)は sudden パラメータに対応
 *   IIDXの白数字0-1000をCanvas上のピクセルに換算
 *   白数字 = (sudden / JUDGE_LINE_BASE_Y) * 1000
 * - LIFTは判定ラインを上げるだけで速度には影響しない(本家同様)
 *
 * 緑数字からHI-SPEEDを逆算:
 *   HS = 174000 / (greenNumber × BPM × SUDDEN+換算倍率)
 */

/** SUDDEN+のピクセル値からIIDXの白数字(0-1000)に換算 */
export function suddenToWhiteNumber(sudden: number, lift: number): number {
  const visibleBase = JUDGE_LINE_BASE_Y - lift;
  if (visibleBase <= 0) return 0;
  return Math.round((sudden / visibleBase) * 1000);
}

/** 白数字からSUDDEN+換算倍率を計算 */
export function suddenMultiplier(whiteNumber: number): number {
  if (whiteNumber >= 1000) return 10;
  return 1000 / (1000 - whiteNumber);
}

/** 緑数字 + BPM + SUDDEN+/LIFT → HI-SPEED値を計算 */
export function greenNumberToHiSpeed(greenNumber: number, bpm: number, lift: number, sudden: number): number {
  if (greenNumber <= 0 || bpm <= 0) return 1;
  const wn = suddenToWhiteNumber(sudden, lift);
  const sm = suddenMultiplier(wn);
  const hs = 174000 / (greenNumber * bpm * sm);
  return Math.max(0.5, Math.min(hs, 20));
}

/** HI-SPEED + BPM + SUDDEN+/LIFT → 緑数字を計算 */
export function hiSpeedToGreenNumber(hiSpeed: number, bpm: number, lift: number, sudden: number): number {
  if (hiSpeed <= 0 || bpm <= 0) return 999;
  const wn = suddenToWhiteNumber(sudden, lift);
  const sm = suddenMultiplier(wn);
  return Math.round(174000 / (bpm * hiSpeed * sm));
}

/** 緑数字から実際のpx/msスクロール速度を計算 (描画用) */
export function greenNumberToScrollSpeed(greenNumber: number, bpm: number, lift: number, sudden: number): number {
  const hs = greenNumberToHiSpeed(greenNumber, bpm, lift, sudden);
  return BASE_SCROLL_SPEED * hs;
}
