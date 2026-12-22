// Sunspill Kart Club — shared constants and cast.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const TOTAL_LAPS = 3;
export const TRACK_HALF = 78;          // half the asphalt width, world px
export const KART_R = 17;

export const DIFFICULTIES = [
  { id: 'picnic', name: 'Picnic', blurb: 'Gentle rivals, sunny laps', aiSpeed: 0.90, aiSkill: 0.82, rubber: 0.55 },
  { id: 'club',   name: 'Club',   blurb: 'A fair fight for the trophy', aiSpeed: 0.985, aiSkill: 0.95, rubber: 0.8 },
  { id: 'sunset', name: 'Sunset', blurb: 'Sharp elbows, faster pack', aiSpeed: 1.05, aiSkill: 1.06, rubber: 1.0 },
];

// Player first, then seven rivals. Colours are body / accent / helmet.
export const DRIVERS = [
  { name: 'You',    body: '#e63b2e', accent: '#ffd23f', helmet: '#ffffff', skill: 1.0,  aggression: 0.5 },
  { name: 'Pippa',  body: '#2e7de6', accent: '#bfe3ff', helmet: '#ffd23f', skill: 0.97, aggression: 0.55 },
  { name: 'Mango',  body: '#f59b1d', accent: '#7a2d12', helmet: '#2e7de6', skill: 0.94, aggression: 0.8 },
  { name: 'Juniper',body: '#2fae5f', accent: '#eaffb0', helmet: '#e63b2e', skill: 0.99, aggression: 0.4 },
  { name: 'Violet', body: '#8b46c7', accent: '#ffd6f2', helmet: '#ffffff', skill: 0.95, aggression: 0.65 },
  { name: 'Biscuit',body: '#c98a4b', accent: '#fff3d6', helmet: '#2fae5f', skill: 0.90, aggression: 0.35 },
  { name: 'Noodle', body: '#19b8b0', accent: '#083b4c', helmet: '#f59b1d', skill: 0.93, aggression: 0.7 },
  { name: 'Pepper', body: '#333a45', accent: '#ff5d8f', helmet: '#ffd23f', skill: 1.01, aggression: 0.9 },
];

export const ITEMS = {
  berry:  { id: 'berry',  name: 'Turbo Berry',  icon: '🍓', color: '#ff4d6d', hint: 'A juicy burst of speed' },
  bubble: { id: 'bubble', name: 'Bubble Shield',icon: '🫧', color: '#59c2ff', hint: 'Blocks one spin-out' },
  honey:  { id: 'honey',  name: 'Honey Slick',  icon: '🍯', color: '#f5a623', hint: 'Drop a sticky trap behind you' },
  comet:  { id: 'comet',  name: 'Comet Spark',  icon: '☄️', color: '#ffd23f', hint: 'Chases the kart ahead of you' },
};
export const ITEM_IDS = Object.keys(ITEMS);

export function ordinal(n) {
  return ['1st','2nd','3rd','4th','5th','6th','7th','8th'][n - 1] || (n + 'th');
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
