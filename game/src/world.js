// Aurora Runway world: the course of glowing rings over a dusk valley,
// ending at a lit runway. Pure data + tiny helpers, no drawing here.

export const COURSE_LENGTH = 9000;      // metres from start to runway threshold
export const RING_COUNT = 12;

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildCourse(seed = 7) {
  const rnd = seeded(seed);
  const rings = [];
  for (let i = 0; i < RING_COUNT; i++) {
    rings.push({
      z: 700 + i * 650,                              // distance along course
      x: Math.round((rnd() * 2 - 1) * 130),          // lateral offset, metres
      y: 90 + Math.round(rnd() * 160),               // altitude, metres
      r: 34 - Math.min(10, i),                       // ring radius shrinks late
      hit: false,
      missed: false,
    });
  }
  const peaks = [];
  for (let i = 0; i < 90; i++) {
    peaks.push({
      z: rnd() * COURSE_LENGTH,
      side: rnd() < 0.5 ? -1 : 1,
      off: 260 + rnd() * 700,
      h: 120 + rnd() * 320,
      w: 180 + rnd() * 320,
    });
  }
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      z: rnd() * COURSE_LENGTH,
      x: (rnd() * 2 - 1) * 620,
      y: 240 + rnd() * 260,
      s: 40 + rnd() * 90,
    });
  }
  const stars = [];
  for (let i = 0; i < 170; i++) {
    stars.push({ x: rnd(), y: rnd() * 0.55, tw: rnd() * 6.28 });
  }
  return { rings, peaks, clouds, stars, runwayZ: COURSE_LENGTH };
}

export function newFlight() {
  return {
    z: 0, x: 0, y: 170,
    vx: 0, vy: 0,
    speed: 92,            // m/s, throttle adjusts 55..150
    bank: 0, pitch: 0,
    score: 0, ringsHit: 0,
    time: 0, state: 'title',   // title | fly | landed | crashed
    message: '', messageT: 0,
    shake: 0,
  };
}
