// Deterministic seeded RNG (mulberry32) so ?seed=N always deals the same race.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedFromUrl() {
  const p = new URLSearchParams(location.search);
  const n = parseInt(p.get('seed') || '7', 10);
  return Number.isFinite(n) ? n : 7;
}
export function shotFromUrl() {
  const p = new URLSearchParams(location.search);
  const s = p.get('shot');
  return ['grid', 'race', 'item', 'finish'].includes(s) ? s : null;
}
