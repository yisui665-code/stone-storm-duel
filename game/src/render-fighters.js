// Procedural vector fighter rendering for KITE (Storm Dancer) & BOULDER (Stone Guard), plus attack arcs & shields.

import { STAGE } from './roster.js';
import { getActiveHitbox } from './combat.js';

export function renderFighterWithEffects(ctx, fighter, elapsed) {
  // Draw dash afterimages first
  for (const ghost of fighter.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.45;
    drawFighterBody(ctx, fighter, ghost.x, ghost.y, ghost.facing, ghost.pose, elapsed, true);
    ctx.restore();
  }

  // Ground shadow & player indicator ring
  const shadowScale = Math.max(0.45, 1 - (STAGE.groundY - fighter.y) / 360);
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 15, 0.58)';
  ctx.beginPath();
  ctx.ellipse(fighter.x, STAGE.groundY + 3, fighter.config.bodyWidth * 0.62 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = fighter.palette.primary;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(fighter.x, STAGE.groundY + 3, fighter.config.bodyWidth * 0.54 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Full-meter glowing aura when Special is ready!
  if (fighter.meter >= STAGE.maxMeter && fighter.specialCooldown <= 0 && fighter.hp > 0) {
    drawSpecialReadyAura(ctx, fighter, elapsed);
  }

  // Main character body
  drawFighterBody(ctx, fighter, fighter.x, fighter.y, fighter.facing, fighter.pose, elapsed, false);

  // Active or late-startup attack arc & range indicator
  if (fighter.currentMove && (fighter.movePhase === 'active' || (fighter.movePhase === 'startup' && fighter.moveTimer > fighter.currentMove.startup * 0.55))) {
    drawMoveRangeArc(ctx, fighter);
  }

  // Guard barrier when blocking
  if (fighter.pose === 'block' && fighter.hp > 0) {
    drawBlockBarrier(ctx, fighter, elapsed);
  }

  // Overhead P1 / P2 tag
  if (fighter.pose !== 'ko') {
    const tagY = fighter.y - fighter.config.bodyHeight * 1.12 - 22;
    ctx.save();
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#090b16';
    const readyBadge = fighter.meter >= STAGE.maxMeter && fighter.specialCooldown <= 0 ? ' ★ MAX' : '';
    const label = `P${fighter.slot}${readyBadge}`;
    ctx.strokeText(label, fighter.x, tagY);
    ctx.fillStyle = fighter.slot === 1 ? '#2be8d8' : '#ffb347';
    ctx.fillText(label, fighter.x, tagY);
    ctx.restore();
  }
}

function drawSpecialReadyAura(ctx, fighter, elapsed) {
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 9);
  const centerY = fighter.y - fighter.config.bodyHeight * 0.54;
  ctx.save();

  // Glowing ground rune ring
  ctx.strokeStyle = fighter.palette.glow;
  ctx.lineWidth = 3.5;
  ctx.globalAlpha = 0.72 + pulse * 0.25;
  ctx.beginPath();
  ctx.ellipse(fighter.x, STAGE.groundY + 2, fighter.config.bodyWidth * 0.85 + pulse * 10, 12 + pulse * 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Outer body aura halo
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.38 + pulse * 0.36;
  ctx.beginPath();
  ctx.ellipse(fighter.x, centerY, fighter.config.bodyWidth * 0.80 + pulse * 10, fighter.config.bodyHeight * 0.60 + pulse * 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Rising elemental motes
  ctx.fillStyle = fighter.palette.glow;
  for (let i = 0; i < 6; i++) {
    const t = (elapsed * 2.2 + i * 0.17) % 1;
    const mx = fighter.x + Math.sin(elapsed * 5 + i * 1.4) * (fighter.config.bodyWidth * 0.62);
    const my = fighter.y - 14 - t * (fighter.config.bodyHeight * 1.12);
    ctx.globalAlpha = (1 - t) * 0.9;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFighterBody(ctx, fighter, x, y, facing, pose, elapsed, isGhost) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * 1.12, 1.12);

  const hitFlash = !isGhost && fighter.flashTimer > 0 && Math.floor(fighter.flashTimer * 40) % 2 === 0;
  const pal = hitFlash
    ? {
        primary: '#ffffff',
        secondary: '#ffffff',
        dark: '#d8f4ff',
        accent: '#ffffff',
        glow: '#ffffff',
        skin: '#ffffff',
        hair: '#ffffff',
      }
    : isGhost
      ? {
          primary: fighter.palette.primary,
          secondary: fighter.palette.primary,
          dark: fighter.palette.secondary,
          accent: fighter.palette.glow,
          glow: fighter.palette.glow,
          skin: fighter.palette.primary,
          hair: fighter.palette.glow,
        }
      : fighter.palette;

  if (fighter.id === 'kite') {
    drawKitePose(ctx, pal, pose, fighter.animTime, elapsed);
  } else {
    drawBoulderPose(ctx, pal, pose, fighter.animTime, elapsed);
  }

  ctx.restore();
}

function drawKitePose(ctx, pal, pose, animTime, elapsed) {
  if (pose === 'ko') {
    // Fallen supine pose on courtyard floor
    ctx.save();
    ctx.translate(-10, -14);
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.roundRect(-68, -16, 112, 28, 10);
    ctx.fill();
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Head & hair
    ctx.fillStyle = pal.skin;
    ctx.beginPath();
    ctx.arc(-76, -6, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-82, -20);
    ctx.lineTo(-116, -4);
    ctx.lineTo(-86, 8);
    ctx.closePath();
    ctx.fill();

    // Dropped wind fan beside fighter
    drawWarFan(ctx, 56, 2, 0.25, 34, pal.primary, pal.glow);
    ctx.restore();
    return;
  }

  const bob = pose === 'idle' ? Math.sin(elapsed * 5.2) * 4 : pose === 'walk' ? Math.abs(Math.sin(elapsed * 12)) * -6 : 0;
  const stride = pose === 'walk' ? Math.sin(elapsed * 12) * 18 : 0;
  const lean =
    pose === 'dash'
      ? 0.30
      : pose === 'punch'
        ? 0.22
        : pose === 'kick'
          ? -0.14
          : pose === 'special'
            ? 0.16
            : pose === 'hit'
              ? -0.28
              : pose === 'block'
                ? -0.08
                : 0.05;

  ctx.rotate(lean);
  ctx.translate(0, bob);

  // Flowing storm scarf / ribbon behind back
  ctx.fillStyle = pal.primary;
  ctx.beginPath();
  ctx.moveTo(-10, -138);
  ctx.quadraticCurveTo(-56, -124 + Math.sin(elapsed * 8) * 10, -82, -88 + Math.cos(elapsed * 7) * 12);
  ctx.quadraticCurveTo(-48, -104, -8, -122);
  ctx.closePath();
  ctx.fill();

  // Legs (swift shin-guards)
  ctx.lineCap = 'round';
  ctx.lineWidth = 13;
  ctx.strokeStyle = pal.dark;
  // Back leg
  ctx.beginPath();
  ctx.moveTo(-12, -74);
  ctx.lineTo(-24 - stride * 0.7, -36);
  ctx.lineTo(-30 - stride, -4);
  ctx.stroke();

  // Front leg (extends high on Zephyr Kick!)
  ctx.strokeStyle = pal.secondary;
  ctx.beginPath();
  ctx.moveTo(10, -74);
  if (pose === 'kick') {
    ctx.lineTo(42, -96);
    ctx.lineTo(86, -104);
  } else if (pose === 'jump') {
    ctx.lineTo(26, -48);
    ctx.lineTo(14, -18);
  } else {
    ctx.lineTo(20 + stride * 0.7, -36);
    ctx.lineTo(26 + stride, -4);
  }
  ctx.stroke();

  // Teal leg wraps
  ctx.lineWidth = 5;
  ctx.strokeStyle = pal.primary;
  if (pose !== 'kick') {
    ctx.beginPath();
    ctx.moveTo(22 + stride * 0.8, -26);
    ctx.lineTo(26 + stride, -6);
    ctx.stroke();
  }

  // Sleeveless storm haori coat (distinct flared silhouette)
  ctx.fillStyle = pal.secondary;
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-20, -142);
  ctx.lineTo(20, -142);
  ctx.lineTo(28, -68);
  ctx.lineTo(-34, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson obi sash
  ctx.fillStyle = pal.accent;
  ctx.fillRect(-23, -94, 46, 11);

  // Flowing white-teal ponytail & head
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.moveTo(-12, -168);
  ctx.quadraticCurveTo(-54, -176 + Math.sin(elapsed * 7) * 6, -68, -138);
  ctx.quadraticCurveTo(-36, -150, -8, -154);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(4, -160, 17, 0, Math.PI * 2);
  ctx.fill();

  // Headband & sharp eyes
  ctx.fillStyle = pal.primary;
  ctx.fillRect(-12, -169, 32, 6);
  ctx.fillStyle = '#091b24';
  ctx.fillRect(10, -161, 7, 3);

  // Arms & Signature Twin Wind Fans
  ctx.strokeStyle = pal.skin;
  ctx.lineWidth = 10;
  if (pose === 'punch') {
    ctx.beginPath();
    ctx.moveTo(14, -132);
    ctx.lineTo(66, -124);
    ctx.stroke();
    drawWarFan(ctx, 84, -124, -0.1, 44, pal.primary, pal.glow);
  } else if (pose === 'kick') {
    ctx.beginPath();
    ctx.moveTo(12, -132);
    ctx.lineTo(54, -112);
    ctx.stroke();
    drawWarFan(ctx, 72, -108, 0.35, 58, pal.primary, pal.glow);
  } else if (pose === 'special') {
    ctx.beginPath();
    ctx.moveTo(-8, -134);
    ctx.lineTo(-36, -164);
    ctx.moveTo(14, -134);
    ctx.lineTo(62, -130);
    ctx.stroke();
    drawWarFan(ctx, -42, -172, -1.2, 52, pal.primary, pal.glow);
    drawWarFan(ctx, 78, -130, 0.1, 64, pal.primary, pal.glow);
  } else if (pose === 'block') {
    ctx.beginPath();
    ctx.moveTo(10, -132);
    ctx.lineTo(32, -118);
    ctx.stroke();
    drawWarFan(ctx, 38, -120, -0.5, 52, pal.primary, pal.glow);
    drawWarFan(ctx, 32, -102, 0.6, 52, pal.primary, pal.glow);
  } else if (pose === 'win') {
    ctx.beginPath();
    ctx.moveTo(12, -136);
    ctx.lineTo(34, -176);
    ctx.stroke();
    drawWarFan(ctx, 40, -188, -0.8, 56, pal.primary, pal.glow);
  } else {
    // Idle / Walk / Jump / Hit
    ctx.beginPath();
    ctx.moveTo(-12, -132);
    ctx.lineTo(-28, -106);
    ctx.moveTo(14, -132);
    ctx.lineTo(34, -114);
    ctx.stroke();
    drawWarFan(ctx, -32, -102, 2.2, 36, pal.primary, pal.glow);
    drawWarFan(ctx, 42, -114, -0.35, 42, pal.primary, pal.glow);
  }
}

function drawWarFan(ctx, x, y, angle, radius, mainColor, glowColor) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.fillStyle = mainColor;
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, -0.68, 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fan ribs
  ctx.strokeStyle = '#0a2b36';
  ctx.lineWidth = 1.4;
  for (let a = -0.48; a <= 0.49; a += 0.32) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBoulderPose(ctx, pal, pose, animTime, elapsed) {
  if (pose === 'ko') {
    ctx.save();
    ctx.translate(-8, -18);
    ctx.fillStyle = pal.secondary;
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-80, -24, 138, 40, 12);
    ctx.fill();
    ctx.stroke();

    // Heavy stone gauntlet resting in foreground
    drawStoneGauntlet(ctx, 42, 4, 24, pal.primary, pal.glow);
    ctx.fillStyle = pal.skin;
    ctx.beginPath();
    ctx.arc(-86, -8, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const bob = pose === 'idle' ? Math.sin(elapsed * 3.4) * 3 : pose === 'walk' ? Math.abs(Math.sin(elapsed * 8.5)) * -5 : 0;
  const stride = pose === 'walk' ? Math.sin(elapsed * 8.5) * 15 : 0;
  const lean =
    pose === 'dash'
      ? 0.22
      : pose === 'punch'
        ? 0.18
        : pose === 'kick'
          ? -0.10
          : pose === 'special'
            ? 0.24
            : pose === 'hit'
              ? -0.22
              : 0.04;

  ctx.rotate(lean);
  ctx.translate(0, bob);

  // Heavy pillar legs & greaves
  ctx.fillStyle = pal.dark;
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 2;

  // Back leg
  ctx.beginPath();
  ctx.roundRect(-36 - stride * 0.6, -78, 26, 76, 6);
  ctx.fill();
  ctx.stroke();

  // Front leg (lifts & stomps forward on Tectonic Stomp)
  ctx.save();
  if (pose === 'kick') {
    ctx.translate(36, -68);
    ctx.rotate(-0.55);
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.roundRect(-12, 0, 32, 78, 8);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.roundRect(8 + stride * 0.6, -78, 28, 76, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Broad armored torso (massive trapezoidal silhouette)
  ctx.fillStyle = pal.secondary;
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, -158);
  ctx.lineTo(46, -158);
  ctx.lineTo(34, -72);
  ctx.lineTo(-34, -72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing amber core emblem on chestplate
  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.moveTo(0, -138);
  ctx.lineTo(14, -118);
  ctx.lineTo(0, -98);
  ctx.lineTo(-14, -118);
  ctx.closePath();
  ctx.fill();

  // Rope belt
  ctx.fillStyle = pal.primary;
  ctx.fillRect(-36, -84, 72, 12);

  // Layered basalt shoulder pauldrons
  ctx.fillStyle = pal.dark;
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-58, -166, 32, 34, 8);
  ctx.roundRect(26, -166, 32, 34, 8);
  ctx.fill();
  ctx.stroke();

  // Stern guardian head & horned stone crest
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.roundRect(-16, -188, 34, 32, 8);
  ctx.fill();

  ctx.fillStyle = pal.primary;
  ctx.beginPath();
  ctx.moveTo(-20, -182);
  ctx.lineTo(0, -198);
  ctx.lineTo(22, -182);
  ctx.lineTo(18, -174);
  ctx.lineTo(-16, -174);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f1209';
  ctx.fillRect(6, -172, 9, 4);

  // Arms & Colossal Stone Gauntlets
  if (pose === 'punch') {
    drawStoneGauntlet(ctx, -28, -114, 21, pal.secondary, pal.primary);
    ctx.strokeStyle = pal.skin;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(28, -138);
    ctx.lineTo(76, -126);
    ctx.stroke();
    drawStoneGauntlet(ctx, 88, -126, 28, pal.primary, pal.glow);
  } else if (pose === 'special') {
    ctx.strokeStyle = pal.skin;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(20, -138);
    ctx.lineTo(62, -92);
    ctx.stroke();
    drawStoneGauntlet(ctx, 68, -82, 32, pal.primary, pal.glow);
    drawStoneGauntlet(ctx, 36, -96, 26, pal.primary, pal.glow);
  } else if (pose === 'block') {
    // Crossed stone wall gauntlets
    drawStoneGauntlet(ctx, 36, -136, 28, pal.primary, pal.glow);
    drawStoneGauntlet(ctx, 40, -100, 28, pal.primary, pal.glow);
  } else if (pose === 'win') {
    drawStoneGauntlet(ctx, -36, -158, 26, pal.primary, pal.glow);
    drawStoneGauntlet(ctx, 44, -168, 28, pal.primary, pal.glow);
  } else {
    drawStoneGauntlet(ctx, -32, -112, 22, pal.secondary, pal.primary);
    drawStoneGauntlet(ctx, 42, -118, 25, pal.primary, pal.glow);
  }
}

function drawStoneGauntlet(ctx, x, y, r, fill, rune) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = rune;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 0.7);
  ctx.lineTo(r * 0.8, -r * 0.9);
  ctx.lineTo(r * 1.1, 0);
  ctx.lineTo(r * 0.8, r * 0.9);
  ctx.lineTo(-r, r * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing magma seam
  ctx.strokeStyle = rune;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.4, 0);
  ctx.lineTo(r * 0.5, 0);
  ctx.stroke();
  ctx.restore();
}

function drawMoveRangeArc(ctx, fighter) {
  const m = fighter.currentMove;
  if (!m) return;

  const hitbox = getActiveHitbox(fighter);
  const progress = Math.min(1, fighter.moveTimer / (m.startup + m.active));
  const dir = fighter.facing;
  const originX = fighter.x + dir * (fighter.config.bodyWidth * 0.22);
  const centerY = fighter.y + m.yOffset;
  const endX = originX + dir * m.reach;

  ctx.save();

  // Subtle range bracket on active frames so players & spectators clearly read reach
  if (hitbox) {
    ctx.fillStyle = fighter.id === 'kite' ? 'rgba(43, 232, 216, 0.14)' : 'rgba(242, 163, 58, 0.16)';
    ctx.strokeStyle = fighter.palette.glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hitbox.x, hitbox.y, hitbox.w, hitbox.h, 10);
    ctx.fill();
    ctx.stroke();
  }

  // Stylized slash / impact arc
  ctx.strokeStyle = fighter.palette.glow;
  ctx.lineWidth = m.key === 'special' ? 8 : m.key === 'kick' ? 6 : 4.5;
  ctx.beginPath();
  if (fighter.id === 'kite') {
    ctx.moveTo(originX, centerY - m.height * 0.36);
    ctx.quadraticCurveTo(endX + dir * 18, centerY, originX + dir * (m.reach * 0.45), centerY + m.height * 0.42);
  } else {
    ctx.moveTo(originX, centerY);
    ctx.lineTo(endX, centerY);
  }
  ctx.stroke();

  // Bright tip flare at maximum reach
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85 * (1 - progress * 0.3);
  ctx.beginPath();
  ctx.arc(endX, centerY, m.key === 'special' ? 14 : 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBlockBarrier(ctx, fighter, elapsed) {
  const impact = fighter.blockImpactTimer > 0;
  const shieldX = fighter.x + fighter.facing * (fighter.config.bodyWidth * 0.56);
  const shieldY = fighter.y - fighter.config.bodyHeight * 0.54;

  ctx.save();
  ctx.translate(shieldX, shieldY);
  ctx.strokeStyle = impact ? '#ffffff' : fighter.palette.glow;
  ctx.fillStyle = fighter.id === 'kite' ? 'rgba(43, 232, 216, 0.24)' : 'rgba(242, 163, 58, 0.28)';
  ctx.lineWidth = impact ? 5 : 3;

  const r = fighter.id === 'boulder' ? 58 : 48;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + elapsed * 0.8;
    const px = Math.cos(a) * r * 0.55;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
