// Stone & Storm — Twin Shrine Duel main game loop, round/match state machine, and UI controller.

import { STAGE, createFighterState, resetFighterForRound } from './src/roster.js';
import { InputBuffer, computePracticeDummyInput } from './src/input.js';
import { updateFighterTimers, updateFighterMovement, resolvePushboxCollision } from './src/physics.js';
import {
  tryStartFighterMove,
  stepFighterAttackPhase,
  resolveAttackHitboxes,
  spawnFootDust,
  updateCombatEffects,
} from './src/combat.js';
import { renderShrineArena } from './src/render-arena.js';
import { renderFighterWithEffects } from './src/render-fighters.js';
import { renderCombatEffects, renderMatchHud, renderCenterBanner } from './src/render-hud.js';
import { SoundEngine } from './src/audio.js';

const canvas = document.getElementById('arena-canvas');
const ctx = canvas.getContext('2d');

const titleOverlay = document.getElementById('title-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const matchEndActions = document.getElementById('match-end-actions');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnTitle = document.getElementById('btn-title');
const btnResume = document.getElementById('btn-resume');
const btnRestartMatch = document.getElementById('btn-restart-match');
const btnRematch = document.getElementById('btn-rematch');
const btnBackSelect = document.getElementById('btn-back-select');
const btnMode2P = document.getElementById('mode-2p');
const btnModeDummy = document.getElementById('mode-dummy');

const sound = new SoundEngine();
const inputBuffer = new InputBuffer();
inputBuffer.attach(window);

const effects = {
  particles: [],
  hitRings: [],
  burstWaves: [],
  slashTrails: [],
  floatingTexts: [],
};

const game = {
  phase: 'title', // title | intro | fight | roundEnd | matchEnd
  paused: false,
  practiceMode: false,
  p1Choice: 'kite',
  p2Choice: 'boulder',
  p1: createFighterState(1, 'kite', false),
  p2: createFighterState(2, 'boulder', false),
  roundNumber: 1,
  p1Wins: 0,
  p2Wins: 0,
  timerSeconds: STAGE.roundSeconds,
  phaseTimer: 0,
  roundElapsed: 0,
  totalElapsed: 0,
  banner: null,
  combat: {
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeMagnitude: 0,
  },
};

function clearEffects() {
  effects.particles.length = 0;
  effects.hitRings.length = 0;
  effects.burstWaves.length = 0;
  effects.slashTrails.length = 0;
  effects.floatingTexts.length = 0;
}

function rebuildFighters() {
  const isMirror = game.p1Choice === game.p2Choice;
  game.p1 = createFighterState(1, game.p1Choice, false);
  game.p2 = createFighterState(2, game.p2Choice, isMirror);
}

function startNewMatch() {
  sound.unlock();
  rebuildFighters();
  game.roundNumber = 1;
  game.p1Wins = 0;
  game.p2Wins = 0;
  game.paused = false;
  btnPause.textContent = 'PAUSE';
  titleOverlay.classList.remove('visible');
  pauseOverlay.classList.remove('visible');
  matchEndActions.classList.remove('visible');
  beginRound(1);
}

function beginRound(roundNum) {
  game.roundNumber = roundNum;
  resetFighterForRound(game.p1, 1);
  resetFighterForRound(game.p2, 2);
  clearEffects();
  inputBuffer.clearAll();
  game.timerSeconds = STAGE.roundSeconds;
  game.roundElapsed = 0;
  game.combat.hitStopTimer = 0;
  game.combat.shakeTimer = 0;
  game.phase = 'intro';
  game.phaseTimer = 1.35;
  game.banner = {
    headline: `ROUND ${roundNum}`,
    subline: 'PREPARE TO DUEL',
    color: '#fff7e6',
    accent: '#e6b86a',
  };
  sound.playRoundBell();
}

function concludeRound(reason) {
  game.phase = 'roundEnd';
  game.phaseTimer = 2.5;

  for (const f of [game.p1, game.p2]) {
    f.currentMove = null;
    f.movePhase = 'none';
    f.moveTimer = 0;
    f.dashTimer = 0;
  }
  effects.slashTrails.length = 0;

  let winner = null;
  if (game.p1.hp > game.p2.hp) {
    winner = game.p1;
    game.p1Wins += 1;
  } else if (game.p2.hp > game.p1.hp) {
    winner = game.p2;
    game.p2Wins += 1;
  } else {
    // Exact draw on timeout grants both a point unless at match point, where sudden tiebreak holds
    if (game.p1Wins < STAGE.roundsToWin - 1 && game.p2Wins < STAGE.roundsToWin - 1) {
      game.p1Wins += 1;
      game.p2Wins += 1;
    }
  }

  if (winner) {
    if (winner.hp > 0) winner.pose = 'win';
    const matchWon = game.p1Wins >= STAGE.roundsToWin || game.p2Wins >= STAGE.roundsToWin;
    if (matchWon) {
      game.phase = 'matchEnd';
      game.banner = {
        headline: `${winner.displayName} WINS`,
        subline: `${reason} · MATCH VICTORY (${game.p1Wins} - ${game.p2Wins})`,
        color: winner.palette.glow,
        accent: winner.palette.primary,
      };
      matchEndActions.classList.add('visible');
      sound.playVictoryFanfare();
    } else {
      game.banner = {
        headline: reason,
        subline: `${winner.displayName} TAKES ROUND ${game.roundNumber}`,
        color: '#ffffff',
        accent: winner.palette.primary,
      };
    }
  } else {
    game.banner = {
      headline: reason,
      subline: 'DOUBLE DRAW — NEXT ROUND',
      color: '#ffe58f',
      accent: '#e6b86a',
    };
  }
}

function stepSimulation(dt) {
  game.totalElapsed += dt;
  if (game.paused || game.phase === 'title') return;

  inputBuffer.advanceClock(dt);
  updateCombatEffects(effects, dt);

  if (game.combat.shakeTimer > 0) {
    game.combat.shakeTimer = Math.max(0, game.combat.shakeTimer - dt);
  }

  if (game.phase === 'intro') {
    game.phaseTimer -= dt;
    updateFighterTimers(game.p1, dt);
    updateFighterTimers(game.p2, dt);
    if (game.phaseTimer <= 0.45) {
      game.banner = {
        headline: 'FIGHT!',
        subline: `${game.p1.displayName} VS ${game.p2.displayName}`,
        color: '#ffe566',
        accent: '#2be8d8',
      };
    }
    if (game.phaseTimer <= 0) {
      game.phase = 'fight';
      game.banner = null;
    }
    return;
  }

  if (game.phase === 'roundEnd') {
    updateFighterTimers(game.p1, dt);
    updateFighterTimers(game.p2, dt);
    const emptyIn = { left: false, right: false, block: false };
    updateFighterMovement(game.p1, game.p2, emptyIn, dt, null, null);
    updateFighterMovement(game.p2, game.p1, emptyIn, dt, null, null);
    game.phaseTimer -= dt;
    if (game.phaseTimer <= 0) {
      beginRound(game.roundNumber + 1);
    }
    return;
  }

  if (game.phase === 'matchEnd') {
    updateFighterTimers(game.p1, dt);
    updateFighterTimers(game.p2, dt);
    const emptyIn = { left: false, right: false, block: false };
    updateFighterMovement(game.p1, game.p2, emptyIn, dt, null, null);
    updateFighterMovement(game.p2, game.p1, emptyIn, dt, null, null);
    return;
  }

  // Hit-stop freeze frame for impactful blows!
  if (game.combat.hitStopTimer > 0) {
    game.combat.hitStopTimer = Math.max(0, game.combat.hitStopTimer - dt);
    return;
  }

  // Active Fighting Phase
  game.roundElapsed += dt;
  game.timerSeconds = Math.max(0, game.timerSeconds - dt);

  const act1 = inputBuffer.pollPlayerActions(1);
  let act2 = inputBuffer.pollPlayerActions(2);
  if (game.practiceMode) {
    const hasManualP2 =
      act2.left ||
      act2.right ||
      act2.block ||
      act2.jumpPressed ||
      act2.dashPressed ||
      act2.punchPressed ||
      act2.kickPressed ||
      act2.specialPressed;
    if (!hasManualP2) {
      act2 = computePracticeDummyInput(game.p2, game.p1, game.roundElapsed);
    }
  }

  updateFighterTimers(game.p1, dt);
  updateFighterTimers(game.p2, dt);

  const dustSpawner = (x, y, dir, color) => spawnFootDust(effects, x, y, dir, color);

  tryStartFighterMove(game.p1, act1, sound, effects);
  tryStartFighterMove(game.p2, act2, sound, effects);

  stepFighterAttackPhase(game.p1, dt);
  stepFighterAttackPhase(game.p2, dt);

  updateFighterMovement(game.p1, game.p2, act1, dt, sound, dustSpawner);
  updateFighterMovement(game.p2, game.p1, act2, dt, sound, dustSpawner);

  resolvePushboxCollision(game.p1, game.p2);
  resolveAttackHitboxes(game.p1, game.p2, act1, act2, game.combat, sound, effects);

  if (game.p1.hp <= 0 || game.p2.hp <= 0) {
    concludeRound('K.O.');
  } else if (game.timerSeconds <= 0) {
    concludeRound('TIME UP');
  }
}

function renderFrame() {
  ctx.save();
  if (game.combat.shakeTimer > 0) {
    const mag = game.combat.shakeMagnitude * (game.combat.shakeTimer / 0.25);
    const ox = Math.sin(game.totalElapsed * 75) * mag;
    const oy = Math.cos(game.totalElapsed * 63) * mag * 0.6;
    ctx.translate(ox, oy);
  }

  renderShrineArena(ctx, game.totalElapsed);
  renderFighterWithEffects(ctx, game.p1, game.totalElapsed);
  renderFighterWithEffects(ctx, game.p2, game.totalElapsed);
  renderCombatEffects(ctx, effects);
  ctx.restore();

  renderMatchHud(ctx, game, game.totalElapsed);
  renderCenterBanner(ctx, game.banner);
}

// UI wiring
document.querySelectorAll('.fighter-choices').forEach((group) => {
  const slot = Number(group.dataset.slot);
  group.querySelectorAll('.choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      group.querySelectorAll('.choice-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (slot === 1) game.p1Choice = btn.dataset.fighter;
      else game.p2Choice = btn.dataset.fighter;
      rebuildFighters();
    });
  });
});

btnMode2P.addEventListener('click', () => {
  game.practiceMode = false;
  btnMode2P.classList.add('active');
  btnModeDummy.classList.remove('active');
});

btnModeDummy.addEventListener('click', () => {
  game.practiceMode = true;
  btnModeDummy.classList.add('active');
  btnMode2P.classList.remove('active');
});

btnStart.addEventListener('click', startNewMatch);
btnRematch.addEventListener('click', startNewMatch);
btnRestartMatch.addEventListener('click', startNewMatch);

function togglePause() {
  if (game.phase === 'title' || game.phase === 'matchEnd') return;
  game.paused = !game.paused;
  pauseOverlay.classList.toggle('visible', game.paused);
  btnPause.textContent = game.paused ? 'RESUME' : 'PAUSE';
}

btnPause.addEventListener('click', togglePause);
btnResume.addEventListener('click', togglePause);

btnMute.addEventListener('click', () => {
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
});

function openTitleScreen() {
  game.phase = 'title';
  game.paused = false;
  game.banner = null;
  rebuildFighters();
  clearEffects();
  pauseOverlay.classList.remove('visible');
  matchEndActions.classList.remove('visible');
  titleOverlay.classList.add('visible');
  btnPause.textContent = 'PAUSE';
}

btnTitle.addEventListener('click', openTitleScreen);
btnBackSelect.addEventListener('click', openTitleScreen);

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
  } else if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
  } else if (e.code === 'Enter' && (game.phase === 'title' || game.phase === 'matchEnd')) {
    startNewMatch();
  }
});

// Fixed-timestep 60Hz simulation accumulator for frame-accurate fighting mechanics
let lastTimestamp = performance.now();
const FIXED_DT = 1 / 60;
let accumulator = 0;

function animationLoop(now) {
  const frameDelta = Math.min(0.1, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  accumulator += frameDelta;

  while (accumulator >= FIXED_DT) {
    stepSimulation(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  renderFrame();
  requestAnimationFrame(animationLoop);
}

rebuildFighters();
window.__stoneStormGame = { game, effects, startNewMatch, stepSimulation, renderFrame };
requestAnimationFrame(animationLoop);
