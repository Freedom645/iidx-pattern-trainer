import { Chart, Note, LaneIndex, PatternType, GenerateOptions } from '../types';
import { LEAD_IN_MS } from '../constants';

interface BeatNote {
  lane: LaneIndex;
  beatTime: number;
}

export function generateChart(type: PatternType, opts: GenerateOptions): Chart {
  const beats = generateBeats(type, opts);
  return buildChart(beats, opts);
}

function buildChart(beats: BeatNote[], opts: GenerateOptions): Chart {
  const msPerBeat = 60000 / opts.bpm;
  const notes: Note[] = beats.map((b, i) => ({
    id: i,
    lane: b.lane,
    beatTime: b.beatTime,
    timeMs: LEAD_IN_MS + b.beatTime * msPerBeat,
    judged: false,
    judgement: null,
  }));

  notes.sort((a, b) => a.timeMs - b.timeMs);
  return { bpm: opts.bpm, notes, totalMeasures: opts.measures };
}

function generateBeats(type: PatternType, opts: GenerateOptions): BeatNote[] {
  switch (type) {
    case 'same-color-stairs': return sameColorStairs(opts);
    case 'mixed-color-stairs': return mixedColorStairs(opts);
    case 'trill': return trill(opts);
    case 'double-trill': return doubleTrill(opts);
    case 'chord': return chord(opts);
    case 'random': return random(opts);
    case 'scratch-mix': return scratchMix(opts);
  }
}

const WHITE_LANES: LaneIndex[] = [1, 3, 5, 7];
// Blue lanes: [2, 4, 6] - used implicitly in mixed patterns via ALL_KEY_LANES
const ALL_KEY_LANES: LaneIndex[] = [1, 2, 3, 4, 5, 6, 7];

function sameColorStairs(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const ascending = m % 2 === 0;
    const lanes = ascending ? WHITE_LANES : [...WHITE_LANES].reverse();
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      beats.push({ lane: lanes[i % lanes.length], beatTime: pos });
      pos += step;
    }
  }
  return beats;
}

function mixedColorStairs(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const ascending = m % 2 === 0;
    const lanes = ascending ? ALL_KEY_LANES : [...ALL_KEY_LANES].reverse();
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      beats.push({ lane: lanes[i % lanes.length], beatTime: pos });
      pos += step;
    }
  }
  return beats;
}

function trill(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;
  const laneA: LaneIndex = 1;
  const laneB: LaneIndex = 3;

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      beats.push({ lane: i % 2 === 0 ? laneA : laneB, beatTime: pos });
      pos += step;
    }
  }
  return beats;
}

function doubleTrill(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;
  const pairA: LaneIndex[] = [1, 3];
  const pairB: LaneIndex[] = [5, 7];

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      const pair = i % 2 === 0 ? pairA : pairB;
      for (const lane of pair) {
        beats.push({ lane, beatTime: pos });
      }
      pos += step;
    }
  }
  return beats;
}

function chord(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;
  const chords: LaneIndex[][] = [
    [1, 3], [2, 4, 6], [1, 5, 7], [3, 5], [1, 3, 5, 7], [2, 6], [1, 4, 7],
  ];

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      const c = chords[(m * notesPerMeasure + i) % chords.length];
      for (const lane of c) {
        beats.push({ lane, beatTime: pos });
      }
      pos += step;
    }
  }
  return beats;
}

function random(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  let prevLane: LaneIndex = ALL_KEY_LANES[0];
  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      let lane: LaneIndex;
      do {
        lane = ALL_KEY_LANES[Math.floor(Math.random() * ALL_KEY_LANES.length)];
      } while (lane === prevLane);
      beats.push({ lane, beatTime: pos });
      prevLane = lane;
      pos += step;
    }
  }
  return beats;
}

function scratchMix(opts: GenerateOptions): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      if (i % 4 === 0) {
        beats.push({ lane: 0, beatTime: pos });
      }
      const keyLane = ALL_KEY_LANES[i % ALL_KEY_LANES.length];
      beats.push({ lane: keyLane, beatTime: pos });
      pos += step;
    }
  }
  return beats;
}
