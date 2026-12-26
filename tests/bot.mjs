// An automatic player that goes from campfire to starship, to prove every step is reachable and quick.
import { Game } from '../src/sim.js';
import { TECHS, BUILDINGS, AGES, MISSIONS } from '../src/data.js';
const V = process.argv.includes('-v');
function play(seed, difficulty, culture, map) {
  const g = Game.create({ seed, difficulty, culture, map }), s = g.s; const marks = []; let last = 0, idle = 0, maxIdle = 0, worst = '';
  let x = seed; g.rand = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const act = () => { idle = 0; };
  let raids = { won: 0, lost: 0, hits: 0 }; g.on((t, d) => { if (t === 'raidOver' && !d.paid) { d.won ? raids.won++ : raids.lost++; raids.hits += d.hits; } if (t === 'age') { marks.push(`${AGES[d.age].name.split(' ')[0]} ${((s.time) / 60).toFixed(1)}m`); last = s.time; } });
  const buy = (cost, f) => { if (g.can(cost) || g.cover(cost)) { if (f()) { act(); return true; } } return false; };
  const best = (type) => { let b = null, v = -9; for (const k in s.owned) if (!g.whyNot(type, k)) { const o = g.siteBonus(type, k); let e = o.prod + o.pop + o.amen - (s.terr[k] === 'forest' && type !== 'hunter' && type !== 'lumber' ? 0.3 : 0) - (s.terr[k] === 'fertile' && type !== 'farm' ? 0.2 : 0); if (e > v) { v = e; b = k; } } return b; };
  let wait = 0;
  while (!s.won && s.time < 6 * 3600) {
    g.tick(1); idle += 1; if (idle > maxIdle) { maxIdle = idle; worst = `${AGES[s.age].name} @${(s.time / 60).toFixed(0)}m`; }
    if (s.choosing) { const p = { 1: 'corvee', 2: 'academy', 3: 'charter', 4: 'royalsoc', 5: 'magnates', 6: 'consumer', 7: 'robots', 8: 'pioneers' }[s.choosing]; g.choosePolicy(p); }
    if (s.event && !g.chooseEvent(0)) g.chooseEvent(1);
    while (g.claimQuest()); if (s.offer) g.invite(s.offer[0]); s.asks.forEach((a, i) => { if (g.askDone(a) && (a.kind !== 'give' || s.res[a.res] > a.amt * 2)) g.finishAsk(i); else if (s.time % 90 < 1) g.swapAsk(i); });
    if (s.trip) { if (s.trip.done) g.endTrip(); else if (g.tripChoose(1) == null) g.tripChoose(0); } else if (s.time % 170 < 1 && s.age) g.startTrip();
    if (wait++ % 3) continue; // a human does not click every second
    const r = g.rates();
    if (s.age < 8 && g.advanceInfo().pop <= s.pop && g.advanceInfo().have >= 4) { if (buy(g.advanceInfo().cost, () => g.advance())) continue; }
    g.repairAll(); if (s.walls < s.age - 1 && g.can(g.wallCost())) { g.buildWalls(); act(); } { const G = g.goods(); for (const id in s.world.rivals) for (const get of s.world.rivals[id].goods) for (const give in G) if (g.canDeal(id, give, get)) g.deal(id, give, get); }
    const t = TECHS.filter((t) => g.techState(t.id) === 'open').sort((a, b) => a.cost - b.cost)[0]; if (t && g.can(g.techCost(t.id))) { g.research(t.id); act(); continue; }
    if (g.count('spaceport') && g.nextMission() && buy(g.missionCost(g.nextMission()), () => g.launch())) continue;
    const c = (t) => g.count(t), L = (n) => n + s.age; let want = null;
    const list = [['spaceport', 1], ['lumber', 2], ['house', 3], ['hunter', 2], ['school', 1], ['quarry', 1]];
    const over = r.jobs > r.cap * 0.97, unhappy = r.hap < 52, hungry = r.net.food < 0.25 * r.gross.food;
    const power = r.supply < r.demand + 6;
    const cand = []; for (const [k, n] of list) if (c(k) < n) cand.push(k);
    if (hungry) cand.push('farm', 'fishery', 'hunter'); if (power && s.age >= 5) cand.push('fusion', 'solar', 'coal'); if (unhappy) cand.push('culture', 'park', 'hospital'); if (over || (s.age < 8 && r.cap < g.advanceInfo().pop)) cand.push('house');
    if (!over) { for (const [k, n] of [['mine', 1 + s.age * 0.5], ['market', 1 + s.age * 0.5], ['school', 2 + s.age * 0.7], ['tower', 1 + s.age * 0.4], ['post', 1 + s.age * 0.7], ['barracks', 1 + s.age * 0.3], ['quarry', 1 + s.age * 0.5], ['lumber', 2 + s.age * 0.4], ['factory', s.age - 3], ['workshop', 1], ['mill', 1], ['harbor', 2], ['bank', 1], ['datacenter', 3], ['farm', 2 + s.age * 0.6]]) if (c(k) < n) cand.push(k); }
    for (const w in BUILDINGS) if (BUILDINGS[w].wonder && BUILDINGS[w].min === s.age - (s.age < 8 ? 0 : 0)) cand.push(w);
    // upgrades first when something is old
    let done = false; const old = g.outdated(); for (const k of old.slice(0, 40)) if (g.can(g.upgradeCost(k))) { g.upgrade(k); act(); done = true; break; }
    if (done) continue;
    for (const k of cand) { if (g.whyNot(k)) continue; const p = best(k); if (p == null) { const e = Object.keys(s.terr).filter((q) => g.canClaim(q) && BUILDINGS[k].place.includes(s.terr[q]))[0] || Object.keys(s.terr).filter((q) => g.canClaim(q))[0]; if (e && buy(g.claimCost(), () => g.claim(e))) { done = true; break; } continue; } if (buy(g.buildCost(k), () => g.build(k, p))) { done = true; break; } }
    if (done) continue;
    if (old.length && buy(g.upgradeCost(old[0]), () => g.upgrade(old[0]))) continue;
    if (s.armyTier < s.age && g.can(g.moderniseCost())) { g.modernise(); act(); continue; }
    if (g.units() < r.armyCap && g.can(g.unitCost('foot', 2)) && s.res.food > 60) { g.train(['foot', 'bow', 'horse'][g.units() % 3], 2); act(); continue; }
    const p = s.world.provinces.filter((p) => g.canAttack(p)).sort((a, b) => a.tier - b.tier)[0]; if (p && g.units() > 6 && g.odds(s.army, p) > 0.9) { if (seed % 2) g.attack(p.id, { ...s.army }); else { g.beginFight(p.id, { ...s.army }); while (!g.fightRound(['charge', 'volley', 'hold'][Math.floor(g.rand() * 3)]).over); g.endFight(); } act(); }
  }
  const r = g.rates();
  if (V) console.log({ marks: marks.join(' '), res: Object.fromEntries(Object.entries(s.res).map(([a, b]) => [a, Math.round(b)])), hap: r.hap | 0, pop: s.pop | 0, jobs: r.jobs | 0, power: [r.supply | 0, r.demand | 0], n: g.tiles().length, lvl: s.level, people: s.people.length, arts: s.arts.length, quarters: Object.keys(s.quarters).length, asked: s.stats.asked, exped: s.stats.exped, walls: s.walls, goods: Object.values(g.goods()).filter((n) => n > 0).length, deals: s.deals.length, posts: g.count('post'), chron: s.chron.length, perfect: s.stats.perfect, prov: s.world.provinces.filter((p) => p.owner === 'you').length - 1, age: s.age, missions: Object.keys(s.missions).length, quest: s.quest });
  console.log(`${s.won ? 'WON ' : 'FAIL'} seed ${seed} ${difficulty}/${culture}: ${(s.time / 60).toFixed(0)} min, longest quiet stretch ${maxIdle}s (${worst}), raids won ${raids.won} lost ${raids.lost} buildings hit ${raids.hits}`);
  if (JSON.stringify(s).includes('null,null') || Object.values(s.res).some((v) => !Number.isFinite(v))) { console.log('BAD NUMBERS'); return false; }
  { const o = JSON.parse(g.save()); for (const f of ['sites', 'renown', 'level', 'people', 'offer', 'arts', 'asks', 'quarters', 'perfect', 'weather', 'exped', 'trip', 'laws', 'walls', 'deals', 'chron', 'hist', 'goods', 'map']) delete o[f]; for (const r in o.world.rivals) delete o.world.rivals[r].goods; const h = new Game(o); if (h.s.asks.length !== 3 || Object.keys(h.s.sites).some((k) => o.tiles[k])) { console.log('old save broke'); return false; } h.tick(30); }
  const again = new Game(JSON.parse(g.save())); again.tick(5); if (maxIdle > 150) { console.log('too much waiting', map); return false; } return s.won;
}
let ok = true;
// Whatever the age, a city with nothing but its centre must be able to afford a way to every resource.
for (let age = 0; age < 9; age++) { const g = Game.create({ seed: 3 }), s = g.s; s.age = age; for (const t of TECHS) if (t.age <= age) s.techs[t.id] = 1; const have = new Set(['food', 'wood', 'stone', ...(age ? ['gold'] : [])]); for (let i = 0; i < 9; i++) for (const t in BUILDINGS) if (g.unlocked(t) && BUILDINGS[t].prod && Object.keys(g.costAt(t, g.maxTier(t))).every((r) => have.has(r))) Object.keys(BUILDINGS[t].prod).forEach((r) => have.add(r)); const need = ['food', 'wood', 'stone', 'science', ...(age >= 1 ? ['metal', 'gold'] : []), ...(age >= 5 ? ['parts'] : [])].filter((r) => !have.has(r)); if (need.length) { console.log('DEAD END', AGES[age].name, need); ok = false; } }
for (const [a, b, c, d] of [[11, 'normal', 'persia'], [222, 'normal', 'han'], [3333, 'hard', 'rome'], [44, 'peaceful', 'maya'], [5, 'normal', 'norse'], [987654, 'hard', 'nile'], [77170, 'normal', 'maya'], [31, 'normal', 'persia', 'rivers'], [32, 'normal', 'han', 'isles'], [33, 'hard', 'norse', 'highlands'], [34, 'normal', 'rome', 'plains']]) ok = play(a, b, c, d) && ok;
process.exit(ok ? 0 : 1);
