import { InputEvent, LaneIndex, GamepadMapping } from '../types';

const KEY_MAP: Record<string, LaneIndex> = {
  'ShiftLeft': 0,
  'ShiftRight': 0,
  'KeyZ': 1,
  'KeyS': 2,
  'KeyX': 3,
  'KeyD': 4,
  'KeyC': 5,
  'KeyF': 6,
  'KeyV': 7,
};

const DEFAULT_GAMEPAD_MAPPING: GamepadMapping = {
  0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7,
  7: 0, 8: 0,
};

export class InputManager {
  private queue: InputEvent[] = [];
  private prevGamepadButtons: boolean[] = [];
  private gamepadMapping: GamepadMapping;
  private gamepadIndex: number | null;
  private lanePressed: boolean[] = new Array(8).fill(false);

  constructor(gamepadMapping?: GamepadMapping, gamepadIndex?: number | null) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    this.gamepadMapping = (gamepadMapping && Object.keys(gamepadMapping).length > 0)
      ? gamepadMapping
      : DEFAULT_GAMEPAD_MAPPING;
    this.gamepadIndex = gamepadIndex ?? null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const lane = KEY_MAP[e.code];
    if (lane !== undefined) {
      e.preventDefault();
      this.queue.push({ lane, pressed: true, timestampMs: performance.now() });
      this.lanePressed[lane] = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const lane = KEY_MAP[e.code];
    if (lane !== undefined) {
      e.preventDefault();
      this.queue.push({ lane, pressed: false, timestampMs: performance.now() });
      this.lanePressed[lane] = false;
    }
  };

  isLanePressed(lane: LaneIndex): boolean {
    return this.lanePressed[lane];
  }

  poll(): InputEvent[] {
    this.pollGamepad();
    const events = [...this.queue];
    this.queue.length = 0;
    return events;
  }

  private pollGamepad(): void {
    const gamepads = navigator.getGamepads();
    if (!gamepads) return;

    // Use specified gamepad index, or find the first connected one
    const gp = this.gamepadIndex !== null
      ? gamepads[this.gamepadIndex] ?? null
      : this.findFirstGamepad(gamepads);
    if (!gp) return;

    const now = performance.now();
    for (let i = 0; i < gp.buttons.length; i++) {
      const pressed = gp.buttons[i].pressed;
      const wasPressed = this.prevGamepadButtons[i] ?? false;

      if (pressed !== wasPressed) {
        const lane = this.gamepadMapping[i];
        if (lane !== undefined) {
          this.queue.push({ lane, pressed, timestampMs: now });
          this.lanePressed[lane] = pressed;
        }
      }
      this.prevGamepadButtons[i] = pressed;
    }
  }

  private findFirstGamepad(gamepads: (Gamepad | null)[]): Gamepad | null {
    for (const gp of gamepads) {
      if (gp) return gp;
    }
    return null;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
