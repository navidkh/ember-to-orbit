import { Delaunay } from 'd3-delaunay';
import { rng, noise2, dist, key, DIRS, toWorld } from './hex.js';
import { RIVALS, PROVINCE_NAMES } from './data.js';
export const RADIUS = 14;

export function makeMap(seed, kind = 'island') {
  const n = noise2(seed), m = noise2(seed + 77), k = noise2(seed + 191), R = rng(seed);
  const t = {};
  for (let q = -RADIUS; q <= RADIUS; q++) for (let r = -RADIUS; r <= RADIUS; r++) {
    const d = dist(q, r); if (d > RADIUS) continue;
    const { x, z } = toWorld(q, r), u = x / 19, v = z / 19;
    const cut = { isles: 0.085, plains: -0.03 }[kind] || 0, rock = { highlands: 0.07, plains: -0.07 }[kind] || 0; const h = -cut + (kind === 'isles' ? n(u * 1.8 + 50, v * 1.8 + 50) : n(u + 50, v + 50)) * 1.25 - Math.pow(d / RADIUS, 2.6) * 0.75 + (d < 4 ? 0.2 : 0);
    let ty;
    if (h < 0.2) ty = 'deep'; else if (h < 0.33) ty = 'water';
    else {
      const w = m(u * 1.7 + 9, v * 1.7 + 9), e = k(u * 1.5 + 3, v * 1.5 + 3);
      if (e > 0.655 - rock) ty = 'mountain'; else if (e > 0.585 - rock) ty = 'hills';
      else if (h < 0.4 && R() < 0.75) ty = 'sand';
      else if (w > (kind === 'plains' ? 0.6 : 0.53)) ty = 'forest'; else if (w < (kind === 'plains' ? 0.5 : 0.4)) ty = 'fertile'; else ty = 'grass';
    }
    t[key(q, r)] = ty;
  }
  if (kind === 'rivers') for (let i = 0; i < 2; i++) { // two rivers wander from the hills to the sea, passing close to the city
    let a = R() * 6.283 + i * 2.6, q = Math.round(Math.cos(a) * 7), r = Math.round(Math.sin(a) * 6), dir = Math.floor(R() * 6); const turn = R() < 0.5 ? 1 : 5;
    for (let j = 0; j < 40; j++) { const k = key(q, r); if (!t[k] || t[k] === 'deep') break; if (dist(q, r) > 2) t[k] = 'water'; if (R() < 0.34) dir = (dir + (R() < 0.6 ? turn : 6 - turn)) % 6; const [x, y] = DIRS[dir]; if (dist(q + x, r + y) < 3) dir = (dir + turn) % 6; q += DIRS[dir][0]; r += DIRS[dir][1]; }
  }
  // The start is always playable: every basic terrain close to the campfire.
  const ring = (a) => Object.keys(t).filter((x) => dist(...x.split(',').map(Number)) === a);
  for (const x of [...ring(0), ...ring(1)]) t[x] = 'grass';
  for (const x of ring(2)) if (t[x] === 'mountain' || t[x] === 'deep' || t[x] === 'water') t[x] = 'grass';
  const base = Math.floor(R() * 6), at = (dir, a, b = 0) => { const [x, y] = DIRS[(base + dir) % 6], [p, o] = DIRS[(base + dir + 2) % 6]; return key(x * a + p * b, y * a + o * b); };
  for (const [a, b] of [[2, 0], [2, 1], [3, 0], [3, 1], [3, 2]]) t[at(0, a, b)] = 'forest';
  for (const [a, b] of [[2, 0], [3, 0], [3, 1]]) t[at(2, a, b)] = 'hills';
  for (const [a, b] of [[4, 0], [4, 1], [3, 2], [4, 2]]) t[at(2, a, b)] = 'mountain';
  for (const [a, b] of [[2, 0], [2, 1], [3, 1]]) t[at(3, a, b)] = 'fertile';
  for (const [a, b] of [[3, 0], [3, 1], [4, 0], [4, 1], [4, 2], [3, 2]]) t[at(4, a, b)] = 'water';
  // 'deep' next to land becomes shallow so piers always have somewhere to go; far shallows become deep
  for (const x in t) if (t[x] === 'deep' || t[x] === 'water') {
    const [q, r] = x.split(',').map(Number);
    const land = DIRS.some(([a, b]) => { const y = t[key(q + a, r + b)]; return y && y !== 'water' && y !== 'deep'; });
    t[x] = land ? 'water' : (t[x] === 'water' && R() < 0.5 ? 'water' : 'deep');
  }
  return t;
}

export function makeWorld(seed) {
  const R = rng(seed + 5), pts = [], N = 25;
  for (let i = 0; i < N; i++) { const c = i % 5, r = Math.floor(i / 5); pts.push([(c + 0.5 + (R() - 0.5) * 0.62 + (r % 2 ? 0.14 : -0.14)) * 200, (r + 0.5 + (R() - 0.5) * 0.62) * 130]); }
  const del = Delaunay.from(pts), home = 12, d = Array(N).fill(99), qu = [home]; d[home] = 0;
  const nb = pts.map((_, i) => [...del.neighbors(i)].filter((j) => Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 290));
  while (qu.length) { const a = qu.shift(); for (const b of nb[a]) if (d[b] > d[a] + 1) { d[b] = d[a] + 1; qu.push(b); } }
  const caps = [0, 4, 20, 24, R() < 0.5 ? 2 : 22], owner = Array(N).fill('neutral'), order = RIVALS.map((r) => r.id).sort(() => R() - 0.5);
  caps.forEach((c, i) => { owner[c] = order[i]; for (const j of nb[c]) if (j !== home && !caps.includes(j) && owner[j] === 'neutral' && R() < 0.75) owner[j] = order[i]; });
  const kinds = ['food', 'wood', 'stone', 'metal', 'gold', 'science'], names = PROVINCE_NAMES.slice().sort(() => R() - 0.5);
  const provinces = pts.map(([x, y], i) => {
    if (i === home) return { id: i, x, y, nb: nb[i], owner: 'you', home: true, name: 'Your city' };
    const cap = caps.includes(i), tier = Math.min(8, Math.max(0, Math.round((d[i] - 1) * 2.1 + R() * 2 + (cap ? 2 : 0))));
    const w = [R() + 0.15, R() + 0.15, R() + 0.15], big = Math.floor(R() * 3); w[big] += 1.3; const s = w[0] + w[1] + w[2], c = 5 + tier * 2 + (cap ? 7 : 0);
    return { id: i, x, y, nb: nb[i], owner: owner[i], cap, tier, name: names[i], bonus: kinds[Math.floor(R() * 6)], army: { foot: Math.round(c * w[0] / s), bow: Math.round(c * w[1] / s), horse: Math.round(c * w[2] / s) } };
  });
  return { provinces, rivals: Object.fromEntries(RIVALS.map((r) => [r.id, { rel: r.mood, pact: false, ally: false }])) };
}
