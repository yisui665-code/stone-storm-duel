// Fighter movement, jumping, dash bursts with afterimages, auto-facing, and pushbox separation.

import { STAGE } from './roster.js';

export function isGrounded(fighter) {
  return fighter.y >= STAGE.groundY - 0.5;
}

export function canFighterAct(fighter) {
  return (
    fighter.hp > 0 &&
    fighter.stunTimer <= 0 &&
    fighter.movePhase === 'none' &&
    fighter.dashTimer <= 0 &&
    fighter.pose !== 'ko' &&
    fighter.pose !== 'win'
  );
}

export function updateFighterTimers(fighter, dt) {
  fighter.animTime += dt;
  if (fighter.specialCooldown > 0) fighter.specialCooldown = Math.max(0, fighter.specialCooldown - dt);
  if (fighter.dashCooldown > 0) fighter.dashCooldown = Math.max(0, fighter.dashCooldown - dt);
  if (fighter.flashTimer > 0) fighter.flashTimer = Math.max(0, fighter.flashTimer - dt);
  if (fighter.blockImpactTimer > 0) fighter.blockImpactTimer = Math.max(0, fighter.blockImpactTimer - dt);

  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= dt;
    if (fighter.comboTimer <= 0) fighter.comboCount = 0;
  }

  // Smoothly drain delayed white/red health bar trail
  if (fighter.trailHp > fighter.hp) {
    const gap = fighter.trailHp - fighter.hp;
    fighter.trailHp = Math.max(fighter.hp, fighter.trailHp - Math.max(36, gap * 3.4) * dt);
  } else {
    fighter.trailHp = fighter.hp;
  }

  for (let i = fighter.afterimages.length - 1; i >= 0; i--) {
    fighter.afterimages[i].alpha -= dt * 3.8;
    if (fighter.afterimages[i].alpha <= 0) {
      fighter.afterimages.splice(i, 1);
    }
  }
}

export function updateFighterMovement(fighter, opponent, input, dt, sound, spawnDust) {
  const cfg = fighter.config;

  // Auto-face opponent when grounded and not committed to an attack or dash
  if (isGrounded(fighter) && fighter.movePhase === 'none' && fighter.dashTimer <= 0 && fighter.pose !== 'ko') {
    if (Math.abs(opponent.x - fighter.x) > 8) {
      fighter.facing = opponent.x >= fighter.x ? 1 : -1;
    }
  }

  // Hitstun or blockstun recovery
  if (fighter.stunTimer > 0) {
    fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
    fighter.vx *= Math.pow(0.0018, dt);
    if (fighter.stunTimer <= 0 && fighter.hp > 0) {
      fighter.pose = isGrounded(fighter) ? 'idle' : 'jump';
    }
  } else if (fighter.dashTimer > 0) {
    fighter.dashTimer = Math.max(0, fighter.dashTimer - dt);
    fighter.vx = fighter.dashDir * cfg.dashSpeed;
    fighter.pose = 'dash';
    if (Math.floor((fighter.dashTimer + dt) * 45) !== Math.floor(fighter.dashTimer * 45)) {
      fighter.afterimages.push({
        x: fighter.x,
        y: fighter.y,
        facing: fighter.facing,
        pose: 'dash',
        alpha: 0.48,
      });
    }
    if (fighter.dashTimer <= 0) {
      fighter.vx *= 0.25;
      fighter.pose = isGrounded(fighter) ? 'idle' : 'jump';
    }
  } else if (fighter.movePhase !== 'none') {
    // Slight forward momentum during attack startup, strong friction afterward
    fighter.vx *= Math.pow(0.0009, dt);
  } else if (fighter.hp > 0 && fighter.pose !== 'win') {
    const moveAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    if (input.dashPressed && fighter.dashCooldown <= 0) {
      const dir = moveAxis !== 0 ? moveAxis : fighter.facing;
      fighter.dashDir = dir;
      fighter.dashTimer = cfg.dashDuration;
      fighter.dashCooldown = cfg.dashCooldown;
      fighter.vx = dir * cfg.dashSpeed;
      fighter.pose = 'dash';
      fighter.animTime = 0;
      if (sound) sound.playDash(fighter.id);
      if (spawnDust && isGrounded(fighter)) spawnDust(fighter.x, STAGE.groundY, -dir, fighter.palette.primary);
    } else if (input.block && isGrounded(fighter)) {
      fighter.vx = 0;
      fighter.pose = 'block';
    } else {
      if (moveAxis !== 0) {
        const movingForward = moveAxis === fighter.facing;
        const speed = movingForward ? cfg.walkSpeed : cfg.backWalkSpeed;
        fighter.vx = moveAxis * speed;
        if (isGrounded(fighter)) fighter.pose = 'walk';
      } else {
        fighter.vx = 0;
        if (isGrounded(fighter)) fighter.pose = 'idle';
      }

      if (input.jumpPressed && isGrounded(fighter)) {
        fighter.vy = cfg.jumpVelocity;
        fighter.y = STAGE.groundY - 1;
        fighter.pose = 'jump';
        fighter.animTime = 0;
        if (sound) sound.playJump();
        if (spawnDust) spawnDust(fighter.x, STAGE.groundY, 0, '#d8cab8');
      }
    }
  }

  // Integrate velocity & gravity
  fighter.x += fighter.vx * dt;
  if (!isGrounded(fighter) || fighter.vy < 0) {
    fighter.vy += cfg.gravity * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= STAGE.groundY) {
      fighter.y = STAGE.groundY;
      fighter.vy = 0;
      if (fighter.hp <= 0) {
        fighter.pose = 'ko';
      } else if (fighter.movePhase === 'none' && fighter.stunTimer <= 0 && fighter.dashTimer <= 0) {
        fighter.pose = 'idle';
      }
      if (spawnDust) spawnDust(fighter.x, STAGE.groundY, 0, '#cabba6');
    }
  }

  // Stage wall bounds
  const halfW = cfg.bodyWidth * 0.5;
  fighter.x = Math.max(STAGE.leftWall + halfW, Math.min(STAGE.rightWall - halfW, fighter.x));
}

export function resolvePushboxCollision(f1, f2) {
  if (f1.pose === 'ko' || f2.pose === 'ko') return;

  // Vertical overlap check so jumping cleanly over an opponent is possible
  const f1Top = f1.y - f1.config.bodyHeight * 0.82;
  const f2Top = f2.y - f2.config.bodyHeight * 0.82;
  if (f1.y < f2Top || f2.y < f1Top) return;

  const minGap = (f1.config.bodyWidth + f2.config.bodyWidth) * 0.46;
  const dx = f2.x - f1.x;
  const dist = Math.abs(dx);

  if (dist < minGap) {
    const overlap = (minGap - dist) * 0.5;
    const sign = dx >= 0 ? 1 : -1;
    f1.x -= sign * overlap;
    f2.x += sign * overlap;

    const h1 = f1.config.bodyWidth * 0.5;
    const h2 = f2.config.bodyWidth * 0.5;
    if (f1.x < STAGE.leftWall + h1) {
      const push = STAGE.leftWall + h1 - f1.x;
      f1.x += push;
      f2.x += push;
    }
    if (f2.x > STAGE.rightWall - h2) {
      const push = f2.x - (STAGE.rightWall - h2);
      f2.x -= push;
      f1.x -= push;
    }
    if (f2.x < STAGE.leftWall + h2) {
      const push = STAGE.leftWall + h2 - f2.x;
      f2.x += push;
      f1.x += push;
    }
    if (f1.x > STAGE.rightWall - h1) {
      const push = f1.x - (STAGE.rightWall - h1);
      f1.x -= push;
      f2.x -= push;
    }
  }
}
