// HUD, special burst waves, hit sparks, floating damage numbers, round banners, and always-visible control cards.

import { STAGE } from './roster.js';

export function renderCombatEffects(ctx, effects) {
  // 0. Weapon & strike range trails (clearly visualizes attack reach on punch/kick)
  if (effects.slashTrails) {
    for (const tr of effects.slashTrails) {
      const t = Math.min(1, tr.age / tr.duration);
      if (t < 0.12) continue;
      const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
      const dir = tr.facing;
      const startX = tr.fighter.x + dir * (tr.fighter.config.bodyWidth * 0.22);
      const endX = startX + dir * tr.move.reach;
      const cy = tr.fighter.y + tr.move.yOffset;

      ctx.save();
      ctx.globalAlpha = Math.max(0, fade * 0.82);
      const grad = ctx.createLinearGradient(startX, cy, endX, cy);
      grad.addColorStop(0, 'rgba(255,255,255,0.05)');
      grad.addColorStop(0.65, tr.color);
      grad.addColorStop(1, tr.glow);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(startX, cy - tr.move.height * 0.26);
      ctx.quadraticCurveTo((startX + endX) * 0.55, cy - tr.move.height * 0.56, endX, cy);
      ctx.quadraticCurveTo((startX + endX) * 0.55, cy + tr.move.height * 0.56, startX, cy + tr.move.height * 0.26);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(startX + dir * 24, cy - tr.move.height * 0.34);
      ctx.quadraticCurveTo(endX + dir * 8, cy, startX + dir * 24, cy + tr.move.height * 0.34);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 1. Special burst waves (Tempest wind tornado / Monolith stone spikes)
  for (const bw of effects.burstWaves) {
    const t = Math.min(1, bw.age / bw.duration);
    ctx.save();
    if (bw.fighterId === 'kite') {
      drawTempestBurstEffect(ctx, bw, t);
    } else {
      drawMonolithQuakeEffect(ctx, bw, t);
    }
    if (bw.moveName && t < 0.85) {
      ctx.textAlign = 'center';
      ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090b16';
      const labelX = bw.x + bw.facing * (bw.reach * 0.48);
      const labelY = STAGE.groundY - 266;
      ctx.strokeText(`★ ${bw.moveName.toUpperCase()} ★`, labelX, labelY);
      ctx.fillStyle = bw.glow;
      ctx.fillText(`★ ${bw.moveName.toUpperCase()} ★`, labelX, labelY);
    }
    ctx.restore();
  }

  // 2. Expanding hit rings
  for (const ring of effects.hitRings) {
    const t = ring.age / ring.duration;
    ctx.save();
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(1.5, (1 - t) * 7);
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, 12 + t * ring.maxRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp 4-point impact star on early frames
    if (t < 0.45) {
      const starR = (0.45 - t) * ring.maxRadius * 1.3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ring.x - starR, ring.y);
      ctx.lineTo(ring.x - 5, ring.y - 5);
      ctx.lineTo(ring.x, ring.y - starR);
      ctx.lineTo(ring.x + 5, ring.y - 5);
      ctx.lineTo(ring.x + starR, ring.y);
      ctx.lineTo(ring.x + 5, ring.y + 5);
      ctx.lineTo(ring.x, ring.y + starR);
      ctx.lineTo(ring.x - 5, ring.y + 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Sparks & footstep dust
  for (const p of effects.particles) {
    const alpha = Math.max(0, 1 - p.age / p.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.size * 1.4, -p.size * 0.45, p.size * 2.8, p.size * 0.9);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Floating damage numbers & range/counter badges
  for (const ft of effects.floatingTexts) {
    const t = ft.age / ft.duration;
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.textAlign = 'center';

    const mainPx = Math.round(30 * ft.scale);
    ctx.font = `900 ${mainPx}px "Segoe UI", system-ui, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#090b14';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);

    if (ft.subtext) {
      ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.subtext, ft.x, ft.y - mainPx * 0.85);
      ctx.fillStyle = '#ffe58f';
      ctx.fillText(ft.subtext, ft.x, ft.y - mainPx * 0.85);
    }
    ctx.restore();
  }
}

function drawTempestBurstEffect(ctx, bw, t) {
  const dir = bw.facing;
  const currentReach = bw.reach * Math.min(1, t * 2.4);
  const endX = bw.x + dir * currentReach;
  const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;

  ctx.globalAlpha = fade * 0.9;
  // Sweeping cyclone beam
  const grad = ctx.createLinearGradient(bw.x, bw.y, endX, bw.y);
  grad.addColorStop(0, 'rgba(43, 232, 216, 0.15)');
  grad.addColorStop(0.5, 'rgba(155, 252, 244, 0.78)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(bw.x, bw.y - 26);
  ctx.lineTo(endX, bw.y - 68);
  ctx.lineTo(endX + dir * 24, bw.y);
  ctx.lineTo(endX, bw.y + 68);
  ctx.lineTo(bw.x, bw.y + 26);
  ctx.closePath();
  ctx.fill();

  // Razor wind vortex rings along beam
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  for (let i = 1; i <= 4; i++) {
    const rx = bw.x + dir * (currentReach * (i / 4));
    const ry = bw.y;
    ctx.beginPath();
    ctx.ellipse(rx, ry, 16, 42 + i * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMonolithQuakeEffect(ctx, bw, t) {
  const dir = bw.facing;
  const fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
  ctx.globalAlpha = fade;

  // Three erupting stone monolith pillars from courtyard floor
  for (let i = 0; i < 3; i++) {
    const delay = i * 0.12;
    const localT = Math.max(0, Math.min(1, (t - delay) * 3.2));
    if (localT <= 0) continue;

    const px = bw.x + dir * (68 + i * 88);
    const spikeH = (108 + i * 24) * localT;
    const spikeW = 42 + i * 6;

    ctx.fillStyle = '#4a3121';
    ctx.strokeStyle = '#ffd27d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(px - spikeW * 0.5, STAGE.groundY);
    ctx.lineTo(px + dir * 12, STAGE.groundY - spikeH);
    ctx.lineTo(px + spikeW * 0.5, STAGE.groundY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magma fissure inside each spike
    ctx.strokeStyle = '#ff8c2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, STAGE.groundY - 8);
    ctx.lineTo(px + dir * 8, STAGE.groundY - spikeH * 0.76);
    ctx.stroke();
  }
}

export function renderMatchHud(ctx, matchState, elapsed) {
  const { p1, p2, roundNumber, p1Wins, p2Wins, timerSeconds, practiceMode } = matchState;

  // Top HUD bar backdrop
  ctx.save();
  ctx.fillStyle = 'rgba(10, 12, 24, 0.82)';
  ctx.fillRect(28, 14, STAGE.width - 56, 84);
  ctx.strokeStyle = '#383e63';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 14, STAGE.width - 56, 84);

  // Player 1 Health Bar (drains toward center)
  drawHealthBar(ctx, {
    x: 48,
    y: 48,
    w: 492,
    h: 30,
    fighter: p1,
    wins: p1Wins,
    alignRight: true,
    tag: 'P1',
  });

  // Player 2 Health Bar (drains toward center)
  drawHealthBar(ctx, {
    x: STAGE.width - 48 - 492,
    y: 48,
    w: 492,
    h: 30,
    fighter: p2,
    wins: p2Wins,
    alignRight: false,
    tag: practiceMode ? 'DUMMY' : 'P2',
  });

  // Center Timer Plaque
  const cx = STAGE.width * 0.5;
  ctx.fillStyle = '#16192e';
  ctx.strokeStyle = timerSeconds <= 10 ? '#ff5964' : '#e6b86a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(cx - 56, 18, 112, 74, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = timerSeconds <= 10 ? '#ff6b6b' : '#fff7e6';
  ctx.fillText(String(Math.ceil(Math.max(0, timerSeconds))).padStart(2, '0'), cx, 60);

  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#b9c0e0';
  ctx.fillText(`ROUND ${roundNumber} · BO3`, cx, 82);

  // Bottom Special Gauges & Always-Visible Two-Player Controls
  drawSpecialMeter(ctx, 48, 606, 360, p1, '[H] SPECIAL', false, elapsed);
  drawSpecialMeter(ctx, STAGE.width - 48 - 360, 606, 360, p2, '[/] SPECIAL', true, elapsed);

  drawAlwaysOnControlsBar(ctx, practiceMode);
  ctx.restore();
}

function drawHealthBar(ctx, { x, y, w, h, fighter, wins, alignRight, tag }) {
  const hpRatio = Math.max(0, Math.min(1, fighter.hp / fighter.maxHp));
  const trailRatio = Math.max(0, Math.min(1, fighter.trailHp / fighter.maxHp));

  // Fighter name + HP numbers + Round win orbs
  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = fighter.palette.primary;
  if (alignRight) {
    ctx.textAlign = 'left';
    ctx.fillText(`${tag} · ${fighter.displayName}`, x, y - 10);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e5e9f8';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(fighter.hp)} / ${fighter.maxHp} HP`, x + w - 58, y - 10);
  } else {
    ctx.textAlign = 'right';
    ctx.fillText(`${fighter.displayName} · ${tag}`, x + w, y - 10);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e5e9f8';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.ceil(fighter.hp)} / ${fighter.maxHp} HP`, x + 58, y - 10);
  }

  // Round win dots (2 dots for Best of 3)
  for (let i = 0; i < STAGE.roundsToWin; i++) {
    const dotX = alignRight ? x + w - 12 - i * 20 : x + 12 + i * 20;
    const dotY = y - 16;
    const won = i < wins;
    ctx.fillStyle = won ? '#ffd166' : '#262b45';
    ctx.strokeStyle = '#e6b86a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dotX, dotY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Bar frame
  ctx.fillStyle = '#181b2e';
  ctx.fillRect(x, y, w, h);

  // Delayed damage trail
  const trailW = w * trailRatio;
  ctx.fillStyle = '#e63946';
  if (alignRight) {
    ctx.fillRect(x + (w - trailW), y + 2, trailW, h - 4);
  } else {
    ctx.fillRect(x, y + 2, trailW, h - 4);
  }

  // Active HP fill
  const fillW = w * hpRatio;
  ctx.fillStyle = fighter.palette.primary;
  if (alignRight) {
    ctx.fillRect(x + (w - fillW), y + 2, fillW, h - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(x + (w - fillW), y + 2, fillW, 7);
  } else {
    ctx.fillRect(x, y + 2, fillW, h - 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.fillRect(x, y + 2, fillW, 7);
  }

  ctx.strokeStyle = '#6c759e';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

function drawSpecialMeter(ctx, x, y, w, fighter, keyHint, alignRight, elapsed) {
  const h = 18;
  const ratio = Math.max(0, Math.min(1, fighter.meter / STAGE.maxMeter));
  const ready = fighter.meter >= STAGE.maxMeter && fighter.specialCooldown <= 0;
  const cooling = fighter.specialCooldown > 0;

  ctx.fillStyle = '#121424';
  ctx.fillRect(x, y, w, h);

  if (cooling) {
    const cdRatio = 1 - fighter.specialCooldown / fighter.config.specialCooldown;
    const cw = w * Math.max(0, Math.min(1, cdRatio));
    ctx.fillStyle = '#4c5378';
    ctx.fillRect(alignRight ? x + (w - cw) : x, y + 2, cw, h - 4);
  } else {
    const mw = w * ratio;
    const pulse = ready ? 0.65 + 0.35 * Math.sin(elapsed * 10) : 1;
    ctx.fillStyle = ready ? fighter.palette.glow : fighter.palette.primary;
    ctx.globalAlpha = pulse;
    ctx.fillRect(alignRight ? x + (w - mw) : x, y + 2, mw, h - 4);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = ready ? '#fff3b0' : '#4a5178';
  ctx.lineWidth = ready ? 2.5 : 1.5;
  ctx.strokeRect(x, y, w, h);

  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = alignRight ? 'right' : 'left';
  const textX = alignRight ? x + w - 8 : x + 8;
  const label = ready
    ? `★ MAX READY — PRESS ${keyHint}`
    : cooling
      ? `SPECIAL COOLDOWN ${fighter.specialCooldown.toFixed(1)}s`
      : `SPECIAL GAUGE ${Math.floor(fighter.meter)}% · ${keyHint}`;

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#070914';
  ctx.strokeText(label, textX, y + 14);
  ctx.fillStyle = ready ? '#fffbe0' : cooling ? '#d9dff7' : '#ffffff';
  ctx.fillText(label, textX, y + 14);
}

function drawAlwaysOnControlsBar(ctx, practiceMode) {
  const barY = 636;
  ctx.fillStyle = 'rgba(9, 11, 20, 0.90)';
  ctx.fillRect(28, barY, STAGE.width - 56, 70);
  ctx.strokeStyle = '#303657';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, barY, STAGE.width - 56, 70);

  ctx.textAlign = 'left';
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#2be8d8';
  ctx.fillText('PLAYER 1 (LEFT)', 44, barY + 24);
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e7ecfa';
  ctx.fillText('[A / D] Move   [W] Jump   [S] Block   [F] Punch   [G] Kick   [H] Special   [L-Shift] Dash', 44, barY + 50);

  ctx.textAlign = 'right';
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2a33a';
  ctx.fillText(practiceMode ? 'PRACTICE DUMMY (P2 KEYS ACTIVE)' : 'PLAYER 2 (RIGHT)', STAGE.width - 44, barY + 24);
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e7ecfa';
  ctx.fillText('[← / →] Move   [↑] Jump   [↓] Block   [,] Punch   [.] Kick   [/] Special   [R-Shift] Dash', STAGE.width - 44, barY + 50);
}

export function renderCenterBanner(ctx, banner) {
  if (!banner) return;
  const cx = STAGE.width * 0.5;
  const cy = 268;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 10, 22, 0.86)';
  ctx.strokeStyle = banner.accent || '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - 330, cy - 78, 660, 148, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = banner.color || '#ffffff';
  ctx.fillText(banner.headline, cx, cy - 8);

  if (banner.subline) {
    ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = banner.accent || '#ffd166';
    ctx.fillText(banner.subline, cx, cy + 38);
  }
  ctx.restore();
}
