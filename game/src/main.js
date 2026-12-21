// Aurora Runway: steer through the rings, mind the valley floor,
// and put her down gently on the runway. Keyboard + mouse, WebAudio hum.

import { buildCourse, newFlight, COURSE_LENGTH } from './world.js';
import { draw } from './render.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let world = buildCourse(Number(params.get('seed') ?? 7));
let f = newFlight();
const keys = new Set();
let mouse = null;
let audio = null;

function startAudio() {
  if (audio) return;
  try {
    const AC = new (window.AudioContext || window.webkitAudioContext)();
    const osc = AC.createOscillator();
    const gain = AC.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 72;
    gain.gain.value = 0.0;
    const filter = AC.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    osc.connect(filter).connect(gain).connect(AC.destination);
    osc.start();
    audio = { AC, osc, gain };
  } catch { audio = null; }
}

function chime(freq, dur = 0.35, vol = 0.16) {
  if (!audio) return;
  const { AC } = audio;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, AC.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + dur);
  o.connect(g).connect(AC.destination);
  o.start(); o.stop(AC.currentTime + dur);
}

function reset() {
  world = buildCourse(7);
  f = newFlight();
  f.state = 'fly';
  startAudio();
}

addEventListener('keydown', e => {
  keys.add(e.key.toLowerCase());
  if ((e.key === 'Enter' || e.key === ' ') && f.state !== 'fly') reset();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  mouse = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
});
canvas.addEventListener('click', () => { if (f.state !== 'fly') reset(); });

function say(text) { f.message = text; f.messageT = 1.6; }

function step(dt) {
  if (f.state !== 'fly') return;
  f.time += dt;
  f.messageT = Math.max(0, f.messageT - dt);
  f.shake = Math.max(0, f.shake - dt * 26);

  let steerX = 0, steerY = 0;
  if (keys.has('arrowleft') || keys.has('a')) steerX -= 1;
  if (keys.has('arrowright') || keys.has('d')) steerX += 1;
  if (keys.has('arrowup')) steerY += 1;
  if (keys.has('arrowdown')) steerY -= 1;
  if (mouse && steerX === 0 && steerY === 0) {
    steerX = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.4));
    steerY = Math.max(-1, Math.min(1, (0.52 - mouse.y) * 2.2));
  }
  if (keys.has('w')) f.speed = Math.min(150, f.speed + 26 * dt);
  if (keys.has('s')) f.speed = Math.max(55, f.speed - 30 * dt);
  const boost = keys.has(' ') ? 34 : 0;

  f.bank += (steerX * 0.9 - f.bank) * Math.min(1, dt * 5);
  f.pitch += (steerY * 0.55 - f.pitch) * Math.min(1, dt * 5);
  f.vx += (steerX * 62 - f.vx) * Math.min(1, dt * 2.6);
  f.vy += (steerY * 44 - f.vy) * Math.min(1, dt * 2.6);
  f.x = Math.max(-380, Math.min(380, f.x + f.vx * dt));
  f.y += f.vy * dt;
  f.z += (f.speed + boost) * dt;

  // rings
  for (const ring of world.rings) {
    if (ring.hit || ring.missed) continue;
    if (f.z >= ring.z) {
      const d = Math.hypot(f.x - ring.x, f.y - ring.y);
      if (d <= ring.r) {
        ring.hit = true;
        f.ringsHit++;
        const centre = Math.round(150 * (1 - d / ring.r));
        f.score += 100 + centre;
        say(d < ring.r * 0.35 ? `DEAD CENTRE +${100 + centre}` : `RING ${f.ringsHit} +${100 + centre}`);
        chime(660 + f.ringsHit * 55);
      } else {
        ring.missed = true;
        say('MISSED');
        chime(196, 0.3, 0.1);
      }
    }
  }

  // ground / runway
  const onRunway = f.z >= COURSE_LENGTH - 60 && Math.abs(f.x) < 52;
  if (f.y <= 4) {
    if (onRunway && f.vy > -16 && f.speed < 128) {
      f.state = 'landed';
      f.y = 4;
      const soft = Math.round(400 + Math.max(0, 300 + f.vy * 14));
      f.score += soft;
      say(`TOUCHDOWN +${soft}`);
      chime(523); setTimeout(() => chime(659), 140); setTimeout(() => chime(784), 280);
    } else if (f.z > COURSE_LENGTH + 850 || !onRunway) {
      f.state = 'crashed';
      f.shake = 16;
      chime(98, 0.7, 0.22);
    } else {
      f.y = 4; f.vy = Math.abs(f.vy) * 0.3; f.shake = 7;
    }
  }
  if (f.z > COURSE_LENGTH + 880 && f.state === 'fly') {
    f.state = f.y <= 30 ? 'landed' : 'crashed';
  }
  if (audio) {
    audio.osc.frequency.value = 55 + f.speed * 0.55 + boost;
    audio.gain.gain.value = f.state === 'fly' ? 0.028 : 0.0;
  }
}

// screenshot poses: deterministic frames for the entry dossier
if (shot) {
  f.state = 'fly';
  if (shot === 'start') { f.state = 'title'; f.z = 500; f.y = 190; }
  if (shot === 'play') {
    f.z = 2350; f.x = -38; f.y = 205; f.bank = -0.42; f.pitch = 0.18;
    f.score = 640; f.ringsHit = 3; f.time = 31.4; f.speed = 118;
    world.rings.forEach((r, i) => { if (i < 3) r.hit = true; });
    say('DEAD CENTRE +238'); f.messageT = 1.4;
  }
  if (shot === 'approach') {
    f.z = COURSE_LENGTH - 620; f.x = 14; f.y = 52; f.bank = 0.16; f.pitch = -0.22;
    f.score = 1980; f.ringsHit = 10; f.time = 82.7; f.speed = 84;
    world.rings.forEach((r, i) => { if (i < 10) r.hit = true; if (i === 10) r.missed = true; });
  }
  if (shot === 'end') {
    f.state = 'landed'; f.z = COURSE_LENGTH + 420; f.x = 4; f.y = 4;
    f.score = 2740; f.ringsHit = 11; f.time = 96.2; f.speed = 62;
    world.rings.forEach((r, i) => { r.hit = i !== 10; r.missed = i === 10; });
  }
  draw(ctx, f, world, 3.2);
} else {
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw(ctx, f, world, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
