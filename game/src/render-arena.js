// Dusk Twin-Shrine Courtyard stage renderer — crisp woodblock-inspired layers that keep fighters high-contrast.

import { STAGE } from './roster.js';

const LANTERN_XS = [152, 348, 932, 1128];

export function renderShrineArena(ctx, elapsed) {
  const { width, height, groundY } = STAGE;

  // 1. Stepped dusk sky bands (crisp woodblock dusk aesthetic + clean contrast)
  const skyBands = [
    { y: 0, h: 110, color: '#0d1226' },
    { y: 110, h: 95, color: '#171a36' },
    { y: 205, h: 95, color: '#271f42' },
    { y: 300, h: 95, color: '#3d2647' },
    { y: 395, h: 95, color: '#593048' },
    { y: 490, h: groundY - 490, color: '#703b46' },
  ];
  for (const band of skyBands) {
    ctx.fillStyle = band.color;
    ctx.fillRect(0, band.y, width, band.h + 1);
  }

  // 2. Setting dusk sun & sacred ring on the horizon
  const sunX = width * 0.5;
  const sunY = 392;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ff9e5e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 156, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#eb7b4e';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 96, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffd089';
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Horizontal dusk clouds
  ctx.fillStyle = 'rgba(22, 18, 40, 0.55)';
  drawCloudStrip(ctx, 210, 178, 250, 16);
  drawCloudStrip(ctx, 980, 152, 290, 18);
  drawCloudStrip(ctx, 640, 246, 360, 14);

  // 3. Distant mountain ridge silhouette
  ctx.fillStyle = '#1d1830';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(0, 430);
  ctx.lineTo(190, 368);
  ctx.lineTo(390, 418);
  ctx.lineTo(640, 356);
  ctx.lineTo(890, 416);
  ctx.lineTo(1095, 364);
  ctx.lineTo(width, 426);
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // 4. Twin Torii Gates (Storm Shrine on left, Stone Shrine on right)
  drawToriiGate(ctx, 250, groundY - 62, 0.92, '#171529', '#2be8d8', elapsed);
  drawToriiGate(ctx, 1030, groundY - 62, 0.92, '#1a1524', '#f2a33a', elapsed);

  // 5. Low courtyard sanctuary wall (dark neutral backdrop behind fighters so silhouettes pop)
  const wallTop = groundY - 76;
  ctx.fillStyle = '#141524';
  ctx.fillRect(0, wallTop, width, 76);
  ctx.fillStyle = '#24263d';
  ctx.fillRect(0, wallTop, width, 7);

  // Wall panel divisions
  ctx.strokeStyle = '#1d2036';
  ctx.lineWidth = 2;
  for (let x = 80; x < width; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, wallTop + 8);
    ctx.lineTo(x, groundY);
    ctx.stroke();
  }

  // 6. Four stone lanterns (Toro) with warm flickering dusk glow
  for (let i = 0; i < LANTERN_XS.length; i++) {
    drawStoneLantern(ctx, LANTERN_XS[i], groundY, elapsed + i * 1.1);
  }

  // 7. Courtyard stone floor & spacing markers
  ctx.fillStyle = '#1b1d2e';
  ctx.fillRect(0, groundY, width, height - groundY);

  // Crisp top stone curb
  ctx.fillStyle = '#474c6e';
  ctx.fillRect(STAGE.leftWall - 24, groundY, STAGE.rightWall - STAGE.leftWall + 48, 6);
  ctx.fillStyle = '#2b2f47';
  ctx.fillRect(0, groundY + 6, width, 16);

  // Footsies range ticks every 100px from center
  const centerX = width * 0.5;
  ctx.fillStyle = '#6c739c';
  ctx.fillRect(centerX - 2, groundY, 4, 18);
  for (let offset = 100; offset <= 500; offset += 100) {
    ctx.fillStyle = offset % 200 === 0 ? '#555c82' : '#3a3f5c';
    ctx.fillRect(centerX - offset - 1, groundY + 2, 2, 12);
    ctx.fillRect(centerX + offset - 1, groundY + 2, 2, 12);
  }

  // Boundary stone pillars at leftWall and rightWall
  drawBoundaryPillar(ctx, STAGE.leftWall - 22, groundY, '#2be8d8');
  drawBoundaryPillar(ctx, STAGE.rightWall + 22, groundY, '#f2a33a');
}

function drawCloudStrip(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, h * 0.5);
  ctx.fill();
}

function drawToriiGate(ctx, cx, baseY, scale, bodyColor, emblemColor, elapsed) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  ctx.fillStyle = bodyColor;
  // Two main pillars
  ctx.fillRect(-78, -210, 20, 210);
  ctx.fillRect(58, -210, 20, 210);

  // Lower tie beam (nuki)
  ctx.fillRect(-98, -162, 196, 15);

  // Curved upper lintel (kasagi)
  ctx.beginPath();
  ctx.moveTo(-124, -212);
  ctx.quadraticCurveTo(0, -198, 124, -212);
  ctx.lineTo(116, -192);
  ctx.quadraticCurveTo(0, -182, -116, -192);
  ctx.closePath();
  ctx.fill();

  // Center tablet with subtle elemental accent
  ctx.fillStyle = emblemColor;
  ctx.globalAlpha = 0.55 + 0.15 * Math.sin(elapsed * 2.2);
  ctx.fillRect(-8, -190, 16, 26);

  ctx.restore();
}

function drawStoneLantern(ctx, x, groundY, phase) {
  const flicker = 0.78 + 0.16 * Math.sin(phase * 4.3);

  // Warm ambient halo
  ctx.save();
  ctx.globalAlpha = 0.16 * flicker;
  ctx.fillStyle = '#ffb35c';
  ctx.beginPath();
  ctx.arc(x, groundY - 96, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Pedestal & post
  ctx.fillStyle = '#282b42';
  ctx.fillRect(x - 18, groundY - 14, 36, 14);
  ctx.fillRect(x - 9, groundY - 78, 18, 64);
  ctx.fillRect(x - 20, groundY - 84, 40, 8);

  // Light chamber
  ctx.fillStyle = '#1f2236';
  ctx.fillRect(x - 15, groundY - 110, 30, 26);
  ctx.fillStyle = `rgba(255, 196, 107, ${0.88 * flicker})`;
  ctx.fillRect(x - 8, groundY - 105, 16, 16);

  // Pagoda cap
  ctx.fillStyle = '#2d314d';
  ctx.beginPath();
  ctx.moveTo(x - 28, groundY - 110);
  ctx.lineTo(x, groundY - 130);
  ctx.lineTo(x + 28, groundY - 110);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, groundY - 133, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoundaryPillar(ctx, x, groundY, runeColor) {
  ctx.fillStyle = '#23263b';
  ctx.fillRect(x - 12, groundY - 62, 24, 62);
  ctx.fillStyle = '#393e5e';
  ctx.fillRect(x - 15, groundY - 68, 30, 8);
  ctx.fillStyle = runeColor;
  ctx.globalAlpha = 0.65;
  ctx.fillRect(x - 3, groundY - 48, 6, 26);
  ctx.globalAlpha = 1;
}
