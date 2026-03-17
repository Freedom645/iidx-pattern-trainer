import { Chart, Note, LaneIndex, PatternType, GenerateOptions, ChartOption } from '../types';
import { LEAD_IN_MS } from '../constants';

// ─── Pattern Catalog ───

export interface PatternEntry {
  id: string;
  label: string;
}

export interface SubcategoryEntry {
  id: string;
  label: string;
  patterns: PatternEntry[];
}

export interface CategoryEntry {
  id: string;
  label: string;
  subcategories: SubcategoryEntry[];
}

export const PATTERN_CATALOG: CategoryEntry[] = [
  {
    id: 'stairs', label: '階段',
    subcategories: [
      {
        id: 'same-color', label: '同色階段',
        patterns: [
          { id: 'same-black', label: '黒鍵' },
          { id: 'same-white', label: '白鍵' },
          { id: 'same-black-spiral', label: '黒鍵螺旋' },
          { id: 'same-white-spiral', label: '白鍵螺旋' },
        ],
      },
      {
        id: 'pure', label: '純正階段',
        patterns: [
          { id: 'pure-3', label: '3連' },
          { id: 'pure-4', label: '4連' },
          { id: 'pure-5', label: '5連' },
          { id: 'pure-6', label: '6連' },
          { id: 'pure-7', label: '7連' },
          { id: 'pure-3-spiral', label: '3連螺旋' },
          { id: 'pure-4-spiral', label: '4連螺旋' },
          { id: 'pure-5-spiral', label: '5連螺旋' },
          { id: 'pure-6-spiral', label: '6連螺旋' },
          { id: 'pure-7-spiral', label: '7連螺旋' },
        ],
      },
      {
        id: 'mixed-stair', label: '混色階段',
        patterns: [
          { id: 'mixed-wb', label: '白2-黒2' },
          { id: 'mixed-bw', label: '黒2-白2' },
        ],
      },
    ],
  },
  {
    id: 'chords', label: '同時押し',
    subcategories: [
      {
        id: 'chord-2', label: '2個同時',
        patterns: [
          { id: 'chord-2-same', label: '同色' },
          { id: 'chord-2-keima', label: '桂馬押し' },
          { id: 'chord-2-adj', label: '隣接' },
        ],
      },
      {
        id: 'chord-3', label: '3個同時',
        patterns: [
          { id: 'chord-3-mixed', label: 'ミックス' },
        ],
      },
      {
        id: 'chord-4', label: '4個同時',
        patterns: [
          { id: 'chord-4-mixed', label: 'ミックス' },
        ],
      },
    ],
  },
  {
    id: 'trills', label: 'トリル',
    subcategories: [
      {
        id: 'single-trill', label: '単トリル',
        patterns: [
          { id: 'trill-same', label: '同色' },
          { id: 'trill-mixed', label: '混色' },
        ],
      },
      {
        id: 'trill-1.5', label: '1.5重トリル',
        patterns: [
          { id: 'trill15-ww', label: '白2-白1' },
          { id: 'trill15-wb', label: '白2-黒1' },
          { id: 'trill15-bw', label: '黒2-白1' },
          { id: 'trill15-bb', label: '黒2-黒1' },
        ],
      },
      {
        id: 'double-trill', label: '二重トリル',
        patterns: [
          { id: 'dtrill-ww', label: '白2-白2' },
          { id: 'dtrill-wb', label: '白2-黒2' },
          { id: 'dtrill-bb', label: '黒2-黒2' },
        ],
      },
    ],
  },
  {
    id: 'other', label: 'その他',
    subcategories: [
      {
        id: 'random', label: '乱打',
        patterns: [
          { id: 'random', label: '乱打' },
        ],
      },
      {
        id: 'scratch', label: '皿複合',
        patterns: [
          { id: 'scratch-mix', label: '皿複合' },
        ],
      },
    ],
  },
];

// ─── Lane sets ───

const WHITE_LANES: LaneIndex[] = [1, 3, 5, 7];
const BLACK_LANES: LaneIndex[] = [2, 4, 6];
const ALL_KEY_LANES: LaneIndex[] = [1, 2, 3, 4, 5, 6, 7];

// ─── Beat generation ───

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
  // ─── Same-color stairs ───
  if (type === 'same-black') return repeatSequence(opts, [2, 4, 6] as LaneIndex[]);
  if (type === 'same-white') return repeatSequence(opts, [1, 3, 5, 7] as LaneIndex[]);
  if (type === 'same-black-spiral') return repeatSequence(opts, spiralOf([2, 4, 6] as LaneIndex[]));
  if (type === 'same-white-spiral') return repeatSequence(opts, spiralOf([1, 3, 5, 7] as LaneIndex[]));

  // ─── Pure stairs ───
  if (type === 'pure-3') return repeatSequence(opts, seqRange(1, 3));
  if (type === 'pure-4') return repeatSequence(opts, seqRange(1, 4));
  if (type === 'pure-5') return repeatSequence(opts, seqRange(1, 5));
  if (type === 'pure-6') return repeatSequence(opts, seqRange(1, 6));
  if (type === 'pure-7') return repeatSequence(opts, seqRange(1, 7));
  if (type === 'pure-3-spiral') return repeatSequence(opts, spiralOf(seqRange(1, 3)));
  if (type === 'pure-4-spiral') return repeatSequence(opts, spiralOf(seqRange(1, 4)));
  if (type === 'pure-5-spiral') return repeatSequence(opts, spiralOf(seqRange(1, 5)));
  if (type === 'pure-6-spiral') return repeatSequence(opts, spiralOf(seqRange(1, 6)));
  if (type === 'pure-7-spiral') return repeatSequence(opts, spiralOf(seqRange(1, 7)));

  // ─── Mixed-color stairs ───
  if (type === 'mixed-wb') return repeatSequence(opts, [1, 3, 4, 6] as LaneIndex[]);
  if (type === 'mixed-bw') return repeatSequence(opts, [2, 4, 5, 7] as LaneIndex[]);

  // ─── Chords ───
  if (type === 'chord-2-same') return chordPattern(opts, getSameColorChords(2));
  if (type === 'chord-2-keima') return chordPattern(opts, getKeimaChords());
  if (type === 'chord-2-adj') return chordPattern(opts, getAdjacentChords());
  if (type === 'chord-3-mixed') return chordPattern(opts, getMixedChords(3));
  if (type === 'chord-4-mixed') return chordPattern(opts, getMixedChords(4));

  // ─── Trills ───
  if (type === 'trill-same') return trillPattern(opts, pickSameColorTrillPair());
  if (type === 'trill-mixed') return trillPattern(opts, pickMixedColorTrillPair());

  // 1.5 trills (2+1)
  if (type === 'trill15-ww') return halfTrillPattern(opts, pick2From(WHITE_LANES), pick1From(WHITE_LANES));
  if (type === 'trill15-wb') return halfTrillPattern(opts, pick2From(WHITE_LANES), pick1From(BLACK_LANES));
  if (type === 'trill15-bw') return halfTrillPattern(opts, pick2From(BLACK_LANES), pick1From(WHITE_LANES));
  if (type === 'trill15-bb') return halfTrillPattern(opts, pick2From(BLACK_LANES), pick1From(BLACK_LANES));

  // Double trills (2+2)
  if (type === 'dtrill-ww') return doubleTrillPattern(opts, pick2From(WHITE_LANES), pick2From(WHITE_LANES, true));
  if (type === 'dtrill-wb') return doubleTrillPattern(opts, pick2From(WHITE_LANES), pick2From(BLACK_LANES));
  if (type === 'dtrill-bb') return doubleTrillPattern(opts, pick2From(BLACK_LANES), pick2From(BLACK_LANES, true));

  // ─── Other ───
  if (type === 'random') return randomPattern(opts);
  if (type === 'scratch-mix') return scratchMix(opts);

  // Fallback
  return randomPattern(opts);
}

// ─── Sequence helpers ───

/** Create a lane sequence [from, from+1, ..., to] */
function seqRange(from: number, to: number): LaneIndex[] {
  const seq: LaneIndex[] = [];
  for (let i = from; i <= to; i++) seq.push(i as LaneIndex);
  return seq;
}

/** Turn [a,b,c,d] into [a,b,c,d,c,b] (bounce back without repeating endpoints) */
function spiralOf(lanes: LaneIndex[]): LaneIndex[] {
  if (lanes.length <= 1) return lanes;
  const result = [...lanes];
  for (let i = lanes.length - 2; i >= 1; i--) {
    result.push(lanes[i]);
  }
  return result;
}

/** Repeat a fixed lane sequence across all measures */
function repeatSequence(opts: GenerateOptions, sequence: LaneIndex[]): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;
  let idx = 0;
  for (let m = 0; m < opts.measures; m++) {
    for (let i = 0; i < opts.division; i++) {
      beats.push({ lane: sequence[idx % sequence.length], beatTime: pos });
      idx++;
      pos += step;
    }
  }
  return beats;
}

// ─── Chord generators ───

function chordPattern(opts: GenerateOptions, chords: LaneIndex[][]): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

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

function getSameColorChords(size: number): LaneIndex[][] {
  if (size === 2) {
    return [
      [1, 3], [3, 5], [5, 7], [1, 5], [1, 7], [3, 7],
      [2, 4], [4, 6], [2, 6],
    ];
  }
  return getMixedChords(size);
}

function getKeimaChords(): LaneIndex[][] {
  return [
    [1, 4], [2, 5], [3, 6], [4, 7],
    [7, 4], [6, 3], [5, 2], [4, 1],
  ];
}

function getAdjacentChords(): LaneIndex[][] {
  return [
    [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7],
    [7, 6], [6, 5], [5, 4], [4, 3], [3, 2], [2, 1],
  ];
}

function getMixedChords(size: number): LaneIndex[][] {
  const chords: LaneIndex[][] = [];
  const lanes = ALL_KEY_LANES;

  function combine(start: number, current: LaneIndex[]) {
    if (current.length === size) {
      chords.push([...current]);
      return;
    }
    for (let i = start; i < lanes.length; i++) {
      current.push(lanes[i]);
      combine(i + 1, current);
      current.pop();
    }
  }
  combine(0, []);
  return shuffleDeterministic(chords);
}

function shuffleDeterministic<T>(arr: T[]): T[] {
  const result = [...arr];
  let seed = 42;
  for (let i = result.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// ─── Trill generators ───

function trillPattern(opts: GenerateOptions, pair: [LaneIndex, LaneIndex]): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      beats.push({ lane: i % 2 === 0 ? pair[0] : pair[1], beatTime: pos });
      pos += step;
    }
  }
  return beats;
}

function halfTrillPattern(opts: GenerateOptions, groupA: LaneIndex[], single: LaneIndex[]): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      if (i % 2 === 0) {
        for (const lane of groupA) beats.push({ lane, beatTime: pos });
      } else {
        for (const lane of single) beats.push({ lane, beatTime: pos });
      }
      pos += step;
    }
  }
  return beats;
}

function doubleTrillPattern(opts: GenerateOptions, groupA: LaneIndex[], groupB: LaneIndex[]): BeatNote[] {
  const beats: BeatNote[] = [];
  const step = 4 / opts.division;
  let pos = 0;

  for (let m = 0; m < opts.measures; m++) {
    const notesPerMeasure = opts.division;
    for (let i = 0; i < notesPerMeasure; i++) {
      const group = i % 2 === 0 ? groupA : groupB;
      for (const lane of group) beats.push({ lane, beatTime: pos });
      pos += step;
    }
  }
  return beats;
}

// ─── Lane pickers ───

function pickSameColorTrillPair(): [LaneIndex, LaneIndex] {
  const pairs: [LaneIndex, LaneIndex][] = [
    [1, 3], [3, 5], [5, 7], [1, 5],
    [2, 4], [4, 6], [2, 6],
  ];
  return pairs[Math.floor(Math.random() * pairs.length)];
}

function pickMixedColorTrillPair(): [LaneIndex, LaneIndex] {
  const pairs: [LaneIndex, LaneIndex][] = [
    [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7],
  ];
  return pairs[Math.floor(Math.random() * pairs.length)];
}

function pick2From(lanes: LaneIndex[], alternate = false): LaneIndex[] {
  if (alternate && lanes.length >= 4) {
    const idx = Math.floor(Math.random() * (lanes.length - 1)) + 1;
    return [lanes[idx % lanes.length], lanes[(idx + 1) % lanes.length]];
  }
  const idx = Math.floor(Math.random() * (lanes.length - 1));
  return [lanes[idx], lanes[idx + 1]];
}

function pick1From(lanes: LaneIndex[]): LaneIndex[] {
  return [lanes[Math.floor(Math.random() * lanes.length)]];
}

// ─── Other patterns ───

function randomPattern(opts: GenerateOptions): BeatNote[] {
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

// ─── Lane option (Regular / Random / Mirror / Rotation) ───

export function applyLaneOption(
  chart: Chart,
  option: ChartOption,
  rotation: number
): Chart {
  if (option === 'regular' && rotation === 0) return chart;

  // Build lane mapping: mapping[originalLane] = newLane
  // Scratch (lane 0) is never remapped
  const mapping: number[] = [0, 1, 2, 3, 4, 5, 6, 7];

  if (option === 'random') {
    // Random permutation of keys 1-7
    const keys: number[] = [1, 2, 3, 4, 5, 6, 7];
    for (let i = keys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [keys[i], keys[j]] = [keys[j], keys[i]];
    }
    for (let i = 0; i < 7; i++) {
      mapping[i + 1] = keys[i];
    }
  } else {
    // Apply rotation first
    if (rotation > 0) {
      for (let i = 1; i <= 7; i++) {
        mapping[i] = ((i - 1 + rotation) % 7) + 1;
      }
    }
    // Apply mirror on top (reverse keys 1-7)
    if (option === 'mirror') {
      const temp = [...mapping];
      for (let i = 1; i <= 7; i++) {
        mapping[i] = 8 - temp[i];
      }
    }
  }

  const newNotes = chart.notes.map(note => ({
    ...note,
    lane: mapping[note.lane] as LaneIndex,
  }));

  return { ...chart, notes: newNotes };
}

// ─── Lookup helpers ───

export function findPatternById(id: string): { category: CategoryEntry; subcategory: SubcategoryEntry; pattern: PatternEntry } | null {
  for (const cat of PATTERN_CATALOG) {
    for (const sub of cat.subcategories) {
      for (const pat of sub.patterns) {
        if (pat.id === id) return { category: cat, subcategory: sub, pattern: pat };
      }
    }
  }
  return null;
}

export function getDefaultPatternId(): string {
  return PATTERN_CATALOG[0].subcategories[0].patterns[0].id;
}
