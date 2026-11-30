// Attack startup/active/recovery state machine, hitbox vs hurtbox checks, hit-stop, chip guard, and VFX spawning.

import { STAGE } from './roster.js';
import { canFighterAct, isGrounded } from './physics.js';

export function tryStartFighterMove(fighter, input, sound, effects) {
  if (!canFighterAct(fighter)) return false;

  let chosenKey = null;
  if (input.specialPressed && fighter.meter >= STAGE.maxMeter && fighter.specialCooldown <= 0) {
    chosenKey = 'special';
  } else if (input.kickPressed) {
    chosenKey = 'kick';
  } else if (input.punchPressed) {
    chosenKey = 'punch';
  }

  if (!chosenKey) return false;

  const move = fighter.config.moves[chosenKey];
  fighter.currentMove = move;
  fighter.moveTimer = 0;
  fighter.movePhase = 'startup';
  fighter.moveHasConnected = false;
  fighter.pose = chosenKey;
  fighter.animTime = 0;

  if (chosenKey === 'special') {
    fighter.meter = 0;
    fighter.specialCooldown = fighter.config.specialCooldown;
    fighter.vx = fighter.facing * 180;
    if (sound) sound.playSpecialCast(fighter.id);
    effects.burstWaves.push({
      x: fighter.x + fighter.facing * 36,
      y: fighter.y - fighter.config.bodyHeight * 0.52,
      facing: fighter.facing,
      fighterId: fighter.id,
      moveName: move.name,
      color: fighter.palette.primary,
      glow: fighter.palette.glow,
      reach: move.reach,
      age: 0,
      duration: move.startup + move.active + 0.24,
    });
  } else {
    fighter.vx = fighter.facing * (chosenKey === 'kick' ? 135 : 85);
    fighter.meter = Math.min(STAGE.maxMeter, fighter.meter + move.meterGainWhiff);
    if (sound) sound.playSwing(chosenKey, fighter.id);
    if (effects.slashTrails) {
      effects.slashTrails.push({
        fighter,
        move,
        facing: fighter.facing,
        color: fighter.palette.primary,
        glow: fighter.palette.glow,
        age: 0,
        duration: move.startup + move.active + 0.14,
      });
    }
  }

  return true;
}

export function stepFighterAttackPhase(fighter, dt) {
  if (!fighter.currentMove || fighter.movePhase === 'none') return;

  const m = fighter.currentMove;
  fighter.moveTimer += dt;

  if (fighter.moveTimer < m.startup) {
    fighter.movePhase = 'startup';
  } else if (fighter.moveTimer < m.startup + m.active) {
    fighter.movePhase = 'active';
  } else if (fighter.moveTimer < m.startup + m.active + m.recovery) {
    fighter.movePhase = 'recovery';
  } else {
    fighter.currentMove = null;
    fighter.movePhase = 'none';
    fighter.moveTimer = 0;
    fighter.moveHasConnected = false;
    if (fighter.hp > 0 && fighter.stunTimer <= 0) {
      fighter.pose = isGrounded(fighter) ? 'idle' : 'jump';
    }
  }
}

export function getFighterHurtbox(fighter) {
  const w = fighter.config.bodyWidth;
  const h = fighter.config.bodyHeight;
  return {
    x: fighter.x - w * 0.5,
    y: fighter.y - h,
    w,
    h,
  };
}

export function getActiveHitbox(fighter) {
  if (!fighter.currentMove || fighter.movePhase !== 'active') return null;
  const m = fighter.currentMove;
  const startX = fighter.x + fighter.facing * (fighter.config.bodyWidth * 0.22);
  const x = fighter.facing === 1 ? startX : startX - m.reach;
  const y = fighter.y + m.yOffset - m.height * 0.5;
  return {
    x,
    y,
    w: m.reach,
    h: m.height,
    reach: m.reach,
    move: m,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isDefenderBlocking(defender, attacker, defenderInput) {
  if (!isGrounded(defender) || defender.hp <= 0) return false;
  if (defender.movePhase !== 'none' || defender.dashTimer > 0) return false;
  if (defender.pose === 'hit' || defender.pose === 'ko') return false;
  // Explicit S / Down block key, or already in blockstun holding block
  return Boolean(defenderInput.block || defender.pose === 'block');
}

export function resolveAttackHitboxes(f1, f2, input1, input2, combatState, sound, effects) {
  const pairs = [
    { attacker: f1, defender: f2, defInput: input2 },
    { attacker: f2, defender: f1, defInput: input1 },
  ];

  for (const { attacker, defender, defInput } of pairs) {
    if (attacker.moveHasConnected || defender.hp <= 0) continue;
    const hitbox = getActiveHitbox(attacker);
    if (!hitbox) continue;

    const hurtbox = getFighterHurtbox(defender);
    if (!boxesOverlap(hitbox, hurtbox)) continue;

    attacker.moveHasConnected = true;
    const move = hitbox.move;
    const contactX = Math.max(hurtbox.x, Math.min(hurtbox.x + hurtbox.w, attacker.x + attacker.facing * (move.reach * 0.72)));
    const contactY = Math.max(hurtbox.y + 24, Math.min(hurtbox.y + hurtbox.h - 24, hitbox.y + hitbox.h * 0.5));

    const blocked = isDefenderBlocking(defender, attacker, defInput);

    if (blocked) {
      const rawChip = Math.max(1, Math.round(move.damage * (1 - defender.config.guardReduction)));
      const chip = Math.min(move.chipDamage, rawChip + 1);
      defender.hp = Math.max(0, defender.hp - chip);
      defender.pose = 'block';
      defender.stunTimer = move.blockstun;
      defender.blockImpactTimer = 0.22;
      defender.vx = attacker.facing * move.knockback * 0.48;

      attacker.meter = Math.min(STAGE.maxMeter, attacker.meter + move.meterGainBlock);
      defender.meter = Math.min(STAGE.maxMeter, defender.meter + 8);

      combatState.hitStopTimer = Math.max(combatState.hitStopTimer, move.hitStop * 0.65);
      combatState.shakeTimer = Math.max(combatState.shakeTimer, 0.08);
      combatState.shakeMagnitude = Math.max(combatState.shakeMagnitude, 4);

      spawnBlockSparks(effects, contactX, contactY, defender.palette.primary);
      effects.floatingTexts.push({
        x: contactX,
        y: contactY - 26,
        vy: -58,
        text: `GUARD -${chip}`,
        subtext: '',
        color: '#9ee8ff',
        scale: 0.92,
        age: 0,
        duration: 0.75,
      });

      if (sound) sound.playBlock();
      if (defender.hp <= 0) {
        triggerKnockout(defender, attacker, combatState, sound, effects);
      }
    } else {
      const isCounter = defender.movePhase === 'startup';
      const finalDamage = isCounter ? Math.round(move.damage * 1.2) : move.damage;

      defender.hp = Math.max(0, defender.hp - finalDamage);
      defender.currentMove = null;
      defender.movePhase = 'none';
      defender.moveTimer = 0;
      defender.dashTimer = 0;
      defender.pose = defender.hp <= 0 ? 'ko' : 'hit';
      defender.animTime = 0;
      defender.stunTimer = move.hitstun + (isCounter ? 0.08 : 0);
      defender.flashTimer = 0.16;
      defender.vx = attacker.facing * move.knockback;
      if (move.key === 'special' && defender.hp > 0) {
        defender.vy = -260;
        defender.y = Math.min(defender.y, STAGE.groundY - 2);
      }

      attacker.comboCount += 1;
      attacker.comboTimer = 1.35;
      attacker.meter = Math.min(STAGE.maxMeter, attacker.meter + move.meterGainHit);
      defender.meter = Math.min(STAGE.maxMeter, defender.meter + Math.round(finalDamage * 0.55));

      const stopDuration = move.hitStop + (isCounter ? 0.035 : 0);
      combatState.hitStopTimer = Math.max(combatState.hitStopTimer, stopDuration);
      combatState.shakeTimer = Math.max(combatState.shakeTimer, move.key === 'special' ? 0.24 : 0.13);
      combatState.shakeMagnitude = Math.max(combatState.shakeMagnitude, move.key === 'special' ? 12 : move.key === 'kick' ? 7 : 5);

      spawnHitSparks(effects, contactX, contactY, attacker.palette.primary, attacker.palette.glow, move.key === 'special' ? 24 : 14);
      effects.hitRings.push({
        x: contactX,
        y: contactY,
        color: move.key === 'special' ? '#fff4b8' : attacker.palette.glow,
        maxRadius: move.key === 'special' ? 132 : move.key === 'kick' ? 84 : 62,
        age: 0,
        duration: 0.24,
      });

      const badge = isCounter
        ? 'COUNTER!'
        : attacker.comboCount >= 2
          ? `${attacker.comboCount} HIT COMBO!`
          : `${move.name.toUpperCase()} · ${move.reach}px`;

      effects.floatingTexts.push({
        x: contactX,
        y: contactY - 30,
        vy: -76,
        text: `-${finalDamage}`,
        subtext: badge,
        color: move.key === 'special' ? '#ffe566' : isCounter ? '#ff9f43' : '#ffffff',
        scale: move.key === 'special' ? 1.35 : isCounter ? 1.18 : 1.05,
        age: 0,
        duration: 0.92,
      });

      if (sound) sound.playHit(move.key, isCounter);
      if (defender.hp <= 0) {
        triggerKnockout(defender, attacker, combatState, sound, effects);
      }
    }
  }
}

function triggerKnockout(loser, winner, combatState, sound, effects) {
  loser.pose = 'ko';
  loser.currentMove = null;
  loser.movePhase = 'none';
  loser.dashTimer = 0;
  loser.stunTimer = 99;
  loser.vx = winner.facing * 420;
  loser.vy = -340;
  loser.y = Math.min(loser.y, STAGE.groundY - 2);

  combatState.hitStopTimer = 0.22;
  combatState.shakeTimer = 0.34;
  combatState.shakeMagnitude = 15;

  spawnHitSparks(effects, loser.x, loser.y - 95, '#ffdf6b', '#ff6b4a', 30);
  if (sound) sound.playKo();
}

export function spawnHitSparks(effects, x, y, colorA, colorB, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + ((i % 3) - 1) * 0.16;
    const speed = 180 + (i % 5) * 95;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: 4 + (i % 4) * 2.2,
      color: i % 2 === 0 ? colorA : colorB,
      age: 0,
      duration: 0.24 + (i % 3) * 0.07,
      kind: 'spark',
    });
  }
}

export function spawnBlockSparks(effects, x, y, color) {
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI * 0.5 + ((i - 4.5) / 5) * 1.3;
    const speed = 150 + (i % 3) * 70;
    effects.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 4 + (i % 3) * 1.5,
      color: i % 2 === 0 ? '#ffffff' : color,
      age: 0,
      duration: 0.22,
      kind: 'guard',
    });
  }
  effects.hitRings.push({
    x,
    y,
    color: '#9ee8ff',
    maxRadius: 68,
    age: 0,
    duration: 0.20,
  });
}

export function spawnFootDust(effects, x, y, dir, color) {
  for (let i = 0; i < 6; i++) {
    effects.particles.push({
      x: x + (i - 2.5) * 8,
      y: y - 4,
      vx: dir * (70 + i * 24) + (i - 2.5) * 18,
      vy: -35 - (i % 3) * 22,
      size: 5 + (i % 3) * 2,
      color,
      age: 0,
      duration: 0.28,
      kind: 'dust',
    });
  }
}

export function updateCombatEffects(effects, dt) {
  for (let i = effects.particles.length - 1; i >= 0; i--) {
    const p = effects.particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.08, dt);
    if (p.kind === 'spark') p.vy += 420 * dt;
    if (p.age >= p.duration) effects.particles.splice(i, 1);
  }

  for (let i = effects.hitRings.length - 1; i >= 0; i--) {
    effects.hitRings[i].age += dt;
    if (effects.hitRings[i].age >= effects.hitRings[i].duration) {
      effects.hitRings.splice(i, 1);
    }
  }

  for (let i = effects.burstWaves.length - 1; i >= 0; i--) {
    effects.burstWaves[i].age += dt;
    if (effects.burstWaves[i].age >= effects.burstWaves[i].duration) {
      effects.burstWaves.splice(i, 1);
    }
  }

  if (effects.slashTrails) {
    for (let i = effects.slashTrails.length - 1; i >= 0; i--) {
      effects.slashTrails[i].age += dt;
      if (effects.slashTrails[i].age >= effects.slashTrails[i].duration) {
        effects.slashTrails.splice(i, 1);
      }
    }
  }

  for (let i = effects.floatingTexts.length - 1; i >= 0; i--) {
    const ft = effects.floatingTexts[i];
    ft.age += dt;
    ft.y += ft.vy * dt;
    ft.vy *= Math.pow(0.18, dt);
    if (ft.age >= ft.duration) effects.floatingTexts.splice(i, 1);
  }
}
