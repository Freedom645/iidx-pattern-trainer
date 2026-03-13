import { Game, GameResult } from './core/Game';
import { generateChart } from './chart/PatternGenerator';
import { PatternType, PlaySettings, PlaySide, LaneIndex, GamepadMapping } from './types';
import { PreviewRenderer } from './renderer/Renderer';
import { greenNumberToHiSpeed } from './constants';

// ─── DOM Elements ───
const settingsScreen = document.getElementById('settings-screen')!;
const gameScreen = document.getElementById('game-screen')!;
const resultScreen = document.getElementById('result-screen')!;
const controllerScreen = document.getElementById('controller-screen')!;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const previewCanvas = document.getElementById('preview-canvas') as HTMLCanvasElement;

const patternSelect = document.getElementById('pattern-type') as HTMLSelectElement;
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

function loadSettings(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const s: SavedSettings = JSON.parse(raw);
    patternSelect.value = s.pattern;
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
    if (s.gamepadIndex !== undefined && s.gamepadIndex !== null) {
      selectedGamepadIndex = s.gamepadIndex;
    }
    updateDisplayValues();
  } catch { /* ignore */ }
}

function saveSettings(): void {
  const s: SavedSettings = {
    pattern: patternSelect.value,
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
  // Use the actual display size of the game screen
  const w = gameScreen.clientWidth || window.innerWidth;
  const h = gameScreen.clientHeight || window.innerHeight;
  canvas.width = w;
  canvas.height = h;
}

// Re-layout on fullscreen change or window resize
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

function startGame(): void {
  const pattern = patternSelect.value as PatternType;
  const bpm = Number(bpmInput.value);
  const measures = Number(measuresInput.value);
  const division = Number(divisionSelect.value);
  const play = getPlaySettings();

  lastSettings = { pattern, bpm, measures, division, play };
  saveSettings();

  const chart = generateChart(pattern, { bpm, measures, division });

  showScreen('game');
  enterFullscreen();

  // Small delay to let fullscreen settle before sizing canvas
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

  // FAST/SLOW
  const fsEl = document.getElementById('r-fastslow')!;
  fsEl.innerHTML = `<span style="color:#4488ff">${result.fastCount}</span> / <span style="color:#ff4444">${result.slowCount}</span>`;

  // Average delta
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
    const { pattern, bpm, measures, division, play } = lastSettings;
    const chart = generateChart(pattern, { bpm, measures, division });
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

  // Update dropdown
  const prevValue = gamepadSelect.value;
  gamepadSelect.innerHTML = '<option value="">自動検出</option>';
  for (const gp of connected) {
    const opt = document.createElement('option');
    opt.value = String(gp.index);
    opt.textContent = `#${gp.index}: ${gp.id}`;
    gamepadSelect.appendChild(opt);
  }
  // Restore selection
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
updateDisplayValues();
showScreen('settings');
