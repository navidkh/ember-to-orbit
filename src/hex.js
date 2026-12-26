export const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
export const SIZE = 3; // hex radius in world units
export const key = (q, r) => q + ',' + r;
export const toWorld = (q, r) => ({ x: SIZE * Math.sqrt(3) * (q + r / 2), z: SIZE * 1.5 * r });
export function fromWorld(x, z) {
  const r = (2 / 3) * z / SIZE, q = (Math.sqrt(3) / 3 * x - z / 3) / SIZE, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
  return [rq, rr];
}
export const dist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
// corner i sits between edge i-1 and edge i (pointy-top)
export const corner = (i, s = SIZE) => { const a = Math.PI / 180 * (60 * i - 30); return [s * Math.cos(a), s * Math.sin(a)]; };
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const s = (t) => t * t * (3 - 2 * t);
  const v = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = s(x - a), w = s(y - b); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - w) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * w; };
  return (x, y, o = 3) => { let t = 0, m = 0, k = 1; for (let i = 0; i < o; i++) { t += v(x * (1 << i) + i * 17, y * (1 << i) - i * 9) * k; m += k; k *= 0.5; } return t / m; };
}
