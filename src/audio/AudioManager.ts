import { LaneIndex, Judgement } from '../types';

export class AudioManager {
  private ctx: AudioContext | null = null;

  init(): void {
    this.ctx = new AudioContext();
  }

  playKeySound(lane: LaneIndex): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    const freq = lane === 0 ? 200 : 400 + lane * 80;
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  playJudgeSound(judgement: Judgement): void {
    if (!this.ctx) return;
    if (judgement === 'POOR') return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    const freqMap: Record<string, number> = {
      PGREAT: 880, GREAT: 660, GOOD: 440, BAD: 220,
    };
    osc.type = 'sine';
    osc.frequency.value = freqMap[judgement] ?? 440;
    gain.gain.value = 0.05;
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.06);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.06);
  }

  playMetronomeTick(): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.type = 'sine';
    osc.frequency.value = 1000;
    gain.gain.value = 0.03;
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.03);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.03);
  }
}
