// Tidewreck: Saltmarsh Castaway — small helpers shared by every module.
// Nothing here knows about the canvas or the game state; pure functions only.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

// Deterministic RNG so a ?seed= link always deals the same island.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function fmtClock(clock) {
  // clock 0..1 across one day; 0 is dawn. Show a 24h-style hour for the HUD.
  const hour = Math.floor(6 + clock * 24) % 24;
  const mins = Math.floor((clock * 24 * 60) % 60);
  return String(hour).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
}

export function dayPhase(clock) {
  if (clock < 0.08) return 'dawn';
  if (clock < 0.5) return 'day';
  if (clock < 0.62) return 'dusk';
  if (clock < 0.95) return 'night';
  return 'dawn';
}

// 0 = full daylight, 1 = deepest night. Drives the lighting overlay.
export function darkness(clock) {
  const p = dayPhase(clock);
  if (p === 'day') return 0;
  if (p === 'dawn') return 0.25 * (1 - clock / 0.08);
  if (p === 'dusk') return ((clock - 0.5) / 0.12) * 0.85;
  return 0.85;
}
