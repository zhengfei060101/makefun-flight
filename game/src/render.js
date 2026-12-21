// Aurora Runway renderer: pseudo-3D chase view on a 2D canvas.
// Everything is drawn from the flight state; no images, no network.

const W = 1280, H = 720, HORIZON = 330;

function project(f, x, y, z) {
  const dz = z - f.z;
  if (dz < 8) return null;
  const scale = 620 / dz;
  return {
    sx: W / 2 + (x - f.x) * scale,
    sy: HORIZON + (f.y - y) * scale + f.pitch * 90,
    scale,
    dz,
  };
}

function drawSky(ctx, f, world, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  g.addColorStop(0, '#101736');
  g.addColorStop(0.55, '#3a2a63');
  g.addColorStop(0.85, '#b4526b');
  g.addColorStop(1, '#f2a65a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 60);
  // aurora ribbons
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const y = 60 + band * 34 + Math.sin(x / 210 + t * 0.25 + band * 1.7) * 26;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${90 + band * 30},255,${190 - band * 40},${0.20 - band * 0.05})`;
    ctx.lineWidth = 17 - band * 4;
    ctx.stroke();
  }
  for (const s of world.stars) {
    const a = 0.35 + 0.3 * Math.sin(t * 2 + s.tw);
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.fillRect(s.x * W, s.y * HORIZON, 2, 2);
  }
  // low sun
  const sun = ctx.createRadialGradient(W * 0.72, HORIZON - 26, 4, W * 0.72, HORIZON - 26, 120);
  sun.addColorStop(0, 'rgba(255,214,150,0.95)');
  sun.addColorStop(0.25, 'rgba(255,160,90,0.55)');
  sun.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(W * 0.72 - 130, HORIZON - 160, 260, 190);
}

function drawGround(ctx, f, world) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, '#4a3a5e');
  g.addColorStop(0.35, '#2e3a52');
  g.addColorStop(1, '#16283c');
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // valley floor grid rushing past
  ctx.strokeStyle = 'rgba(120,220,255,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const z = Math.floor(f.z / 120) * 120 + i * 120;
    const a = project(f, -420, 0, z), b = project(f, 420, 0, z);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
  }
  for (const lane of [-420, -210, 0, 210, 420]) {
    const a = project(f, lane, 0, f.z + 60), b = project(f, lane, 0, f.z + 2600);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
  }
  // river of light down the valley
  ctx.strokeStyle = 'rgba(255,190,110,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const z = f.z + 80 + i * 130;
    const p = project(f, Math.sin(z / 900) * 150, 0, z);
    if (!p) continue;
    i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy);
  }
  ctx.stroke();
}

function drawPeaks(ctx, f, world) {
  const sorted = [...world.peaks].sort((a, b) => b.z - a.z);
  for (const p of sorted) {
    const base = project(f, p.side * p.off, 0, p.z);
    const top = project(f, p.side * p.off, p.h, p.z);
    if (!base || !top || base.dz > 3400) continue;
    const w = p.w * base.scale;
    const shade = Math.max(0.25, 1 - base.dz / 3400);
    ctx.fillStyle = `rgba(${38 + 30 * shade},${34 + 26 * shade},${72 + 40 * shade},1)`;
    ctx.beginPath();
    ctx.moveTo(base.sx - w, base.sy);
    ctx.lineTo(top.sx, top.sy);
    ctx.lineTo(base.sx + w, base.sy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(240,240,255,${0.75 * shade})`;
    ctx.beginPath();
    ctx.moveTo(top.sx - w * 0.16, top.sy + (base.sy - top.sy) * 0.16);
    ctx.lineTo(top.sx, top.sy);
    ctx.lineTo(top.sx + w * 0.16, top.sy + (base.sy - top.sy) * 0.16);
    ctx.closePath(); ctx.fill();
  }
}

function drawClouds(ctx, f, world) {
  for (const c of world.clouds) {
    const p = project(f, c.x, c.y, c.z);
    if (!p || p.dz > 3000) continue;
    const r = c.s * p.scale;
    ctx.fillStyle = 'rgba(255,205,190,0.20)';
    for (const [dx, dy, rr] of [[0, 0, 1], [-0.7, 0.15, 0.7], [0.7, 0.12, 0.75]]) {
      ctx.beginPath();
      ctx.ellipse(p.sx + dx * r, p.sy + dy * r * 0.4, r * rr, r * 0.34 * rr, 0, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawRings(ctx, f, world, t) {
  const sorted = [...world.rings].sort((a, b) => b.z - a.z);
  for (const ring of sorted) {
    const p = project(f, ring.x, ring.y, ring.z);
    if (!p || p.dz > 3200 || p.dz < 55) continue;
    const r = ring.r * p.scale;
    const next = !ring.hit && !ring.missed;
    ctx.lineWidth = Math.max(2, 5 * p.scale);
    ctx.strokeStyle = ring.hit ? 'rgba(120,255,170,0.9)'
      : ring.missed ? 'rgba(255,90,90,0.45)'
      : `rgba(255,${205 + Math.round(30 * Math.sin(t * 4))},90,0.95)`;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = next ? 18 : 4;
    ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, 6.29); ctx.stroke();
    ctx.shadowBlur = 0;
    if (next && p.dz < 1400) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `600 ${Math.max(13, 15 * p.scale)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(p.dz)} m`, p.sx, p.sy - r - 10);
    }
  }
}

function drawRunway(ctx, f, world, t) {
  const z0 = world.runwayZ, z1 = world.runwayZ + 900;
  const corners = [[-46, z0], [46, z0], [46, z1], [-46, z1]]
    .map(([x, z]) => project(f, x, 0, z));
  if (corners.some(c => !c)) return;
  ctx.fillStyle = '#232733';
  ctx.beginPath();
  corners.forEach((c, i) => i === 0 ? ctx.moveTo(c.sx, c.sy) : ctx.lineTo(c.sx, c.sy));
  ctx.closePath(); ctx.fill();
  // threshold stripes + centreline
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = -3; i <= 3; i++) {
    const a = project(f, i * 12, 0, z0 + 14), b = project(f, i * 12, 0, z0 + 90);
    if (a && b) ctx.fillRect(a.sx - 2 * a.scale, a.sy, 4 * a.scale, Math.max(2, b.sy - a.sy));
  }
  for (let z = z0 + 140; z < z1 - 60; z += 110) {
    const a = project(f, 0, 0, z), b = project(f, 0, 0, z + 55);
    if (a && b) ctx.fillRect(a.sx - 1.6 * a.scale, a.sy, 3.2 * a.scale, Math.max(2, b.sy - a.sy));
  }
  // edge lights, chasing toward the threshold
  for (let z = z0 - 500; z <= z1; z += 90) {
    for (const side of [-52, 52]) {
      const p = project(f, side, 0, z);
      if (!p) continue;
      const on = Math.floor(t * 3 + z / 90) % 3 === 0;
      ctx.fillStyle = z < z0 ? (on ? '#7df9ff' : 'rgba(125,249,255,0.35)') : '#ffd76a';
      ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(1.6, 3.2 * p.scale), 0, 6.29); ctx.fill();
    }
  }
  // PAPI lights: two red two white when on glidepath
  const papi = project(f, -70, 0, z0 + 260);
  if (papi) {
    const ideal = (world.runwayZ - f.z) * 0.055;
    const high = f.y > ideal + 26, low = f.y < ideal - 26;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = (high ? i < 1 : low ? i < 3 : i < 2) ? '#ffffff' : '#ff4040';
      ctx.beginPath();
      ctx.arc(papi.sx + i * 13 * papi.scale, papi.sy, Math.max(2, 4 * papi.scale), 0, 6.29);
      ctx.fill();
    }
  }
}

function drawPlane(ctx, f, t) {
  const cx = W / 2, cy = H * 0.66 + Math.sin(t * 2.1) * 4;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.bank * 0.55);
  const s = 1.55;
  ctx.scale(s, s);
  // wings
  const wing = ctx.createLinearGradient(-120, 0, 120, 0);
  wing.addColorStop(0, '#2b3a67'); wing.addColorStop(0.5, '#e8ecf7'); wing.addColorStop(1, '#2b3a67');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-118, 16); ctx.lineTo(-26, -4); ctx.lineTo(26, -4); ctx.lineTo(118, 16);
  ctx.lineTo(104, 26); ctx.lineTo(-104, 26); ctx.closePath(); ctx.fill();
  // tail fin
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.moveTo(-7, -16); ctx.lineTo(0, -52); ctx.lineTo(9, -16); ctx.closePath(); ctx.fill();
  // fuselage
  const body = ctx.createLinearGradient(0, -30, 0, 34);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.6, '#c9d4ee'); body.addColorStop(1, '#7d8db3');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 2, 21, 34, 0, 0, 6.29); ctx.fill();
  // canopy
  const glass = ctx.createLinearGradient(0, -26, 0, 4);
  glass.addColorStop(0, '#bfe9ff'); glass.addColorStop(1, '#2a6ea8');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -13, 12, 15, 0, 0, 6.29); ctx.fill();
  // stripe + nav lights
  ctx.fillStyle = '#ff7a59';
  ctx.fillRect(-21, 12, 42, 6);
  const blink = Math.floor(t * 2) % 2 === 0;
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(-116, 18, 4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#30ff88'; ctx.beginPath(); ctx.arc(116, 18, 4, 0, 6.29); ctx.fill();
  if (blink) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -50, 3.4, 0, 6.29); ctx.fill(); }
  ctx.restore();
}

function gauge(ctx, x, y, label, value, unit, frac, color) {
  ctx.fillStyle = 'rgba(10,16,38,0.72)';
  ctx.strokeStyle = 'rgba(140,200,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, 168, 74, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9fc6ff';
  ctx.font = '600 13px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 14, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui';
  ctx.fillText(value, x + 14, y + 54);
  ctx.font = '600 13px system-ui'; ctx.fillStyle = '#9fc6ff';
  ctx.fillText(unit, x + 14 + ctx.measureText(value).width + 34, y + 54);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 14, y + 62, 140, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x + 14, y + 62, 140 * Math.max(0, Math.min(1, frac)), 5);
}

function drawHud(ctx, f, world) {
  gauge(ctx, 26, H - 104, 'AIRSPEED', String(Math.round(f.speed * 3.6)), 'km/h', f.speed / 160, '#7df9ff');
  gauge(ctx, W - 194, H - 104, 'ALTITUDE', String(Math.max(0, Math.round(f.y))), 'm', f.y / 420, '#ffd76a');
  // score + rings + clock
  ctx.fillStyle = 'rgba(10,16,38,0.72)';
  ctx.strokeStyle = 'rgba(140,200,255,0.5)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 190, 22, 380, 62, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '800 30px system-ui';
  ctx.fillText(`SCORE ${f.score}`, W / 2 - 92, 64);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(`◎ ${f.ringsHit}/${world.rings.length}`, W / 2 + 78, 64);
  ctx.fillStyle = '#9fc6ff'; ctx.font = '700 22px system-ui';
  const mm = String(Math.floor(f.time / 60)), ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  ctx.fillText(`${mm}:${ss}`, W / 2 + 158, 62);
  // artificial horizon mini
  ctx.save();
  ctx.translate(110, 110);
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, 6.29); ctx.clip();
  ctx.rotate(-f.bank * 0.7);
  ctx.fillStyle = '#3f7fbf'; ctx.fillRect(-70, -70 + f.pitch * 60, 140, 70);
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-70, f.pitch * 60, 140, 70);
  ctx.restore();
  ctx.strokeStyle = 'rgba(200,230,255,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(110, 110, 56, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffd76a';
  ctx.beginPath(); ctx.moveTo(76, 110); ctx.lineTo(98, 110); ctx.moveTo(122, 110); ctx.lineTo(144, 110); ctx.stroke();
  // next-ring arrow
  const next = world.rings.find(r => !r.hit && !r.missed);
  const target = next ?? { x: 0, y: 30, z: world.runwayZ };
  const dx = target.x - f.x, dy = target.y - f.y;
  const ang = Math.atan2(-dy, dx);
  ctx.save();
  ctx.translate(W - 110, 110);
  ctx.fillStyle = 'rgba(10,16,38,0.72)';
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.5)'; ctx.stroke();
  ctx.rotate(ang);
  ctx.fillStyle = next ? '#ffd76a' : '#7df9ff';
  ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(-16, -15); ctx.lineTo(-6, 0); ctx.lineTo(-16, 15);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#cfe6ff'; ctx.font = '600 14px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(next ? 'NEXT RING' : 'RUNWAY', W - 110, 188);
  if (f.messageT > 0) {
    ctx.font = '800 44px system-ui';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.shadowColor = '#ff9a3c'; ctx.shadowBlur = 22;
    ctx.fillText(f.message, W / 2, 190);
    ctx.shadowBlur = 0;
  }
}

export function draw(ctx, f, world, t) {
  ctx.save();
  if (f.shake > 0) ctx.translate((Math.random() - 0.5) * f.shake, (Math.random() - 0.5) * f.shake);
  drawSky(ctx, f, world, t);
  drawPeaks(ctx, f, world);
  drawGround(ctx, f, world);
  drawRunway(ctx, f, world, t);
  drawRings(ctx, f, world, t);
  drawClouds(ctx, f, world);
  drawPlane(ctx, f, t);
  ctx.restore();
  drawHud(ctx, f, world);
  if (f.state === 'title') {
    ctx.fillStyle = 'rgba(6,10,28,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff'; ctx.font = '900 92px system-ui';
    ctx.shadowColor = '#7df9ff'; ctx.shadowBlur = 30;
    ctx.fillText('AURORA RUNWAY', W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = '600 27px system-ui'; ctx.fillStyle = '#ffe3b3';
    ctx.fillText('Thread 12 golden rings down the dusk valley, then land on the lit runway.', W / 2, 310);
    ctx.font = '600 23px system-ui'; ctx.fillStyle = '#cfe6ff';
    ctx.fillText('← → ↑ ↓ or mouse to steer · W / S throttle · Space boost', W / 2, 560);
    ctx.fillStyle = '#ffd76a'; ctx.font = '800 30px system-ui';
    ctx.fillText('Press ENTER or click to take off', W / 2, 620);
  }
  if (f.state === 'landed' || f.state === 'crashed') {
    ctx.fillStyle = 'rgba(6,10,28,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = f.state === 'landed' ? '#8dffb0' : '#ff8a7a';
    ctx.font = '900 84px system-ui';
    ctx.fillText(f.state === 'landed' ? 'TOUCHDOWN!' : 'ROUGH LANDING', W / 2, 280);
    ctx.fillStyle = '#ffffff'; ctx.font = '700 34px system-ui';
    ctx.fillText(`Score ${f.score} · Rings ${f.ringsHit}/${world.rings.length} · Time ${f.time.toFixed(1)}s`, W / 2, 350);
    ctx.font = '600 24px system-ui'; ctx.fillStyle = '#cfe6ff';
    ctx.fillText(f.state === 'landed'
      ? 'Smooth. The aurora approves. Press ENTER to fly again.'
      : 'The valley wins this round. Press ENTER to try again.', W / 2, 420);
  }
}
