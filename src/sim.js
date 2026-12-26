// The whole game as pure logic. No rendering, no DOM: the same file runs in the browser and in the test bot.
import { PACE, AGES, RES_KEYS, RES, BUILDINGS, TECHS, TECH, ADVANCE, POLICIES, CULTURES, DIFFICULTY, UNITS, MISSIONS, EVENTS, QUESTS, RIVALS, PROD_GROWTH, COST_GROWTH, POP_GROWTH } from './data.js';
import { YEAR, SEASONS, QUARTERS, QUARTER_BONUS, SITES, PEOPLE, ARTIFACTS, SETS, ENCOUNTERS, GIVERS } from './extras.js';
import { GOODS, GOOD, LAWS, ORDERS } from './more.js';
import { DIRS, key, dist, toWorld, fromWorld, rng } from './hex.js';
import { makeMap, makeWorld } from './mapgen.js';

export const STR = (t) => Math.pow(1.6, t);
const C = (t) => Math.pow(COST_GROWTH, t), P = (t) => Math.pow(PROD_GROWTH, t);
const LAND = new Set(['grass', 'fertile', 'forest', 'sand', 'hills', 'mountain']);
export const isLand = (t) => LAND.has(t);

export class Game {
  static create({ culture = 'persia', difficulty = 'normal', seed = (Math.random() * 1e9) | 0, legacy = 0, name = 'New Dawn', pace = 'standard', map = 'island' } = {}) {
    const terr = makeMap(seed, map), s = {
      map,
      v: 1, name, pace, culture, difficulty, seed, legacy, age: 0, time: 0, clock: 0.32, terr, tiles: {}, owned: {}, claims: 0, freeClaims: 3,
      res: { food: 90, wood: 110, stone: 50, metal: 0, gold: 0, science: 15, parts: 0 }, pop: 8, mood: 0,
      techs: {}, policies: [], missions: {}, army: { foot: 0, bow: 0, horse: 0 }, armyTier: 0, world: makeWorld(seed),
      quest: 0, nextEvent: 150, event: null, lastEvents: [], nextRaid: 420, raid: null, won: false, log: [], stats: { built: 0, raids: 0, conquered: 0, traded: 0 },
    };
    for (const k in terr) { const [q, r] = k.split(',').map(Number); if (dist(q, r) <= 2) s.owned[k] = 1; }
    s.tiles['0,0'] = { type: 'center', tier: 0 };
    return new Game(s);
  }
  constructor(state) { this.s = state; this.dirty = true; this.listeners = []; this.acc = 0; this.rand = Math.random; this.upgradeSave(); if (state.raid && state.raid.phase === 'fight') state.raid = null; }
  on(f) { this.listeners.push(f); }
  note(t) { const c = this.s.chron; if (!c) return; c.push([Math.round(this.s.time), this.s.age, t]); if (c.length > 160) c.splice(20, 1); }
  emit(type, data = {}) { const T = { age: () => `The ${AGES[data.age].name} begins`, wonder: () => `${this.nameOf(data.type, 0)} is finished`, person: () => `${PEOPLE.find((p) => p.id === data.id).name} moves in`, artifact: () => `${data.a.name} is found`, natural: () => `We reach ${SITES[data.id].name.replace(/^The/, 'the')}`, quarter: () => `${QUARTERS.find((q) => q.id === data.q).name} gets its name`, battle: () => (data.r.win ? `${data.p.name} joins us` : `Defeat at ${data.p.name}`), raidOver: () => (data.paid ? 'We pay the raiders to leave' : data.won ? 'Raiders are beaten at the shore' : 'Raiders plunder the city'), launch: () => `Launch: ${data.m.name}`, walls: () => 'New walls protect the city' }[type]; if (T) this.note(T()); for (const f of this.listeners) f(type, data); }
  save() { const s = { ...this.s }; if (s.raid && s.raid.phase === 'fight') s.raid = null; return JSON.stringify(s); }

  get k() { return DIFFICULTY[this.s.difficulty].cost * PACE[this.s.pace || 'standard'].k; }
  // Older saves get the new things added without touching anything already built.
  upgradeSave() {
    const s = this.s; if (!s.sites) { s.sites = {}; const R = rng(s.seed + 41), at = (k) => k.split(',').map(Number), free = (min, max, ok) => { const l = Object.keys(s.terr).filter((k) => { const d = dist(...at(k)); return d >= min && d <= max && !s.owned[k] && !s.tiles[k] && ok.includes(s.terr[k]) && !Object.keys(s.sites).some((x) => { const [a, b] = at(x), [c, e] = at(k); return dist(a - c, b - e) < 3; }); }).sort(); return l[Math.floor(R() * l.length)]; };
      for (const [id, a, b, ok] of [['greattree', 3, 7, ['grass', 'forest', 'fertile']], ['crystals', 4, 9, ['hills', 'grass']], ['springs', 5, 11, ['grass', 'fertile', 'sand']], ['volcano', 5, 12, ['mountain', 'hills']]]) { const k = free(a, b, ok) || free(3, 13, ['grass', 'fertile', 'forest', 'hills']); if (k) s.sites[k] = id; }
      for (let i = 0; i < 9; i++) { const k = free(i < 2 ? 3 : 4, i < 2 ? 4 : 13, ['grass', 'fertile', 'forest', 'sand', 'hills']); if (k) s.sites[k] = 'ruins'; } }
    s.renown ??= 0; s.level ??= 0; s.people ??= []; s.offer ??= null; s.arts ??= []; s.asks ??= []; s.quarters ??= {}; s.perfect ??= {}; s.weather ??= { type: 'clear', t: 60 }; s.exped ??= { year: -1, n: 0 }; s.trip ??= null; s.stats.asked ??= 0; s.laws ??= { tax: 1, work: 1, food: 1 }; s.walls ??= -1; s.deals ??= []; s.chron ??= []; s.hist ??= [];
    if (!s.goods) { s.goods = {}; const R = rng(s.seed + 77), at = (k) => k.split(',').map(Number), order = GOODS.map((x) => [R(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      order.slice(0, 5).forEach((x, i) => { for (let j = 0; j < 2; j++) { const near = i < 2 && !j, l = Object.keys(s.terr).filter((k) => { const d = dist(...at(k)); return d >= 3 && d <= (near ? 4 : 11) && x.on.includes(s.terr[k]) && !s.tiles[k] && !s.sites[k] && !s.goods[k] && !Object.keys(s.goods).some((y) => { const [a, b] = at(y), [c, e] = at(k); return dist(a - c, b - e) < 2; }); }).sort(); if (l.length) s.goods[l[Math.floor(R() * l.length)]] = x.id; } });
      const rest = [...order.slice(5), ...order]; RIVALS.forEach((r, i) => { (s.world.rivals[r.id] ||= { rel: r.mood }).goods = [rest[i % rest.length].id, rest[(i + 3) % rest.length].id]; }); const cand = s.world.provinces.filter((p) => !p.home); order.slice(5).concat(order.slice(0, 3)).forEach((x, i) => { const p = cand[Math.floor(R() * cand.length)]; if (p && !p.good) p.good = x.id; void i; }); }
    while (s.asks.length < 3) s.asks.push(this.makeAsk());
  }
  // ---------- helpers
  count(type) { let n = 0; for (const k in this.s.tiles) if (this.s.tiles[k].type === type) n++; return n; }
  tiles() { return Object.values(this.s.tiles); }
  neighbours(k) { const [q, r] = k.split(',').map(Number); return DIRS.map(([a, b]) => key(q + a, r + b)); }
  nameOf(type, tier) { const b = BUILDINGS[type]; return b.names[Math.min(b.names.length - 1, Math.max(0, tier - b.min))]; }
  maxTier(type) { return BUILDINGS[type].wonder ? BUILDINGS[type].min : Math.max(BUILDINGS[type].min, this.s.age); }
  unlocked(type) { const b = BUILDINGS[type]; return b.min <= this.s.age && (!b.tech || !!this.s.techs[b.tech]); }

  mods() {
    if (this._m && !this.dirty) return this._m;
    const s = this.s, m = { r: {}, b: {}, all: 0, hap: 0, army: 0, def: 0, pop: 0, trade: 0, claim: 0, cost: 0, jobs: 0, power: 0, mission: 0, wonder: 0, exped: 0, eat: 0 };
    const add = (fx) => { if (!fx) return; for (const k in fx) { if (k === 'r' || k === 'b') for (const j in fx[k]) m[k][j] = (m[k][j] || 0) + fx[k][j]; else if (k !== 'unlock') m[k] += fx[k]; } };
    add(CULTURES.find((c) => c.id === s.culture).fx);
    for (const t in s.techs) add(TECH[t].fx);
    s.policies.forEach((id) => POLICIES.forEach((row) => row && row.forEach((p) => p.id === id && add(p.fx))));
    for (const b of this.tiles()) if (BUILDINGS[b.type].wonder && !b.dmg) add(BUILDINGS[b.type].fx);
    for (const x of MISSIONS) if (s.missions[x.id]) add(x.fx);
    for (const p of s.world.provinces) if (p.owner === 'you' && !p.home) add({ r: { [p.bonus]: p.cap ? 0.15 : 0.06 } });
    for (const id in s.world.rivals) { const r = s.world.rivals[id]; if (r.pact) add({ r: { gold: 0.1 } }); if (r.ally) add({ r: { science: 0.08 }, def: 0.1 }); }
    add({ all: 0.1 * (s.legacy || 0) }); add(SEASONS[this.season()].fx); if (s.weather.type === 'rain') add({ b: { farm: 0.1 } }); add({ r: { gold: 0.02 * s.level } });
    for (const id of s.people) add(PEOPLE.find((p) => p.id === id).fx); SETS.forEach((x, i) => { if (ARTIFACTS.every((a) => a.set !== i || s.arts.includes(a.id))) add(x.fx); }); add({ all: 0.01 * s.arts.length });
    for (const l of LAWS) add(l.opts[s.laws[l.id]][1]); const goods = Object.entries(this.goods()).filter(([, n]) => n > 0); for (const [id] of goods) add(GOOD[id].fx); add({ hap: Math.min(8, goods.length) * 1.5 }); if (goods.length >= 4) add({ all: 0.05 }); if (goods.length >= 8) add({ all: 0.08 });
    return (this._m = m);
  }

  // Output multiplier of one tile, with a readable list of reasons.
  siteBonus(type, k, ghost = true) {
    const b = BUILDINGS[type], s = this.s, out = { prod: 0, pop: 0, amen: 0, list: [] };
    const on = b.on && b.on[s.terr[k]]; if (on) { out.prod += on; out.list.push([s.terr[k], on]); }
    if (b.adj) {
      const seen = {};
      for (const n of this.neighbours(k)) {
        const t = s.tiles[n], terr = s.terr[n];
        if (t && !t.dmg && b.adj[t.type]) seen[t.type] = (seen[t.type] || 0) + 1;
        const nat = terr === 'deep' ? 'water' : terr;
        if (nat && b.adj['~' + nat] && (!t || nat === 'mountain' || nat === 'hills' || nat === 'water') && !(nat === 'forest' && t)) seen['~' + nat] = (seen['~' + nat] || 0) + 1;
      }
      for (const x in seen) { const [w, v] = b.adj[x]; out[w] += v * seen[x]; out.list.push([x, v * seen[x], seen[x]]); }
    }
    if (!b.wonder) {
      const near = this.neighbours(k), cnt = {}; for (const n of near) { const t = s.tiles[n]; if (t && !t.dmg) cnt[t.type] = (cnt[t.type] || 0) + 1; }
      const lift = (id, v) => { for (const w of ['prod', 'pop', 'amen']) out[w] += v; out.list.push([id, v]); };
      for (const n of near) if (s.sites[n] && SITES[s.sites[n]].natural && s.owned[n]) lift('site:' + s.sites[n], 0.2);
      const q = QUARTERS.find((x) => x.of === type && Object.entries(x.need).every(([t, c]) => (cnt[t] || 0) >= c)); if (q) { lift('quarter:' + q.id, QUARTER_BONUS); out.quarter = q.id; }
    }
    return out;
  }

  rates() {
    if (this._r && !this.dirty) return this._r;
    const s = this.s, m = this.mods(), blank = () => Object.fromEntries(RES_KEYS.map((k) => [k, 0]));
    let cap = 0, jobs = 0, amen = 0, supply = 0, demand = 0, army = 4; const gross = blank(), use = blank(), list = [];
    for (const k in s.tiles) {
      const t = s.tiles[k], b = BUILDINGS[t.type]; if (t.dmg) continue;
      const site = this.siteBonus(t.type, k), tt = t.tier;
      if (b.pop) cap += b.pop * Math.pow(POP_GROWTH, tt) * (1 + site.pop) * (1 + m.pop);
      if (b.work) jobs += b.work * Math.pow(POP_GROWTH, tt) * Math.max(0.4, 1 + m.jobs);
      if (b.amen) amen += b.amen > 0 ? b.amen * Math.pow(1.36, tt) * (1 + site.amen) * (1 + (m.b[t.type] || 0)) : b.amen * Math.pow(1.36, tt) * (t.type === 'coal' && tt > 5 ? 0.5 : 1);
      if (b.power && tt >= (b.powerFrom || 0)) { const p = b.power * Math.pow(1.35, tt - Math.max(5, b.power > 0 ? b.min : 5)); if (p > 0) supply += p * (1 + site.prod) * (1 + m.power); else demand -= p; }
      if (b.army) army += b.army + Math.floor(tt * 0.5);
      list.push([k, t, b, site]);
    }
    const pop = s.pop, work = jobs ? Math.min(1, pop / jobs) : 1, need = pop * 0.62;
    const hap = Math.max(5, Math.min(100, 50 + (amen - need) / (need + 6) * 42 + m.hap + s.mood - (s.starving ? 18 : 0)));
    const hm = 0.6 + hap / 100 * 0.7, pm = demand > 0 ? Math.max(0.3, Math.min(1, supply / demand)) : 1;
    const per = {};
    for (const [k, t, b, site] of list) {
      if (!b.prod && !b.use) continue;
      const powered = b.power < 0 && t.tier >= b.powerFrom ? pm : 1, mult = Math.max(0.1, 1 + site.prod) * hm * (0.25 + 0.75 * work) * powered, g = P(t.tier);
      for (const r in b.prod || {}) { const v = b.prod[r] * g * mult * (1 + (m.b[t.type] || 0)) * (1 + (m.r[r] || 0) + m.all); gross[r] += v; (per[k] ||= {})[r] = v; }
      for (const r in b.use || {}) { const v = b.use[r] * g * powered; use[r] += v; ((per[k] ||= {}).use ||= {})[r] = v; }
    }
    if (s.age >= 1) gross.gold += pop * 0.006 * Math.pow(1.27, s.age) * hm * (1 + (m.r.gold || 0) + m.all);
    use.food += pop * 0.045 * Math.pow(1.27, s.age) * (1 + m.eat);
    const units = s.army.foot + s.army.bow + s.army.horse; use.food += units * 0.04 * P(s.armyTier);
    const net = blank(); for (const r of RES_KEYS) net[r] = gross[r] - use[r];
    this._r = { net, gross, use, per, cap: Math.floor(cap), jobs, work, amen, need, hap, supply, demand, pm, armyCap: army };
    this.dirty = false; return this._r;
  }

  // An amount worth `secs` seconds of income, never insultingly small.
  worth(r, secs) { const g = this.rates().gross[r], floor = { food: 1.6, wood: 1.3, stone: 1, metal: 0.9, gold: 0.9, science: 0.7, parts: this.s.age >= 5 ? 0.012 : 0 }[r] * P(this.s.age); return Math.ceil(secs * Math.max(g, floor)); }
  give(o) { for (const r in o) this.s.res[r] = Math.max(0, this.s.res[r] + o[r]); }
  can(cost) { return Object.entries(cost).every(([r, v]) => this.s.res[r] >= v); }
  pay(cost) { if (!this.can(cost)) return false; for (const r in cost) this.s.res[r] -= cost[r]; return true; }

  // ---------- costs
  scale(base, k) { const o = {}; for (const r in base) { const v = Math.ceil(base[r] * k); if (v > 0) o[r] = v; } return o; }
  costAt(type, tier, k = 1) {
    const b = BUILDINGS[type], m = this.mods(), d = this.k, o = {};
    const f = k * d * Math.max(0.5, 1 + m.cost + (b.wonder ? m.wonder : 0)) * C(tier);
    for (const r in b.cost) o[r] = b.cost[r] * f;
    if (!b.wonder && b.cost.metal == null && tier >= 2 && !['mine', 'market', 'house', 'lumber', 'quarry'].includes(type)) o.metal = ((b.cost.stone || 0) + (b.cost.wood || 0)) * 0.22 * f; // sturdier with every age; never for the basics, or a city without metal could get stuck
    for (const r in o) o[r] = Math.ceil(o[r]); return o;
  }
  buildCost(type) { return this.costAt(type, this.maxTier(type), 1 + 0.05 * this.count(type)); }
  upgradeCost(k) { const t = this.s.tiles[k]; return this.costAt(t.type, this.maxTier(t.type), 0.62); }
  repairCost(k) { const t = this.s.tiles[k]; return this.costAt(t.type, t.tier, 0.12); }

  // ---------- building
  whyNot(type, k) {
    const s = this.s, b = BUILDINGS[type];
    if (!this.unlocked(type)) return b.min > s.age ? `Needs the ${AGES[b.min].name}` : `Discover ${TECH[b.tech].name} first`;
    if (b.unique && this.count(type)) return 'You already have one';
    if (k == null) return null;
    if (!s.owned[k]) return 'Outside your border';
    if (s.tiles[k]) return 'Something is already here';
    if (s.sites[k]) return 'A natural wonder stands here';
    if (type === 'post') { if (!s.goods[k]) return 'Needs a special resource'; return null; }
    if (s.goods[k]) return `Keep this place for a trading post: ${GOOD[s.goods[k]].name}`;
    if (!b.place.includes(s.terr[k])) return 'Needs ' + b.place.map((p) => ({ water: 'shallow water', hills: 'rocky hills', mountain: 'a mountain' }[p] || p)).join(', ');
    return null;
  }
  build(type, k) {
    if (k == null || this.whyNot(type, k)) return false;
    const cost = this.buildCost(type); if (!this.can(cost)) return false;
    const s = this.s, perfect = this.isPerfect(type, k); this.pay(cost); this.last = { k, cost, terr: s.terr[k], t: s.time, bonus: s.terr[k] === 'forest' ? this.worth('wood', 4) : 0 }; s.tiles[k] = { type, tier: this.maxTier(type) }; s.stats.built++;
    if (s.terr[k] === 'forest') { s.terr[k] = 'grass'; this.give({ wood: this.worth('wood', 4) }); this.emit('cleared', { k }); }
    this.dirty = true; this.emit('build', { k, type }); if (perfect) { s.stats.perfect = (s.stats.perfect || 0) + 1; const id = type + s.age; const first = !s.perfect[id]; s.perfect[id] = 1; this.emit('perfect', { k, first }); if (first) this.addRenown(1); } if (BUILDINGS[type].wonder) { this.emit('wonder', { k, type }); this.addRenown(4); } this.checkQuarters(); return true;
  }
  undo() { const l = this.last, s = this.s; if (!l || !s.tiles[l.k] || s.time - l.t > 40) return false; delete s.tiles[l.k]; this.give(l.cost); if (l.bonus) this.s.res.wood = Math.max(0, s.res.wood - l.bonus); s.terr[l.k] = l.terr; s.stats.built--; this.last = null; this.dirty = true; if (l.terr === 'forest') this.emit('cleared', { k: l.k }); this.emit('demolish', { k: l.k, quiet: true }); return true; }
  canUpgrade(k) { const t = this.s.tiles[k]; return t && !BUILDINGS[t.type].wonder && t.tier < this.maxTier(t.type); }
  upgrade(k) { if (!this.canUpgrade(k) || !this.pay(this.upgradeCost(k))) return false; const t = this.s.tiles[k]; t.tier = this.maxTier(t.type); t.dmg = false; this.dirty = true; this.emit('upgrade', { k, type: t.type }); return true; }
  upgradeAll(type) { let n = 0; for (const k in this.s.tiles) if ((!type || this.s.tiles[k].type === type) && this.canUpgrade(k) && this.upgrade(k)) n++; return n; }
  outdated(type) { return Object.keys(this.s.tiles).filter((k) => (!type || this.s.tiles[k].type === type) && this.canUpgrade(k)); }
  repair(k) { const t = this.s.tiles[k]; if (!t?.dmg || !this.pay(this.repairCost(k))) return false; t.dmg = false; this.dirty = true; this.emit('upgrade', { k, type: t.type }); return true; }
  repairAll() { let n = 0; for (const k in this.s.tiles) if (this.repair(k)) n++; return n; }
  demolish(k) { const t = this.s.tiles[k]; if (!t || t.type === 'center') return false; const c = this.costAt(t.type, t.tier, 0.5); this.give(c); delete this.s.tiles[k]; this.dirty = true; this.emit('demolish', { k }); return true; }
  move(a, b) {
    const s = this.s, t = s.tiles[a]; if (!t || t.type === 'center' || s.tiles[b] || s.sites[b] || s.goods[b] || t.type === 'post' || !s.owned[b] || !BUILDINGS[t.type].place.includes(s.terr[b])) return false;
    delete s.tiles[a]; s.tiles[b] = t; if (s.terr[b] === 'forest') { s.terr[b] = 'grass'; this.emit('cleared', { k: b }); }
    this.dirty = true; this.emit('demolish', { k: a, quiet: true }); this.emit('build', { k: b, type: t.type }); this.checkQuarters(); return true;
  }

  // ---------- land
  claimCost() { const s = this.s, m = this.mods(); if (s.freeClaims > 0) return {}; const v = Math.ceil(16 * Math.pow(1.045, s.claims) * Math.pow(1.7, s.age) * Math.max(0.4, 1 + m.claim)); const cap = (r) => Math.min(v, this.worth(r, 60)); return s.age ? { gold: cap('gold') } : { food: cap('food'), wood: cap('wood') }; } // never more than a minute of income
  canClaim(k) { const s = this.s; return s.terr[k] && !s.owned[k] && this.neighbours(k).some((n) => s.owned[n]); }
  claim(k) { if (!this.canClaim(k) || !this.pay(this.claimCost())) return false; const s = this.s; if (s.freeClaims > 0) s.freeClaims--; s.owned[k] = 1; s.claims++; this.dirty = true; this.emit('claim', { k }); this.discover(k); return true; }

  // ---------- knowledge and ages
  techState(id) { const t = TECH[id], s = this.s; if (s.techs[id]) return 'done'; if (t.age > s.age) return 'future'; if (t.needs.some((n) => !s.techs[n])) return 'locked'; return 'open'; }
  techCost(id) { return { science: Math.ceil(TECH[id].cost * this.k) }; }
  research(id) { if (this.techState(id) !== 'open' || !this.pay(this.techCost(id))) return false; this.s.techs[id] = 1; this.dirty = true; this.emit('tech', { id }); return true; }
  advanceInfo() {
    const s = this.s, a = ADVANCE[s.age]; if (!a) return null;
    const have = TECHS.filter((t) => t.age === s.age && s.techs[t.id]).length, cost = this.scale(a.cost, C(s.age) * this.k);
    return { pop: a.pop, techs: a.techs, have, cost, ok: s.pop >= a.pop && have >= a.techs && this.can(cost) };
  }
  advance() {
    const i = this.advanceInfo(); if (!i || !i.ok) return false; this.pay(i.cost); const s = this.s; s.age++; s.freeClaims += 6;
    const c = s.tiles['0,0']; c.tier = s.age; s.choosing = s.age; s.mood = Math.min(20, s.mood + 10); this.dirty = true; this.emit('age', { age: s.age }); this.addRenown(3); return true;
  }
  choosePolicy(id) { const s = this.s; if (!s.choosing || !POLICIES[s.choosing].some((p) => p.id === id)) return false; s.policies.push(id); s.choosing = 0; this.dirty = true; this.emit('policy', { id }); return true; }

  // ---------- trade
  tradeRate() { return Math.min(0.95, 0.66 + this.mods().trade); }
  hasMarket() { return this.count('market') > 0 || this.count('harbor') > 0; }
  quote(a, b, amt) { return Math.floor(amt * RES[a].value / RES[b].value * this.tradeRate()); }
  tradable(r) { return r !== 'science' && (RES[r].from || 0) <= this.s.age; }
  trade(a, b, amt) { if (!this.hasMarket() || a === b || !this.tradable(a) || !this.tradable(b) || this.s.res[a] < amt || amt <= 0) return 0; const q = this.quote(a, b, amt); this.s.res[a] -= amt; this.s.res[b] += q; this.s.stats.traded += amt; this.emit('trade', { a, b, amt, q }); return q; }
  // Swap whatever you have too much of for what this cost is missing.
  coverPlan(cost) {
    if (!this.hasMarket()) return null; const s = this.s, rate = this.tradeRate(), spare = {}, plan = [];
    for (const r of RES_KEYS) if (this.tradable(r) && r !== 'parts') spare[r] = s.res[r] - (cost[r] || 0);
    for (const r in cost) { let miss = cost[r] - s.res[r]; if (miss <= 0) continue; if (!this.tradable(r)) return null;
      for (const a of Object.keys(spare).sort((x, y) => spare[y] * RES[y].value - spare[x] * RES[x].value)) { if (a === r || spare[a] <= 1 || miss <= 0) continue; const k = RES[a].value / RES[r].value * rate, amt = Math.min(Math.floor(spare[a]), Math.ceil(miss / k) + 1); const got = Math.floor(amt * k); spare[a] -= amt; miss -= got; plan.push([a, r, amt, got]); }
      if (miss > 0) return null; }
    return plan.length ? plan : null;
  }
  cover(cost) { const p = this.coverPlan(cost); if (!p) return false; for (const [a, b, x] of p) this.trade(a, b, x); return this.can(cost); }

  // ---------- army
  units() { const a = this.s.army; return a.foot + a.bow + a.horse; }
  unitCost(u, n = 1) { return this.scale(this.s.armyTier < 1 ? { food: 14, wood: 10 } : UNITS[u].cost, n * C(this.s.armyTier) * 0.8); }
  train(u, n = 1) { n = Math.min(n, this.rates().armyCap - this.units()); if (n <= 0 || !this.pay(this.unitCost(u, n))) return 0; this.s.army[u] += n; this.dirty = true; this.emit('train', { u, n }); return n; }
  moderniseCost() { return this.scale({ food: 5, metal: 5, gold: 3 }, Math.max(4, this.units()) * C(this.s.age) * 0.5); }
  modernise() { const s = this.s; if (s.armyTier >= s.age || !this.pay(this.moderniseCost())) return false; s.armyTier = s.age; this.dirty = true; this.emit('modernise'); return true; }
  provTier(p) { return Math.max(p.tier, this.s.age - 2); }
  canAttack(p) { return p.owner !== 'you' && p.nb.some((i) => this.s.world.provinces[i].owner === 'you'); }
  fight(mine, p, R = Math.random) {
    const TYPES = ['foot', 'bow', 'horse'], a = TYPES.map((u) => mine[u] || 0), b = TYPES.map((u) => p.army[u]), pa = STR(this.s.armyTier) * (1 + this.mods().army), pb = STR(this.provTier(p)) * (this.s.difficulty === 'hard' ? 1.2 : 1);
    const mult = (i, j) => (UNITS[TYPES[i]].beats === TYPES[j] ? 1.6 : UNITS[TYPES[j]].beats === TYPES[i] ? 0.65 : 1), sum = (x) => x[0] + x[1] + x[2], log = [];
    const hit = (x, px, y, py) => { const t = sum(y); if (t <= 0) return [0, 0, 0]; const roll = 0.8 + R() * 0.4; return y.map((v, j) => { let d = 0; x.forEach((u, i) => { d += u * mult(i, j); }); return Math.min(v, d * (v / t) * 0.34 * px / py * roll); }); };
    for (let i = 0; i < 14 && sum(a) > 0.4 && sum(b) > 0.4; i++) { const da = hit(b, pb, a, pa), db = hit(a, pa, b, pb); for (let j = 0; j < 3; j++) { a[j] -= da[j]; b[j] -= db[j]; } log.push([sum(a), sum(b)]); }
    const win = sum(b) <= 0.4 && sum(a) > 0.4;
    return { win, left: { foot: Math.round(a[0]), bow: Math.round(a[1]), horse: Math.round(a[2]) }, log };
  }
  odds(mine, p) { const R = rng(7); let w = 0; for (let i = 0; i < 40; i++) if (this.fight(mine, p, R).win) w++; return w / 40; }
  mayAttack(id, mine) { const s = this.s, p = s.world.provinces[id], U = ['foot', 'bow', 'horse']; return this.canAttack(p) && !U.some((u) => (mine[u] || 0) > s.army[u]) && U.some((u) => mine[u] > 0); }
  attack(id, mine) { if (!this.mayAttack(id, mine)) return null; return this.settle(id, mine, this.fight(mine, this.s.world.provinces[id])); }
  settle(id, mine, r) {
    const s = this.s, p = s.world.provinces[id]; let lost = 0; for (const u of ['foot', 'bow', 'horse']) { const l = (mine[u] || 0) - r.left[u]; s.army[u] = Math.max(0, s.army[u] - Math.max(0, l)); lost += Math.max(0, l); }
    r.lost = lost; const riv = s.world.rivals[p.owner];
    if (riv) { riv.rel = Math.max(-100, riv.rel - (r.win ? 28 : 15)); riv.pact = riv.ally = false; }
    if (r.win) { r.from = p.owner; p.owner = 'you'; s.stats.conquered++; r.loot = {}; for (const x of [p.bonus, 'gold', 'food']) if ((RES[x].from || 0) <= s.age) r.loot[x] = this.worth(x, p.cap ? 160 : 70); this.give(r.loot); this.addRenown(p.cap ? 4 : 1); if (p.cap) this.findArtifact(); }
    this.dirty = true; this.emit('battle', { p, r }); return r;
  }
  // A battle you command: read the enemy, pick an order, up to seven rounds.
  beginFight(id, mine) { if (!this.mayAttack(id, mine)) return null; const p = this.s.world.provinces[id], U = ['foot', 'bow', 'horse']; this.f = { id, p, mine: { ...mine }, a: U.map((u) => mine[u] || 0), b: U.map((u) => p.army[u]), round: 0, log: [] }; this.f.a0 = [...this.f.a]; this.f.b0 = [...this.f.b]; this.plan(); return this.f; }
  plan() { const f = this.f, K = Object.keys(ORDERS), w = K.map((o) => 0.35 + f.b[['foot', 'bow', 'horse'].indexOf(ORDERS[o].unit)] / Math.max(1, f.b[0] + f.b[1] + f.b[2])); let x = this.rand() * (w[0] + w[1] + w[2]), i = 0; while (i < 2 && (x -= w[i]) > 0) i++; f.real = K[i]; const show = this.rand() < 0.76 ? f.real : K[(i + 1 + Math.floor(this.rand() * 2)) % 3], t = ORDERS[show].tell; f.tell = t[Math.floor(this.rand() * t.length)]; f.round++; }
  fightRound(order) {
    const f = this.f, U = ['foot', 'bow', 'horse'], sum = (x) => x[0] + x[1] + x[2], pa = STR(this.s.armyTier) * (1 + this.mods().army), pb = STR(this.provTier(f.p)) * (this.s.difficulty === 'hard' ? 1.2 : 1), foe = f.real, res = ORDERS[order].beats === foe ? 1 : ORDERS[foe].beats === order ? -1 : 0;
    const mult = (i, j) => (UNITS[U[i]].beats === U[j] ? 1.6 : UNITS[U[j]].beats === U[i] ? 0.65 : 1), hit = (x, px, y, py, o, k) => { const t = sum(y), roll = 0.85 + this.rand() * 0.3; return y.map((v, j) => { let d = 0; x.forEach((n, i) => { d += n * mult(i, j) * (U[i] === ORDERS[o].unit ? 1.45 : 1); }); return t > 0 ? Math.min(v, d * (v / t) * 0.24 * px / py * roll * k) : 0; }); };
    const da = hit(f.b, pb, f.a, pa, foe, res > 0 ? 0.6 : res < 0 ? 1.5 : 1), db = hit(f.a, pa, f.b, pb, order, res > 0 ? 1.55 : res < 0 ? 0.6 : 1); f.a = f.a.map((v, i) => v - da[i]); f.b = f.b.map((v, i) => v - db[i]);
    const o = { res, foe, order, a: [...f.a], b: [...f.b], over: sum(f.a) <= 0.5 || sum(f.b) <= 0.5 || f.round >= 7 }; f.log.push(o); if (!o.over) this.plan(); return o;
  }
  endFight(flee) { const f = this.f; if (!f) return null; this.f = null; const sum = (x) => x[0] + x[1] + x[2], win = !flee && sum(f.b) <= 0.5 && sum(f.a) > 0.5; return this.settle(f.id, f.mine, { win, flee, left: { foot: Math.round(f.a[0]), bow: Math.round(f.a[1]), horse: Math.round(f.a[2]) }, log: [] }); }

  // ---------- special goods
  goodsRaw() { const s = this.s, o = {}; for (const k in s.goods) if (s.tiles[k]?.type === 'post' && !s.tiles[k].dmg) o[s.goods[k]] = (o[s.goods[k]] || 0) + 1; for (const p of s.world.provinces) if (p.good && p.owner === 'you') o[p.good] = (o[p.good] || 0) + 1; return o; }
  goods() { const o = this.goodsRaw(); for (const d of this.s.deals) { o[d.give] = (o[d.give] || 0) - 1; o[d.get] = (o[d.get] || 0) + 1; } return o; }
  canDeal(id, give, get) { const r = this.s.world.rivals[id], g = this.goods(); return r.rel >= 0 && this.s.world.provinces.some((p) => p.owner === id) && r.goods.includes(get) && (g[give] || 0) >= 2 && !(g[get] > 0) && !this.s.deals.some((d) => d.rival === id && d.get === get); }
  deal(id, give, get) { if (!this.canDeal(id, give, get)) return false; this.s.deals.push({ rival: id, give, get }); const r = this.s.world.rivals[id]; r.rel = Math.min(100, r.rel + 6); this.dirty = true; this.emit('deal', { id, give, get }); return true; }
  endDeal(i) { this.s.deals.splice(i, 1); this.dirty = true; }
  checkDeals() { const s = this.s, raw = this.goodsRaw(), left = { ...raw }; const n = s.deals.length; s.deals = s.deals.filter((d) => { const ok = s.world.rivals[d.rival].rel >= 0 && s.world.provinces.some((p) => p.owner === d.rival) && (left[d.give] || 0) > 0; if (ok) left[d.give]--; return ok; }); if (s.deals.length < n) { this.dirty = true; this.emit('dealOff'); } }
  setLaw(id, v) { if (!LAWS.some((l) => l.id === id) || ![0, 1, 2].includes(v)) return false; this.s.laws[id] = v; this.dirty = true; return true; }

  // ---------- walls follow the city and never need to be drawn by hand
  inside() { const s = this.s, A = new Set(); for (const k in s.tiles) if (s.terr[k] !== 'water') A.add(k); for (const k in s.owned) if (!A.has(k) && isLand(s.terr[k]) && s.terr[k] !== 'mountain' && this.neighbours(k).filter((n) => A.has(n) && s.tiles[n]).length >= 4) A.add(k); return A; }
  wallCost() { const n = this.count('house') + 10; return this.scale(this.s.age < 1 ? { wood: 16, stone: 5 } : { stone: 9, wood: 5, ...(this.s.age >= 5 ? { metal: 4 } : {}) }, n * 0.5 * C(this.s.age) * this.k * Math.max(0.5, 1 + this.mods().cost)); }
  buildWalls() { const s = this.s; if (s.walls >= s.age || !this.pay(this.wallCost())) return false; s.walls = s.age; this.dirty = true; this.emit('walls'); return true; }

  giftCost() { return this.scale(this.s.age ? { gold: 26 } : { food: 26 }, C(this.s.age)); }
  gift(id) { const r = this.s.world.rivals[id]; if (r.rel >= 100 || !this.pay(this.giftCost())) return false; r.rel = Math.min(100, r.rel + 14); this.emit('diplomacy'); return true; }
  pact(id) { const r = this.s.world.rivals[id]; if (r.pact || r.rel < 25) return false; r.pact = true; this.dirty = true; this.emit('diplomacy'); return true; }
  ally(id) { const r = this.s.world.rivals[id]; if (r.ally || !r.pact || r.rel < 65) return false; r.ally = true; this.dirty = true; this.emit('diplomacy'); return true; }

  // ---------- space
  missionCost(m) { return this.scale(m.cost, C(8) * Math.max(0.4, 1 + this.mods().mission) * this.k); }
  nextMission() { return MISSIONS.find((m) => !this.s.missions[m.id]); }
  launch() { const m = this.nextMission(), s = this.s; if (!m || !this.count('spaceport') || !this.pay(this.missionCost(m))) return null; s.missions[m.id] = Math.round(s.time); this.dirty = true; this.emit('launch', { m }); if (m.win) { s.won = true; } return m; }

  // ---------- events and goals
  eventAmounts(o) { const x = {}; for (const r in o || {}) if ((RES[r].from || 0) <= this.s.age) x[r] = this.worth(r, o[r]); return x; }
  chooseEvent(i) {
    const s = this.s, e = EVENTS.find((x) => x.id === s.event); if (!e) return false; const o = (i ? e.b : e.a)[1], cost = this.eventAmounts(o.cost); if (!this.pay(cost)) return false;
    this.give(this.eventAmounts(o.gain)); if (o.hap) s.mood = Math.max(-25, Math.min(25, s.mood + o.hap)); if (o.pop) s.pop = Math.max(4, s.pop * (1 + o.pop));
    s.event = null; s.nextEvent = 170 + this.rand() * 110; this.dirty = true; this.emit('eventDone'); return true;
  }
  questInfo() { const q = QUESTS[this.s.quest]; if (!q) return null; return { ...q, reward: this.eventAmounts(q.r), done: !!q.c(this.s, this) }; }
  claimQuest() { const q = this.questInfo(); if (!q || !q.done) return false; this.give(q.reward); this.s.quest++; this.emit('quest', { q }); return true; }

  // ---------- renown and great people
  wonders() { return this.tiles().filter((t) => BUILDINGS[t.type].wonder).length; }
  need(l = this.s.level) { return 5 + l * 3; }
  addRenown(n) { const s = this.s; s.renown += n; let up = false; while (s.renown >= this.need()) { s.renown -= this.need(); s.level++; s.waiting = (s.waiting || 0) + 1; up = true; } this.emit('renown', { n, up }); this.makeOffer(); this.dirty = true; }
  makeOffer() { const s = this.s; if (s.offer || !s.waiting) return; const pool = PEOPLE.filter((p) => !s.people.includes(p.id) && (p.id !== 'idris' || s.age >= 5) && (p.id !== 'vesna' || s.age >= 6) && (p.id !== 'ansa' || s.age >= 1)).map((p) => [this.rand(), p.id]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]); if (!pool.length) { s.waiting = 0; return; } s.offer = pool; }
  invite(id) { const s = this.s; if (!s.offer?.includes(id)) return false; s.people.push(id); s.offer = null; s.waiting--; this.dirty = true; this.emit('person', { id }); this.makeOffer(); return true; }

  // ---------- quarters and perfect places
  isPerfect(type, k) { const b = BUILDINGS[type]; if (b.wonder || b.unique || type === 'post') return false; const v = (x) => { const o = this.siteBonus(type, x); return o.prod + o.pop + o.amen; }, me = v(k); if (me < 0.3) return false; for (const x in this.s.owned) if (x !== k && !this.whyNot(type, x) && v(x) > me + 0.001) return false; return true; }
  checkQuarters() { const s = this.s; for (const k in s.tiles) { if (s.tiles[k].dmg) continue; const q = this.siteBonus(s.tiles[k].type, k).quarter; if (q && !s.quarters[q]) { s.quarters[q] = 1; this.emit('quarter', { q, k }); this.addRenown(3); } } }

  // ---------- treasures
  discover(k) { const s = this.s, id = s.sites[k]; if (!id) return; if (SITES[id].natural) { s.stats.natural = (s.stats.natural || 0) + 1; this.emit('natural', { k, id }); this.addRenown(3); return; } delete s.sites[k]; this.emit('ruins', { k }); if (this.rand() < 0.72) this.findArtifact(); else { const g = this.eventAmounts(s.age ? { gold: 60, science: 60 } : { food: 60, science: 60 }); this.give(g); this.emit('loot', { g, title: 'The ruins are empty, but not worthless' }); } }
  findArtifact() { const s = this.s, l = ARTIFACTS.filter((a) => !s.arts.includes(a.id)); if (!l.length) { const g = this.eventAmounts({ science: 90 }); this.give(g); this.emit('loot', { g, title: 'Something for the scholars' }); return null; } const a = l[Math.floor(this.rand() * l.length)]; s.arts.push(a.id); this.dirty = true; this.emit('artifact', { a, set: ARTIFACTS.every((x) => x.set !== a.set || s.arts.includes(x.id)) ? a.set : null }); this.addRenown(2); return a; }

  // ---------- requests from the people
  makeAsk() {
    const s = this.s, R = this.rand, r = this.rates(), kinds = ['build', 'build', 'give', 'pop', 'claim']; if (r.hap < 88) kinds.push('hap'); if (TECHS.some((t) => this.techState(t.id) === 'open')) kinds.push('tech'); if (s.age >= 1) kinds.push('exped', 'conquer', 'quarter'); if (this.outdated().length > 3) kinds.push('modern', 'modern');
    const have = s.asks.map((a) => a.kind); const fresh = kinds.filter((x) => !have.includes(x)), kind = (fresh.length ? fresh : kinds)[Math.floor(R() * (fresh.length || kinds.length))]; const a = { kind, who: Math.floor(R() * GIVERS.length), id: Math.floor(R() * 1e9), stars: 1 };
    if (kind === 'build') { const l = Object.keys(BUILDINGS).filter((t) => this.unlocked(t) && !BUILDINGS[t].unique && BUILDINGS[t].cat !== 'power' && t !== 'hospital'); a.type = l[Math.floor(R() * l.length)]; const n = a.type === 'house' ? 3 : R() < 0.5 ? 1 : 2; a.n = n; a.goal = this.count(a.type) + n; a.stars = n > 1 ? 2 : 1; }
    else if (kind === 'give') { const l = RES_KEYS.filter((x) => x !== 'science' && x !== 'parts' && (RES[x].from || 0) <= s.age); a.res = l[Math.floor(R() * l.length)]; a.amt = this.worth(a.res, 40 + R() * 30); }
    else if (kind === 'pop') { a.goal = Math.ceil(s.pop * 1.25 / 5) * 5; a.stars = 2; } else if (kind === 'claim') { a.n = 3; a.goal = s.claims + 3; } else if (kind === 'hap') { a.goal = Math.min(95, Math.ceil((r.hap + 8) / 5) * 5); a.stars = 2; }
    else if (kind === 'tech') { a.n = 2; a.goal = Object.keys(s.techs).length + 2; a.stars = 2; } else if (kind === 'exped') { a.goal = (s.stats.exped || 0) + 1; a.stars = 2; } else if (kind === 'conquer') { a.goal = s.stats.conquered + 1; a.stars = 3; } else if (kind === 'quarter') { a.goal = Object.keys(s.quarters).length + 1; a.stars = 2; if (a.goal > QUARTERS.length) { a.kind = 'claim'; a.n = 3; a.goal = s.claims + 3; } }
    const pay = RES_KEYS.filter((x) => x !== a.res && x !== 'parts' && (RES[x].from || 0) <= s.age), p = pay[Math.floor(R() * pay.length)]; a.pay = { [p]: 45 + a.stars * 30 }; return a;
  }
  askNow(a) { const s = this.s; return { build: () => this.count(a.type), pop: () => Math.floor(s.pop), claim: () => s.claims, hap: () => Math.round(this.rates().hap), tech: () => Object.keys(s.techs).length, exped: () => s.stats.exped || 0, conquer: () => s.stats.conquered, quarter: () => Object.keys(s.quarters).length, modern: () => (this.outdated().length ? 0 : 1), give: () => s.res[a.res] }[a.kind](); }
  askDone(a) { return a.kind === 'modern' ? this.askNow(a) === 1 : a.kind === 'give' ? this.s.res[a.res] >= a.amt : this.askNow(a) >= a.goal; }
  finishAsk(i) { const s = this.s, a = s.asks[i]; if (!a || !this.askDone(a)) return false; if (a.kind === 'give') this.s.res[a.res] -= a.amt; const g = this.eventAmounts(a.pay); this.give(g); s.stats.asked++; s.asks[i] = this.makeAsk(); this.emit('asked', { a, g }); this.addRenown(a.stars); return true; }
  swapAsk(i) { this.s.asks[i] = this.makeAsk(); return true; }

  // ---------- expeditions: three choices, no waiting
  expedCost() { const s = this.s, y = Math.floor(s.time / (YEAR / 4)), n = s.exped.year === y ? s.exped.n : 0; return this.scale(s.age ? { food: 45, gold: 30 } : { food: 45, wood: 30 }, C(s.age) * Math.pow(1.8, n)); }
  startTrip() { const s = this.s; if (s.trip || !this.pay(this.expedCost())) return false; const y = Math.floor(s.time / (YEAR / 4)); s.exped = { year: y, n: s.exped.year === y ? s.exped.n + 1 : 1 }; const l = ENCOUNTERS.map((_, i) => [this.rand(), i]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]); s.trip = { l, i: 0, luck: 0, log: [] }; return true; }
  tripOdds(c) { const s = this.s, h = c[2]; let v = c[1] + this.mods().exped; if (h === 'army') v += Math.min(0.25, this.units() * 0.012); if (h === 'science') v += Math.min(0.25, Object.keys(s.techs).length * 0.008); if (h === 'gold') v += 0; return Math.max(0.05, Math.min(0.97, v)); }
  tripPrice(c) { return c[2] === 'gold' ? this.scale(this.s.age ? { gold: 14 } : { food: 14 }, C(this.s.age)) : {}; }
  tripChoose(j) {
    const s = this.s, t = s.trip; if (!t || t.done) return null; const c = ENCOUNTERS[t.l[t.i]].a[j]; if (!this.pay(this.tripPrice(c))) return null; const ok = this.rand() < this.tripOdds(c); if (ok) t.luck++; t.log.push([ok, ok ? c[3] : c[4]]); t.i++;
    if (t.i >= 3) { t.done = true; s.stats.exped = (s.stats.exped || 0) + 1; const g = this.eventAmounts(t.luck ? { [s.age ? 'gold' : 'wood']: 40 * t.luck, science: 45 * t.luck } : { science: 20 }); this.give(g); t.g = g; if (t.luck === 3 || (t.luck === 2 && this.rand() < 0.6)) t.art = this.findArtifact()?.id; else this.addRenown(1); this.emit('trip', { t }); }
    return ok;
  }
  endTrip() { if (this.s.trip?.done) this.s.trip = null; }

  // ---------- seasons and weather
  season() { return Math.floor(this.s.time / (YEAR / 4)) % 4; }
  seasonPart() { return (this.s.time / (YEAR / 4)) % 1; }
  stepWeather(dt) {
    const s = this.s, w = s.weather, q = this.season(); if (this._q !== undefined && this._q !== q) { this.dirty = true; this.emit('season', { q }); } this._q = q; w.t -= dt;
    if (w.t <= 0) { const p = this.rand(), next = w.type !== 'clear' ? 'clear' : q === 3 ? (p < 0.75 ? 'snow' : 'clear') : q === 1 ? (p < 0.25 ? 'storm' : p < 0.4 ? 'rain' : 'clear') : (p < 0.5 ? 'rain' : p < 0.6 ? 'storm' : 'clear'); w.type = next; w.t = next === 'clear' ? 45 + this.rand() * 60 : 28 + this.rand() * 25; w.bolt = next === 'storm' ? 6 + this.rand() * 12 : 0; this.dirty = true; this.emit('weather', { type: next }); }
    if (w.type === 'storm' && w.bolt > 0 && (w.bolt -= dt) <= 0) { const l = Object.keys(s.tiles).filter((k) => !s.tiles[k].dmg && !BUILDINGS[s.tiles[k].type].wonder && s.tiles[k].type !== 'center'), hit = DIFFICULTY[s.difficulty].raid && s.age >= 1 && l.length > 8 && this.rand() < 0.3 ? l[Math.floor(this.rand() * l.length)] : null; if (hit) { s.tiles[hit].dmg = true; this.dirty = true; } this.emit('bolt', { k: hit }); w.bolt = hit ? 0 : 6 + this.rand() * 9; }
  }

  // ---------- raids: small real battles on the city map
  raidSource() { const r = this.s.world.rivals, worst = RIVALS.filter((x) => r[x.id].rel < 0 && this.s.world.provinces.some((p) => p.owner === x.id)).sort((a, b) => r[a.id].rel - r[b.id].rel)[0]; return worst ? worst.id : 'pirates'; }
  ransom() { return this.eventAmounts(this.s.age ? { gold: 45 } : { food: 40 }); }
  payRansom() { const s = this.s; if (s.raid?.phase !== 'warn' || !this.pay(this.ransom())) return false; s.raid = null; this.scheduleRaid(); this.emit('raidOver', { paid: true }); return true; }
  scheduleRaid() { this.s.nextRaid = (300 + this.rand() * 160) / DIFFICULTY[this.s.difficulty].raid; }
  startWarn() {
    const s = this.s, from = this.raidSource(), shore = Object.keys(s.terr).filter((k) => (s.terr[k] === 'water' || s.terr[k] === 'deep') && !s.tiles[k] && this.neighbours(k).some((n) => isLand(s.terr[n])) && !s.owned[k]);
    const own = Object.keys(s.tiles).map((k) => { const [q, r] = k.split(',').map(Number); return toWorld(q, r); });
    let best = null, bd = 1e9; for (const k of shore) { const [q, r] = k.split(',').map(Number), w = toWorld(q, r), d = Math.min(...own.map((o) => Math.hypot(o.x - w.x, o.z - w.z))) + this.rand() * 26; if (d > 10 && d < bd) { bd = d; best = k; } }
    best ||= shore[0] || Object.keys(s.terr)[0];
    const dif = DIFFICULTY[s.difficulty].raid, n = Math.round((3 + s.age * 1.6 + Math.min(4, s.stats.raids * 0.5)) * (0.7 + 0.3 * dif) * (from === 'pirates' ? 0.75 : 1));
    s.raid = { phase: 'warn', t: 45, from, k: best, n }; this.emit('raidWarn', s.raid);
  }
  startFight() {
    const s = this.s, raid = s.raid, [q, r] = raid.k.split(',').map(Number), o = toWorld(q, r), G = STR(s.age) * (0.85 + 0.15 * DIFFICULTY[s.difficulty].raid), m = this.mods();
    raid.phase = 'fight'; raid.t = 100; raid.agents = []; raid.hits = 0; raid.shots = [];
    for (let i = 0; i < raid.n; i++) raid.agents.push({ id: i, side: 1, x: o.x + (this.rand() - 0.5) * 4, z: o.z + (this.rand() - 0.5) * 4, hp: 34 * G, max: 34 * G, dps: 5 * G, kind: i % 3, cd: this.rand() });
    let id = 1000; const S = STR(s.armyTier) * (1 + m.army + m.def), ally = RIVALS.filter((x) => s.world.rivals[x.id].ally).length * 3, camps = Object.keys(s.tiles).filter((k) => s.tiles[k].type === 'barracks' && !s.tiles[k].dmg); if (!camps.length) camps.push('0,0');
    ['foot', 'bow', 'horse'].forEach((u, j) => { const n = Math.min(14, s.army[u]) + (j === 0 ? ally + 2 : 0), k = s.army[u] > 14 ? s.army[u] / 14 : 1; for (let i = 0; i < n; i++) { const c = camps[i % camps.length].split(',').map(Number), w = toWorld(...c); raid.agents.push({ id: id++, side: 0, x: w.x + (this.rand() - 0.5) * 5, z: w.z + 2 + (this.rand() - 0.5) * 3, hp: 36 * S * k, max: 36 * S * k, dps: 5.5 * S * k, kind: j, cd: this.rand(), extra: i >= s.army[u] }); } });
    raid.towers = Object.keys(s.tiles).filter((k) => s.tiles[k].type === 'tower' && !s.tiles[k].dmg).map((k) => { const w = toWorld(...k.split(',').map(Number)); return { k, x: w.x, z: w.z, dps: 13 * STR(s.tiles[k].tier) * (1 + m.def), cd: 0 }; });
    raid.hp = {}; raid.wall = raid.wall0 = s.walls >= 0 ? (260 + raid.n * 34) * STR(s.walls) * (1 + m.def) : 0; raid.in = raid.wall ? this.inside() : null; this.emit('raidStart', raid);
  }
  stepFight(dt) {
    const s = this.s, raid = s.raid; raid.t -= dt; const A = raid.agents, foes = A.filter((a) => a.side === 1 && a.hp > 0), mine = A.filter((a) => a.side === 0 && a.hp > 0);
    const near = (a, l) => { let b = null, d = 1e9; for (const x of l) { const e = Math.hypot(x.x - a.x, x.z - a.z); if (e < d) { d = e; b = x; } } return [b, d]; };
    const targets = Object.keys(s.tiles).filter((k) => !s.tiles[k].dmg && !BUILDINGS[s.tiles[k].type].wonder && s.tiles[k].type !== 'center').map((k) => { const w = toWorld(...k.split(',').map(Number)); return { k, x: w.x, z: w.z }; });
    const go = (a, b, d, sp) => { a.x += (b.x - a.x) / d * sp * dt; a.z += (b.z - a.z) / d * sp * dt; a.face = Math.atan2(b.x - a.x, b.z - a.z); a.moving = true; };
    for (const a of foes) {
      a.moving = false; a.cd -= dt; const [m, md] = near(a, mine), reach = a.kind === 1 ? 7 : 1.6;
      if (raid.wall > 0 && !(m && md < reach)) { const nx = a.x + Math.sin(a.face || 0) * 1.5, nz = a.z + Math.cos(a.face || 0) * 1.5, [q, r] = fromWorld(nx, nz); if (raid.in.has(key(q, r))) { if (a.cd <= 0) { a.cd = 1; a.hit = 0.2; raid.wall -= a.dps; if (raid.wall <= 0) this.emit('breach', { x: nx, z: nz }); } continue; } }
      if (m && md < 9) { if (md > reach) go(a, m, md, 3.2); else if (a.cd <= 0) { m.hp -= a.dps; a.cd = 1; a.hit = 0.2; if (reach > 3) raid.shots.push([a.x, a.z, m.x, m.z, 1]); } continue; }
      const [b, bd] = near(a, targets); if (!b) { a.hp = 0; continue; }
      if (bd > 3) go(a, b, bd, 3); else if (a.cd <= 0) { a.cd = 1; a.hit = 0.2; const t = s.tiles[b.k]; raid.hp[b.k] = (raid.hp[b.k] ?? 420 * STR(t.tier)) - a.dps; if (raid.hp[b.k] <= 0) { t.dmg = true; raid.hits++; this.dirty = true; for (const r of ['food', 'wood', 'gold']) s.res[r] *= 0.97; this.emit('damaged', { k: b.k }); } }
    }
    for (const a of mine) { a.moving = false; a.cd -= dt; const [m, d] = near(a, foes), reach = a.kind === 1 ? 7.5 : 1.6; if (!m) continue; if (d > reach) go(a, m, d, a.kind === 2 ? 5 : 3.8); else if (a.cd <= 0) { m.hp -= a.dps; a.cd = 1; a.hit = 0.2; if (reach > 3) raid.shots.push([a.x, a.z, m.x, m.z, 0]); } }
    for (const t of raid.towers) { t.cd -= dt; if (t.cd > 0) continue; const [m, d] = near(t, foes); if (m && d < 17) { m.hp -= t.dps * 1.1; t.cd = 1.1; raid.shots.push([t.x, t.z, m.x, m.z, 2]); } }
    for (const a of A) if (a.hit > 0) a.hit -= dt;
    const alive = foes.filter((a) => a.hp > 0).length;
    if (!alive || raid.t <= 0 || raid.hits >= 5) {
      const dead = { foot: 0, bow: 0, horse: 0 }; for (const a of A) if (a.side === 0 && a.hp <= 0 && !a.extra) dead[['foot', 'bow', 'horse'][a.kind]]++;
      for (const u in dead) s.army[u] = Math.max(0, s.army[u] - Math.ceil(dead[u] * 0.5)); // the healers save half
      const held = alive && raid.wall > 0 && !raid.hits, won = !alive || held, loot = won ? this.eventAmounts(s.age ? { gold: 30, metal: 20 } : { food: 25, wood: 25 }) : {}; this.give(loot);
      if (won) s.stats.held = (s.stats.held || 0) + 1; s.stats.raids++; const hits = raid.hits; s.raid = null; this.scheduleRaid(); this.dirty = true; this.emit('raidOver', { won, held, hits, loot, dead });
    }
  }

  // ---------- time
  tick(dt) {
    this.acc += dt; const step = 0.1;
    while (this.acc >= step) { this.acc -= step; this.step(step); }
  }
  step(dt) {
    const s = this.s; s.time += dt; s.clock = (s.clock + dt / 210) % 1;
    this.stepWeather(dt); const r = this.rates();
    for (const k of RES_KEYS) s.res[k] = Math.max(0, s.res[k] + r.net[k] * dt);
    s.starving = s.res.food <= 0 && r.net.food < 0;
    const target = s.starving ? r.cap * 0.6 : r.cap;
    if (Math.abs(s.pop - target) > 0.01) { s.pop += Math.sign(target - s.pop) * Math.min(Math.abs(target - s.pop), Math.max(0.25, r.cap * 0.022) * dt); }
    if (Math.abs(s.mood) > 0.01) s.mood -= Math.sign(s.mood) * Math.min(Math.abs(s.mood), dt * 0.09);
    if ((this._slow = (this._slow || 0) + dt) > 0.5) { this._slow = 0; this.dirty = true; if (s.deals.length) this.checkDeals(); if (s.time - (s.hist.at(-1)?.[0] ?? -99) >= 30) { s.hist.push([Math.round(s.time), Math.floor(s.pop), Math.round(r.hap), +r.net.gold.toFixed(1), +r.net.science.toFixed(1), s.age]); if (s.hist.length > 240) s.hist = s.hist.filter((_, i) => i % 2 === 0); } for (const id in s.world.rivals) { const x = s.world.rivals[id]; if (x.rel > 0 && !x.pact) x.rel -= 0.006; } }
    if (!s.event && !s.choosing && !s.raid) { s.nextEvent -= dt; if (s.nextEvent <= 0) { const pool = EVENTS.filter((e) => e.from <= s.age && (e.to ?? 9) >= s.age && !s.lastEvents.includes(e.id)); const e = pool[Math.floor(this.rand() * pool.length)]; if (e) { s.event = e.id; s.lastEvents = [...s.lastEvents, e.id].slice(-4); this.emit('event', { e }); } else s.lastEvents = []; } }
    if (DIFFICULTY[s.difficulty].raid) {
      if (s.raid) { if (s.raid.phase === 'warn') { s.raid.t -= dt; if (s.raid.t <= 0) this.startFight(); } else this.stepFight(dt); }
      else if (!s.event) { s.nextRaid -= dt; if (s.nextRaid <= 0) this.startWarn(); }
    }
  }
}
