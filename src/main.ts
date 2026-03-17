import { Game, GameResult } from './core/Game';
import { generateChart, applyLaneOption, PATTERN_CATALOG, findPatternById, getDefaultPatternId, CategoryEntry, SubcategoryEntry } from './chart/PatternGenerator';
import { PatternType, PlaySettings, PlaySide, LaneIndex, GamepadMapping, ChartOption } from './types';
import { PreviewRenderer } from './renderer/Renderer';
import { greenNumberToHiSpeed, getNoteFillColor } from './constants';

// ─── DOM Elements ───
const settingsScreen = document.getElementById('settings-screen')!;
const gameScreen = document.getElementById('game-screen')!;
const resultScreen = document.getElementById('result-screen')!;
const controllerScreen = document.getElementById('controller-screen')!;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const previewCanvas = document.getElementById('preview-canvas') as HTMLCanvasElement;

const patternCardsContainer = document.getElementById('pattern-cards')!;
const patternBreadcrumb = document.getElementById('pattern-breadcrumb')!;
const selectedPatternName = document.getElementById('selected-pattern-name')!;

const bpmInput = document.getElementById('bpm') as HTMLInputElement;
const measuresInput = document.getElementById('measures') as HTMLInputElement;
const divisionSelect = document.getElementById('division') as HTMLSelectElement;
const greenInput = document.getElementById('green-number') as HTMLInputElement;
const greenValue = document.getElementById('green-value')!;
const liftInput = document.getElementById('lift') as HTMLInputElement;
const liftValue = document.getElementById('lift-value')!;
const suddenInput = document.getElementById('sudden') as HTMLInputElement;
const suddenValue = document.getElementById('sudden-value')!;
const hsCalcDisplay = document.getElementById('hs-calc-display')!;
const metronomeCheckbox = document.getElementById('metronome') as HTMLInputElement;
const judgeOffsetInput = document.getElementById('judge-offset') as HTMLInputElement;
const offsetValue = document.getElementById('offset-value')!;
const playSideSelect = document.getElementById('play-side') as HTMLSelectElement;
const gamepadSelect = document.getElementById('gamepad-select') as HTMLSelectElement;
const chartOptionSelect = document.getElementById('chart-option') as HTMLSelectElement;
const rotationEnableCheckbox = document.getElementById('rotation-enable') as HTMLInputElement;
const rotationValueInput = document.getElementById('rotation-value') as HTMLInputElement;

const startBtn = document.getElementById('start-btn')!;
const retryBtn = document.getElementById('retry-btn')!;
const backBtn = document.getElementById('back-btn')!;
const controllerBtn = document.getElementById('controller-btn')!;
const gpDoneBtn = document.getElementById('gp-done-btn')!;
const gpResetBtn = document.getElementById('gp-reset-btn')!;
const gpStatus = document.getElementById('gp-status')!;

// ─── Settings persistence ───
const STORAGE_KEY = 'iidx-trainer-settings';
const MAPPING_KEY = 'iidx-trainer-gamepad';

interface SavedSettings {
  pattern: string;
  bpm: number;
  measures: number;
  division: number;
  greenNumber: number;
  lift: number;
  sudden: number;
  metronome: boolean;
  playSide?: PlaySide;
  gamepadIndex?: number | null;
  judgeOffset?: number;
  chartOption?: ChartOption;
  rotationEnabled?: boolean;
  rotationValue?: number;
}

// ─── Gamepad mapping state ───
let gamepadMapping: GamepadMapping = {};
let selectedGamepadIndex: number | null = null;

function loadGamepadMapping(): void {
  try {
    const raw = localStorage.getItem(MAPPING_KEY);
    if (raw) gamepadMapping = JSON.parse(raw);
  } catch { /* ignore */ }
}

function saveGamepadMapping(): void {
  localStorage.setItem(MAPPING_KEY, JSON.stringify(gamepadMapping));
}

// ─── Chart option UI logic ───

function updateRotationState(): void {
  const isRandom = chartOptionSelect.value === 'random';
  rotationEnableCheckbox.disabled = isRandom;
  rotationValueInput.disabled = isRandom || !rotationEnableCheckbox.checked;
  if (isRandom) {
    rotationEnableCheckbox.checked = false;
  }
}

chartOptionSelect.addEventListener('change', updateRotationState);
rotationEnableCheckbox.addEventListener('change', updateRotationState);

// ─── Card-based pattern selector ───

type CardLevel = 'category' | 'subcategory' | 'pattern';

interface CardState {
  level: CardLevel;
  categoryId: string | null;
  subcategoryId: string | null;
  selectedPatternId: string;
}

const cardState: CardState = {
  level: 'category',
  categoryId: null,
  subcategoryId: null,
  selectedPatternId: getDefaultPatternId(),
};

/** Draw a mini chart preview on a small canvas */
function drawMiniPreview(cvs: HTMLCanvasElement, patternId: string): void {
  const ctx = cvs.getContext('2d');
  if (!ctx) return;

  // Generate a short chart for preview
  const chart = generateChart(patternId, { bpm: 150, measures: 2, division: 8 });
  const w = cvs.width;
  const h = cvs.height;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#0a0a14';
  ctx.fillRect(0, 0, w, h);

  if (chart.notes.length === 0) return;

  // Map lanes 1-7 to x positions (skip scratch for most patterns, show if present)
  const hasScr = chart.notes.some(n => n.lane === 0);
  const laneCount = hasScr ? 8 : 7;
  const laneStart = hasScr ? 0 : 1;
  const laneW = w / laneCount;

  // Draw lane backgrounds
  for (let i = 0; i < laneCount; i++) {
    const lane = (laneStart + i) as LaneIndex;
    const color = getNoteFillColor(lane);
    ctx.fillStyle = color + '10';
    ctx.fillRect(i * laneW, 0, laneW, h);
  }

  // Map time to y position (top = earliest, bottom = latest)
  const minT = Math.min(...chart.notes.map(n => n.timeMs));
  const maxT = Math.max(...chart.notes.map(n => n.timeMs));
  const tRange = maxT - minT || 1;
  const noteH = Math.max(2, Math.round(h / 28));
  const margin = noteH + 2;

  for (const note of chart.notes) {
    const laneIdx = note.lane - laneStart;
    if (laneIdx < 0 || laneIdx >= laneCount) continue;
    const x = laneIdx * laneW + 1;
    const nw = laneW - 2;
    const t = (note.timeMs - minT) / tRange;
    const y = margin + t * (h - margin * 2);

    ctx.fillStyle = getNoteFillColor(note.lane);
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x, y - noteH / 2, nw, noteH);
  }
  ctx.globalAlpha = 1;
}

/** Draw a category-level preview showing representative notes from all patterns in that category */
function drawCategoryPreview(cvs: HTMLCanvasElement, category: CategoryEntry): void {
  // Use the first pattern of the first subcategory
  const firstPat = category.subcategories[0]?.patterns[0];
  if (firstPat) {
    drawMiniPreview(cvs, firstPat.id);
  }
}

/** Draw a subcategory-level preview */
function drawSubcategoryPreview(cvs: HTMLCanvasElement, subcategory: SubcategoryEntry): void {
  const firstPat = subcategory.patterns[0];
  if (firstPat) {
    drawMiniPreview(cvs, firstPat.id);
  }
}

function renderCards(): void {
  patternCardsContainer.innerHTML = '';
  renderBreadcrumb();

  if (cardState.level === 'category') {
    for (const cat of PATTERN_CATALOG) {
      const card = createCard(cat.label, (cvs) => drawCategoryPreview(cvs, cat), cat.id === cardState.categoryId && cardState.level === 'category');
      card.addEventListener('click', () => {
        cardState.categoryId = cat.id;
        cardState.level = 'subcategory';
        renderCards();
      });
      patternCardsContainer.appendChild(card);
    }
  } else if (cardState.level === 'subcategory') {
    const cat = PATTERN_CATALOG.find(c => c.id === cardState.categoryId);
    if (!cat) return;
    for (const sub of cat.subcategories) {
      const card = createCard(sub.label, (cvs) => drawSubcategoryPreview(cvs, sub));
      card.addEventListener('click', () => {
        cardState.subcategoryId = sub.id;
        cardState.level = 'pattern';
        renderCards();
      });
      patternCardsContainer.appendChild(card);
    }
  } else if (cardState.level === 'pattern') {
    const cat = PATTERN_CATALOG.find(c => c.id === cardState.categoryId);
    const sub = cat?.subcategories.find(s => s.id === cardState.subcategoryId);
    if (!sub) return;
    for (const pat of sub.patterns) {
      const isSelected = pat.id === cardState.selectedPatternId;
      const card = createCard(pat.label, (cvs) => drawMiniPreview(cvs, pat.id), isSelected);
      card.addEventListener('click', () => {
        cardState.selectedPatternId = pat.id;
        updateSelectedDisplay();
        renderCards(); // Re-render to update selected state
      });
      patternCardsContainer.appendChild(card);
    }
  }
}

function createCard(label: string, drawFn: (cvs: HTMLCanvasElement) => void, selected = false): HTMLDivElement {
  const card = document.createElement('div');
  card.className = 'pattern-card' + (selected ? ' selected' : '');

  const cvs = document.createElement('canvas');
  cvs.width = 120;
  cvs.height = 56;
  card.appendChild(cvs);

  const lbl = document.createElement('div');
  lbl.className = 'pattern-card-label';
  lbl.textContent = label;
  card.appendChild(lbl);

  // Draw preview after append so dimensions are set
  requestAnimationFrame(() => drawFn(cvs));

  return card;
}

function renderBreadcrumb(): void {
  patternBreadcrumb.innerHTML = '';

  // Root
  const root = document.createElement('span');
  root.className = 'breadcrumb-item';
  root.textContent = 'ALL';
  root.addEventListener('click', () => {
    cardState.level = 'category';
    renderCards();
  });
  patternBreadcrumb.appendChild(root);

  if (cardState.level === 'subcategory' || cardState.level === 'pattern') {
    const cat = PATTERN_CATALOG.find(c => c.id === cardState.categoryId);
    if (cat) {
      appendSep();
      const catEl = document.createElement('span');
      catEl.className = cardState.level === 'subcategory' ? 'breadcrumb-current' : 'breadcrumb-item';
      catEl.textContent = cat.label;
      if (cardState.level === 'pattern') {
        catEl.addEventListener('click', () => {
          cardState.level = 'subcategory';
          renderCards();
        });
      }
      patternBreadcrumb.appendChild(catEl);
    }
  }

  if (cardState.level === 'pattern') {
    const cat = PATTERN_CATALOG.find(c => c.id === cardState.categoryId);
    const sub = cat?.subcategories.find(s => s.id === cardState.subcategoryId);
    if (sub) {
      appendSep();
      const subEl = document.createElement('span');
      subEl.className = 'breadcrumb-current';
      subEl.textContent = sub.label;
      patternBreadcrumb.appendChild(subEl);
    }
  }

  function appendSep(): void {
    const sep = document.createElement('span');
    sep.className = 'breadcrumb-sep';
    sep.textContent = '>';
    patternBreadcrumb.appendChild(sep);
  }
}

function updateSelectedDisplay(): void {
  const found = findPatternById(cardState.selectedPatternId);
  if (found) {
    selectedPatternName.textContent = `${found.category.label} > ${found.subcategory.label} > ${found.pattern.label}`;
  } else {
    selectedPatternName.textContent = '---';
  }
}

/** Navigate card state to show the selected pattern's category/subcategory */
function navigateToPattern(patternId: string): void {
  const found = findPatternById(patternId);
  if (found) {
    cardState.categoryId = found.category.id;
    cardState.subcategoryId = found.subcategory.id;
    cardState.selectedPatternId = found.pattern.id;
    cardState.level = 'pattern';
  }
}

// ─── Tab switching ───
const tabs = document.querySelectorAll('.settings-tab');
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const tabId = (tab as HTMLElement).dataset.tab;
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
    document.getElementById(`tab-${tabId}`)?.classList.add('active');
  });
});

// ─── Settings persistence ───

function loadSettings(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const s: SavedSettings = JSON.parse(raw);

    // Restore pattern selection
    const patternId = s.pattern ?? getDefaultPatternId();
    navigateToPattern(patternId);

    bpmInput.value = String(s.bpm);
    measuresInput.value = String(s.measures);
    divisionSelect.value = String(s.division);
    greenInput.value = String(s.greenNumber ?? 300);
    liftInput.value = String(s.lift);
    suddenInput.value = String(s.sudden);
    metronomeCheckbox.checked = s.metronome ?? false;
    judgeOffsetInput.value = String(s.judgeOffset ?? 0);
    offsetValue.textContent = String(s.judgeOffset ?? 0);
    playSideSelect.value = s.playSide ?? '1P';
    chartOptionSelect.value = s.chartOption ?? 'regular';
    rotationEnableCheckbox.checked = s.rotationEnabled ?? false;
    rotationValueInput.value = String(s.rotationValue ?? 1);
    updateRotationState();
    if (s.gamepadIndex !== undefined && s.gamepadIndex !== null) {
      selectedGamepadIndex = s.gamepadIndex;
    }
    updateDisplayValues();
  } catch { /* ignore */ }
}

function saveSettings(): void {
  const s: SavedSettings = {
    pattern: cardState.selectedPatternId,
    bpm: Number(bpmInput.value),
    measures: Number(measuresInput.value),
    division: Number(divisionSelect.value),
    greenNumber: Number(greenInput.value),
    lift: Number(liftInput.value),
    sudden: Number(suddenInput.value),
    metronome: metronomeCheckbox.checked,
    playSide: playSideSelect.value as PlaySide,
    gamepadIndex: selectedGamepadIndex,
    judgeOffset: Number(judgeOffsetInput.value),
    chartOption: chartOptionSelect.value as ChartOption,
    rotationEnabled: rotationEnableCheckbox.checked,
    rotationValue: Number(rotationValueInput.value),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

// ─── Animated preview ───
const previewRenderer = new PreviewRenderer(previewCanvas);

function updateDisplayValues(): void {
  greenValue.textContent = greenInput.value;
  liftValue.textContent = liftInput.value;
  suddenValue.textContent = suddenInput.value;
  offsetValue.textContent = judgeOffsetInput.value;

  const bpm = Number(bpmInput.value);
  const gn = Number(greenInput.value);
  const lift = Number(liftInput.value);
  const sudden = Number(suddenInput.value);

  // Show calculated HI-SPEED
  const hs = greenNumberToHiSpeed(gn, bpm, lift, sudden);
  hsCalcDisplay.textContent = `HS: ${hs.toFixed(2)}`;

  // Update preview
  previewRenderer.update(gn, bpm, lift, sudden);
}

greenInput.addEventListener('input', updateDisplayValues);
liftInput.addEventListener('input', updateDisplayValues);
suddenInput.addEventListener('input', updateDisplayValues);
bpmInput.addEventListener('input', updateDisplayValues);
judgeOffsetInput.addEventListener('input', updateDisplayValues);

// ─── Screen transitions ───
function showScreen(screen: 'settings' | 'game' | 'result' | 'controller'): void {
  settingsScreen.style.display = screen === 'settings' ? 'block' : 'none';
  gameScreen.style.display = screen === 'game' ? 'flex' : 'none';
  resultScreen.style.display = screen === 'result' ? 'block' : 'none';
  controllerScreen.style.display = screen === 'controller' ? 'block' : 'none';

  if (screen === 'settings') {
    document.body.classList.remove('fullscreen');
    previewRenderer.start();
  } else {
    previewRenderer.stop();
  }

  if (screen === 'game') {
    document.body.classList.add('fullscreen');
    resizeGameCanvas();
  }
}

// ─── Fullscreen ───
function enterFullscreen(): void {
  const el = gameScreen;
  if (el.requestFullscreen) {
    el.requestFullscreen().catch(() => { /* ignore */ });
  }
}

function resizeGameCanvas(): void {
  const w = gameScreen.clientWidth || window.innerWidth;
  const h = gameScreen.clientHeight || window.innerHeight;
  canvas.width = w;
  canvas.height = h;
}

document.addEventListener('fullscreenchange', () => {
  if (gameScreen.style.display !== 'none') {
    resizeGameCanvas();
  }
});
window.addEventListener('resize', () => {
  if (gameScreen.style.display !== 'none') {
    resizeGameCanvas();
  }
});

// ─── Game logic ───
let currentGame: Game | null = null;
let lastSettings: {
  pattern: PatternType; bpm: number; measures: number;
  division: number; play: PlaySettings;
  chartOption: ChartOption; rotation: number;
} | null = null;

function getPlaySettings(): PlaySettings {
  return {
    greenNumber: Number(greenInput.value),
    lift: Number(liftInput.value),
    sudden: Number(suddenInput.value),
    metronome: metronomeCheckbox.checked,
    playSide: playSideSelect.value as PlaySide,
    judgeOffset: Number(judgeOffsetInput.value),
  };
}

function getChartOptionValues(): { chartOption: ChartOption; rotation: number } {
  const chartOption = chartOptionSelect.value as ChartOption;
  const rotation = (chartOption !== 'random' && rotationEnableCheckbox.checked)
    ? Number(rotationValueInput.value)
    : 0;
  return { chartOption, rotation };
}

function startGame(): void {
  const pattern = cardState.selectedPatternId as PatternType;
  const bpm = Number(bpmInput.value);
  const measures = Number(measuresInput.value);
  const division = Number(divisionSelect.value);
  const play = getPlaySettings();
  const { chartOption, rotation } = getChartOptionValues();

  lastSettings = { pattern, bpm, measures, division, play, chartOption, rotation };
  saveSettings();

  let chart = generateChart(pattern, { bpm, measures, division });
  chart = applyLaneOption(chart, chartOption, rotation);

  showScreen('game');
  enterFullscreen();

  requestAnimationFrame(() => {
    resizeGameCanvas();
    currentGame = new Game(canvas, gamepadMapping, selectedGamepadIndex);
    currentGame.start(chart, play, onGameFinish);
  });
}

function onGameFinish(result: GameResult): void {
  currentGame = null;
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => { /* ignore */ });
  }
  showResult(result);
}

function showResult(result: GameResult): void {
  document.getElementById('r-pgreat')!.textContent = String(result.counts.PGREAT);
  document.getElementById('r-great')!.textContent = String(result.counts.GREAT);
  document.getElementById('r-good')!.textContent = String(result.counts.GOOD);
  document.getElementById('r-bad')!.textContent = String(result.counts.BAD);
  document.getElementById('r-poor')!.textContent = String(result.counts.POOR);
  document.getElementById('r-combo')!.textContent = String(result.maxCombo);

  const maxScore = result.totalNotes * 2;
  const pct = maxScore > 0 ? ((result.score / maxScore) * 100).toFixed(1) : '0.0';
  document.getElementById('r-score')!.textContent = `${result.score} / ${maxScore} (${pct}%)`;

  const fsEl = document.getElementById('r-fastslow')!;
  fsEl.innerHTML = `<span style="color:#4488ff">${result.fastCount}</span> / <span style="color:#ff4444">${result.slowCount}</span>`;

  const deltaEl = document.getElementById('r-delta')!;
  const mean = result.meanDeltaMs;
  const sign = mean >= 0 ? '+' : '';
  deltaEl.textContent = `${sign}${mean.toFixed(1)} ms`;
  deltaEl.style.color = mean < 0 ? '#4488ff' : mean > 0 ? '#ff4444' : '#aaa';

  showScreen('result');
}

// ESC to abort
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && currentGame) {
    currentGame.stop();
    currentGame = null;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => { /* ignore */ });
    }
    showScreen('settings');
  }
});

startBtn.addEventListener('click', startGame);

retryBtn.addEventListener('click', () => {
  if (lastSettings) {
    const { pattern, bpm, measures, division, play, chartOption, rotation } = lastSettings;
    let chart = generateChart(pattern, { bpm, measures, division });
    chart = applyLaneOption(chart, chartOption, rotation);
    showScreen('game');
    enterFullscreen();
    requestAnimationFrame(() => {
      resizeGameCanvas();
      currentGame = new Game(canvas, gamepadMapping, selectedGamepadIndex);
      currentGame.start(chart, play, onGameFinish);
    });
  }
});

backBtn.addEventListener('click', () => showScreen('settings'));

// ─── Controller configuration ───
let gpPollId = 0;
let prevButtonStates: boolean[] = [];

function updateMappingDisplay(): void {
  const reverseMap = new Map<number, number[]>();
  for (const [btnStr, lane] of Object.entries(gamepadMapping)) {
    const btn = Number(btnStr);
    if (!reverseMap.has(lane)) reverseMap.set(lane, []);
    reverseMap.get(lane)!.push(btn);
  }

  for (let lane = 0; lane <= 7; lane++) {
    const el = document.getElementById(`map-btn-${lane}`);
    if (el) {
      const btns = reverseMap.get(lane as LaneIndex);
      el.textContent = btns && btns.length > 0 ? btns.map(b => `B${b}`).join(', ') : '--';
    }
  }
}

function startListening(lane: number): void {
  stopListening();

  document.querySelectorAll('.mapping-item').forEach(el => el.classList.remove('active'));
  const item = document.querySelector(`.mapping-item[data-lane="${lane}"]`);
  if (item) item.classList.add('active');

  const btn = document.querySelector(`.mapping-assign-btn[data-lane="${lane}"]`) as HTMLButtonElement;
  if (btn) {
    btn.textContent = 'ボタンを押してください...';
    btn.classList.add('listening');
  }

  prevButtonStates = [];
  const gamepads = navigator.getGamepads();
  if (gamepads) {
    const gp = selectedGamepadIndex !== null
      ? gamepads[selectedGamepadIndex] ?? null
      : gamepads.find(g => g !== null) ?? null;
    if (gp) {
      for (let i = 0; i < gp.buttons.length; i++) {
        prevButtonStates[i] = gp.buttons[i].pressed;
      }
    }
  }

  gpPollId = window.setInterval(() => {
    const gamepads = navigator.getGamepads();
    if (!gamepads) return;

    const gp = selectedGamepadIndex !== null
      ? gamepads[selectedGamepadIndex] ?? null
      : gamepads.find(g => g !== null) ?? null;
    if (!gp) return;

    for (let i = 0; i < gp.buttons.length; i++) {
      const pressed = gp.buttons[i].pressed;
      const wasPressed = prevButtonStates[i] ?? false;

      if (pressed && !wasPressed) {
        for (const key of Object.keys(gamepadMapping)) {
          if (Number(key) === i) delete gamepadMapping[Number(key)];
        }
        gamepadMapping[i] = lane as LaneIndex;
        saveGamepadMapping();
        updateMappingDisplay();
        stopListening();
        return;
      }
      prevButtonStates[i] = pressed;
    }
  }, 16);
}

function stopListening(): void {
  clearInterval(gpPollId);
  document.querySelectorAll('.mapping-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.mapping-assign-btn').forEach(el => {
    (el as HTMLButtonElement).textContent = '設定';
    el.classList.remove('listening');
  });
}

function updateGpStatus(): void {
  const gamepads = navigator.getGamepads();
  const connected: { index: number; id: string }[] = [];
  if (gamepads) {
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (gp) connected.push({ index: i, id: gp.id });
    }
  }

  const prevValue = gamepadSelect.value;
  gamepadSelect.innerHTML = '<option value="">自動検出</option>';
  for (const gp of connected) {
    const opt = document.createElement('option');
    opt.value = String(gp.index);
    opt.textContent = `#${gp.index}: ${gp.id}`;
    gamepadSelect.appendChild(opt);
  }
  if (selectedGamepadIndex !== null) {
    gamepadSelect.value = String(selectedGamepadIndex);
  } else {
    gamepadSelect.value = prevValue;
  }

  if (connected.length > 0) {
    const active = selectedGamepadIndex !== null
      ? connected.find(g => g.index === selectedGamepadIndex) ?? connected[0]
      : connected[0];
    gpStatus.textContent = `接続: ${active.id}`;
    gpStatus.style.color = '#00ff44';
  } else {
    gpStatus.textContent = 'コントローラが接続されていません';
    gpStatus.style.color = '#888';
  }
}

controllerBtn.addEventListener('click', () => {
  showScreen('controller');
  updateGpStatus();
  updateMappingDisplay();

  const statusPoll = setInterval(updateGpStatus, 1000);
  gpDoneBtn.onclick = () => {
    stopListening();
    clearInterval(statusPoll);
    showScreen('settings');
  };
});

gamepadSelect.addEventListener('change', () => {
  const val = gamepadSelect.value;
  selectedGamepadIndex = val === '' ? null : Number(val);
  saveSettings();
});

gpResetBtn.addEventListener('click', () => {
  gamepadMapping = {};
  saveGamepadMapping();
  updateMappingDisplay();
});

document.querySelectorAll('.mapping-assign-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const lane = Number((btn as HTMLElement).dataset.lane);
    startListening(lane);
  });
});

window.addEventListener('gamepadconnected', () => updateGpStatus());
window.addEventListener('gamepaddisconnected', () => updateGpStatus());

// ─── Init ───
loadGamepadMapping();
loadSettings();
renderCards();
updateSelectedDisplay();
updateDisplayValues();
showScreen('settings');
