// Stage geometry and fighter frame data for Stone & Storm — Twin Shrine Duel.

export const STAGE = {
  width: 1280,
  height: 720,
  groundY: 590,
  leftWall: 88,
  rightWall: 1192,
  p1SpawnX: 390,
  p2SpawnX: 890,
  roundSeconds: 60,
  roundsToWin: 2,
  maxMeter: 100,
};

export const FIGHTER_ROSTER = {
  kite: {
    id: 'kite',
    name: 'KITE',
    title: 'The Storm Dancer',
    subtitle: 'Fast · Long Wind-Fan Reach · Fragile',
    archetype: 'kite',
    maxHp: 180,
    walkSpeed: 430,
    backWalkSpeed: 355,
    jumpVelocity: -835,
    gravity: 2180,
    bodyWidth: 60,
    bodyHeight: 178,
    guardReduction: 0.80,
    dashSpeed: 900,
    dashDuration: 0.17,
    dashCooldown: 0.42,
    specialCooldown: 3.2,
    palette: {
      primary: '#2be8d8',
      secondary: '#0f4c5c',
      dark: '#09232e',
      accent: '#ff6b6b',
      glow: '#9bfcf4',
      skin: '#f4dfd0',
      hair: '#e9fbfa',
    },
    moves: {
      punch: {
        key: 'punch',
        name: 'Gale Snap',
        startup: 0.06,
        active: 0.09,
        recovery: 0.14,
        reach: 132,
        yOffset: -116,
        height: 56,
        damage: 15,
        chipDamage: 3,
        knockback: 190,
        hitstun: 0.24,
        blockstun: 0.14,
        hitStop: 0.055,
        meterGainHit: 18,
        meterGainBlock: 10,
        meterGainWhiff: 4,
      },
      kick: {
        key: 'kick',
        name: 'Zephyr Arc',
        startup: 0.12,
        active: 0.12,
        recovery: 0.23,
        reach: 196,
        yOffset: -98,
        height: 76,
        damage: 25,
        chipDamage: 5,
        knockback: 315,
        hitstun: 0.34,
        blockstun: 0.20,
        hitStop: 0.08,
        meterGainHit: 25,
        meterGainBlock: 14,
        meterGainWhiff: 6,
      },
      special: {
        key: 'special',
        name: 'Tempest Burst',
        startup: 0.11,
        active: 0.25,
        recovery: 0.28,
        reach: 345,
        yOffset: -108,
        height: 142,
        damage: 48,
        chipDamage: 11,
        knockback: 520,
        hitstun: 0.50,
        blockstun: 0.28,
        hitStop: 0.13,
        meterGainHit: 0,
        meterGainBlock: 0,
        meterGainWhiff: 0,
      },
    },
  },
  boulder: {
    id: 'boulder',
    name: 'BOULDER',
    title: 'The Stone Guard',
    subtitle: 'Heavy · Iron Guard · Crushing Fists',
    archetype: 'boulder',
    maxHp: 250,
    walkSpeed: 270,
    backWalkSpeed: 220,
    jumpVelocity: -735,
    gravity: 2380,
    bodyWidth: 88,
    bodyHeight: 196,
    guardReduction: 0.90,
    dashSpeed: 670,
    dashDuration: 0.16,
    dashCooldown: 0.56,
    specialCooldown: 3.8,
    palette: {
      primary: '#f2a33a',
      secondary: '#5c3c28',
      dark: '#261912',
      accent: '#ff6224',
      glow: '#ffe29a',
      skin: '#d9a982',
      hair: '#3a2d28',
    },
    moves: {
      punch: {
        key: 'punch',
        name: 'Granite Jab',
        startup: 0.09,
        active: 0.10,
        recovery: 0.18,
        reach: 104,
        yOffset: -122,
        height: 64,
        damage: 21,
        chipDamage: 4,
        knockback: 245,
        hitstun: 0.28,
        blockstun: 0.18,
        hitStop: 0.07,
        meterGainHit: 20,
        meterGainBlock: 11,
        meterGainWhiff: 4,
      },
      kick: {
        key: 'kick',
        name: 'Tectonic Stomp',
        startup: 0.16,
        active: 0.13,
        recovery: 0.28,
        reach: 152,
        yOffset: -80,
        height: 84,
        damage: 34,
        chipDamage: 7,
        knockback: 410,
        hitstun: 0.40,
        blockstun: 0.24,
        hitStop: 0.095,
        meterGainHit: 28,
        meterGainBlock: 15,
        meterGainWhiff: 6,
      },
      special: {
        key: 'special',
        name: 'Monolith Quake',
        startup: 0.15,
        active: 0.27,
        recovery: 0.32,
        reach: 295,
        yOffset: -98,
        height: 154,
        damage: 60,
        chipDamage: 13,
        knockback: 590,
        hitstun: 0.56,
        blockstun: 0.32,
        hitStop: 0.15,
        meterGainHit: 0,
        meterGainBlock: 0,
        meterGainWhiff: 0,
      },
    },
  },
};

export function createFighterState(slot, fighterId, mirrorTint = false) {
  const base = FIGHTER_ROSTER[fighterId] ?? FIGHTER_ROSTER.kite;
  const palette = mirrorTint
    ? fighterId === 'kite'
      ? { ...base.palette, primary: '#66b8ff', glow: '#cce8ff', accent: '#ffd166' }
      : { ...base.palette, primary: '#e06d53', glow: '#ffc2b0', accent: '#ffd166' }
    : { ...base.palette };

  return {
    slot,
    id: base.id,
    displayName: mirrorTint ? `${base.name} II` : base.name,
    baseName: base.name,
    title: base.title,
    config: base,
    palette,
    x: slot === 1 ? STAGE.p1SpawnX : STAGE.p2SpawnX,
    y: STAGE.groundY,
    vx: 0,
    vy: 0,
    facing: slot === 1 ? 1 : -1,
    hp: base.maxHp,
    trailHp: base.maxHp,
    maxHp: base.maxHp,
    meter: 0,
    specialCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDir: 1,
    pose: 'idle', // idle | walk | jump | dash | punch | kick | special | block | hit | ko | win
    animTime: 0,
    stunTimer: 0,
    flashTimer: 0,
    blockImpactTimer: 0,
    currentMove: null,
    moveTimer: 0,
    movePhase: 'none', // none | startup | active | recovery
    moveHasConnected: false,
    comboCount: 0,
    comboTimer: 0,
    afterimages: [],
  };
}

export function resetFighterForRound(fighter, slot) {
  fighter.x = slot === 1 ? STAGE.p1SpawnX : STAGE.p2SpawnX;
  fighter.y = STAGE.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = slot === 1 ? 1 : -1;
  fighter.hp = fighter.maxHp;
  fighter.trailHp = fighter.maxHp;
  // Carry 25% meter between rounds to reward aggressive pacing, reset cooldowns
  fighter.meter = Math.min(STAGE.maxMeter, Math.round(fighter.meter * 0.25));
  fighter.specialCooldown = 0;
  fighter.dashCooldown = 0;
  fighter.dashTimer = 0;
  fighter.pose = 'idle';
  fighter.animTime = 0;
  fighter.stunTimer = 0;
  fighter.flashTimer = 0;
  fighter.blockImpactTimer = 0;
  fighter.currentMove = null;
  fighter.moveTimer = 0;
  fighter.movePhase = 'none';
  fighter.moveHasConnected = false;
  fighter.comboCount = 0;
  fighter.comboTimer = 0;
  fighter.afterimages = [];
}
