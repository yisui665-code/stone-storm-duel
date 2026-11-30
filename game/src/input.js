// Two-player local keyboard input manager with 8-frame action buffering and optional practice dummy.

const BUFFER_WINDOW_SECONDS = 0.14; // ~8.4 frames at 60fps

const P1_BINDINGS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'punch',
  KeyG: 'kick',
  KeyH: 'special',
  ShiftLeft: 'dash',
};

const P2_BINDINGS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  Comma: 'punch',
  Period: 'kick',
  Slash: 'special',
  ShiftRight: 'dash',
};

const GAME_KEYS = new Set([
  ...Object.keys(P1_BINDINGS),
  ...Object.keys(P2_BINDINGS),
]);

export class InputBuffer {
  constructor() {
    this.held1 = new Set();
    this.held2 = new Set();
    this.buffer1 = new Map();
    this.buffer2 = new Map();
    this.clock = 0;
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this.clearAll.bind(this);
  }

  attach(target = window) {
    target.addEventListener('keydown', this._onKeyDown);
    target.addEventListener('keyup', this._onKeyUp);
    target.addEventListener('blur', this._onBlur);
  }

  detach(target = window) {
    target.removeEventListener('keydown', this._onKeyDown);
    target.removeEventListener('keyup', this._onKeyUp);
    target.removeEventListener('blur', this._onBlur);
  }

  clearAll() {
    this.held1.clear();
    this.held2.clear();
    this.buffer1.clear();
    this.buffer2.clear();
  }

  advanceClock(dt) {
    this.clock += dt;
  }

  _resolveCode(event) {
    if (event.code && (P1_BINDINGS[event.code] || P2_BINDINGS[event.code])) {
      return event.code;
    }
    if (event.key === 'Shift') {
      return event.location === 2 ? 'ShiftRight' : 'ShiftLeft';
    }
    if (event.key === ',') return 'Comma';
    if (event.key === '.') return 'Period';
    if (event.key === '/') return 'Slash';
    return event.code;
  }

  _handleKeyDown(event) {
    const code = this._resolveCode(event);
    if (GAME_KEYS.has(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;

    const act1 = P1_BINDINGS[code];
    if (act1) {
      this.held1.add(act1);
      this.buffer1.set(act1, this.clock);
    }
    const act2 = P2_BINDINGS[code];
    if (act2) {
      this.held2.add(act2);
      this.buffer2.set(act2, this.clock);
    }
  }

  _handleKeyUp(event) {
    const code = this._resolveCode(event);
    const act1 = P1_BINDINGS[code];
    if (act1) this.held1.delete(act1);
    const act2 = P2_BINDINGS[code];
    if (act2) this.held2.delete(act2);
  }

  consumeBuffered(slot, action) {
    const buf = slot === 1 ? this.buffer1 : this.buffer2;
    const stamp = buf.get(action);
    if (stamp !== undefined && this.clock - stamp <= BUFFER_WINDOW_SECONDS) {
      buf.delete(action);
      return true;
    }
    return false;
  }

  pollPlayerActions(slot) {
    const held = slot === 1 ? this.held1 : this.held2;
    return {
      left: held.has('left'),
      right: held.has('right'),
      block: held.has('block'),
      jumpPressed: this.consumeBuffered(slot, 'jump'),
      dashPressed: this.consumeBuffered(slot, 'dash'),
      punchPressed: this.consumeBuffered(slot, 'punch'),
      kickPressed: this.consumeBuffered(slot, 'kick'),
      specialPressed: this.consumeBuffered(slot, 'special'),
    };
  }
}

export function computePracticeDummyInput(dummy, opponent, roundElapsed) {
  const dx = opponent.x - dummy.x;
  const dist = Math.abs(dx);
  const towardLeft = dx < 0;
  const cycle = (roundElapsed * 1.35) % 4.0;

  const actions = {
    left: false,
    right: false,
    block: false,
    jumpPressed: false,
    dashPressed: false,
    punchPressed: false,
    kickPressed: false,
    specialPressed: false,
  };

  // Block briefly if opponent is mid-attack anddummy is in guard phase of its sparring cycle
  if (opponent.movePhase === 'startup' || opponent.movePhase === 'active') {
    if (cycle > 1.8 && cycle < 2.9 && dist < 240) {
      actions.block = true;
      return actions;
    }
  }

  if (dist > 210) {
    actions.left = towardLeft;
    actions.right = !towardLeft;
  } else if (dist < 95) {
    if (cycle < 0.12) {
      actions.punchPressed = true;
    } else if (cycle > 2.9 && cycle < 3.4) {
      actions.left = !towardLeft;
      actions.right = towardLeft;
    }
  } else if (cycle > 1.0 && cycle < 1.08) {
    if (dummy.meter >= 100 && dummy.specialCooldown <= 0) {
      actions.specialPressed = true;
    } else {
      actions.kickPressed = true;
    }
  }

  return actions;
}
