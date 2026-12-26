import './style.css';
import { Game, isLand } from './sim.js';
import { World } from './render/world.js';
import { Space } from './render/space.js';
import { UI, fmt, gen } from './ui/ui.js';
import { I } from './ui/icons.js';
import { AGES, BUILDINGS, TECH, TECHS, MISSIONS, UNITS, RIVALS, RES, CULTURES } from './data.js';
import { dist } from './hex.js';
import { THOUGHTS, NAMES, ORDERS } from './more.js';
import { BattleScene } from './render/battle.js';
import { BADGES, SITES, QUARTERS, PEOPLE } from './extras.js';
import * as snd from './audio.js';
import * as sv from './save.js';

const $ = (s) => document.querySelector(s), canvas = $('#c'), touch = matchMedia('(pointer:coarse)').matches;
const app = {
  g: null, world: null, ui: null, prefs: sv.prefs, speed: 1, paused: false, placing: null, sel: null, slot: 0, mode: 'title', cinema: false, seenB: new Set(), modal: 0,
  sound: snd.play, saveText: () => (sv.online ? 'Saved on your server and on this device. Open the game on another device to continue there.' : 'Saved on this device. When the game runs on your server, saves follow you to every device.'),
  input(k, v) { if (k === 'clock') { this.photoOn.clock = +v; this.world.fixedClock = +v; } else if (k === 'name') this.ui.nw.name = v; else { sv.prefs[k] = +v; sv.savePrefs(); snd.setVolume(sv.prefs.music, sv.prefs.sfx); } },
  // Pay, trading surplus first when allowed.
  afford(cost, fn) { const g = this.g; if (!g.can(cost)) { const plan = this.prefs.autoTrade && g.coverPlan(cost); if (plan && g.cover(cost)) this.ui.toast('Traded ' + plan.map(([a, b, x, y]) => `${fmt(x)} ${RES[a].name.toLowerCase()} for ${fmt(y)} ${RES[b].name.toLowerCase()}`).slice(0, 2).join(', '), false, 'swap'); else { const m = Object.keys(cost).filter((r) => g.s.res[r] < cost[r]); this.ui.toast('Not enough ' + m.map((r) => RES[r].name.toLowerCase()).join(' and '), true); snd.play('no'); return false; } } return fn(); },
  act(a, v) {
    const g = this.g, ui = this.ui, w = this.world; snd.startAudio(); const again = () => { ui.render(); ui.hud(); };
    switch (a) {
      case 'build': if (this.sel) this.unselect(); ui.close(); ui.tray = true; snd.play('tap'); ui.buildTray(); this.markSeen(); ui.hud(); break;
      case 'closeTray': ui.tray = false; ui.buildTray(); ui.hud(); break;
      case 'cat': ui.cat = v; snd.play('tap'); ui.buildTray(); $('.strip').scrollLeft = 0; this.markSeen(); ui.refreshCosts(); break;
      case 'why': ui.toast(g.whyNot(v), true); snd.play('no'); break;
      case 'pick': snd.play('tap'); this.place(v); break;
      case 'stop': this.stop(); break;
      case 'unselect': this.unselect(); break;
      case 'claim': this.afford(g.claimCost(), () => g.claim(v)) && this.select(v); break;
      case 'upgrade': this.afford(g.upgradeCost(v), () => g.upgrade(v)) && ui.sheet(v); ui.hud(); break;
      case 'repair': this.afford(g.repairCost(v), () => g.repair(v)) && ui.sheet(v); break;
      case 'repairAll': { const n = g.repairAll(); ui.toast(n ? `${n} repaired` : 'Not enough supplies yet', !n); again(); break; }
      case 'upType': case 'upAll': { const l = g.outdated(a === 'upAll' ? null : v).sort((x, y) => g.s.tiles[x].tier - g.s.tiles[y].tier); let n = 0; for (const k of l) { const c = g.upgradeCost(k); if (!g.can(c) && this.prefs.autoTrade) g.cover(c); if (g.can(c) && g.upgrade(k)) n++; } if (n) ui.toast(`${n} upgraded${n < l.length ? `, ${l.length - n} still waiting for supplies` : ''}`, false, 'up'); else { ui.toast('Not enough supplies yet', true); snd.play('no'); } if (this.sel) ui.sheet(this.sel); again(); break; }
      case 'demolish': ui.open('confirm', { title: `Remove ${g.nameOf(g.s.tiles[v].type, g.s.tiles[v].tier)}?`, text: 'You get half of its value back.', yes: 'Remove it', fn: () => { this.unselect(); g.demolish(v); } }); break;
      case 'move': this.place({ move: v }); break;
      case 'menu': sv.getVersion().then((v) => { if (v) { this.version = v; if (ui.panel === 'menu') ui.render(); } }); // falls through
      case 'tech': case 'world': case 'city': case 'space': case 'folk': case 'season': case 'help': snd.play('tap'); if (this.placing) this.stop(); this.unselect(); if (a === 'tech') ui.tage = g.s.age; ui.open(a); break;
      case 'age': snd.play('tap'); ui.open('age'); break;
      case 'ctab': ui.ctab = v; snd.play('tap'); again(); break;
      case 'law': { const [l, i] = v.split(':'); g.setLaw(l, +i); snd.play('tap'); again(); break; }
      case 'deal': { const [r, x, y] = v.split(':'); if (g.deal(r, x, y)) { snd.play('coin'); again(); } break; } case 'dealEnd': g.endDeal(+v); snd.play('tap'); again(); break;
      case 'walls': if (this.afford(g.wallCost(), () => g.buildWalls())) { ui.close(); snd.play('build'); ui.toast('New walls protect the city', false, 'wall'); } break;
      case 'undo': if (g.undo()) { snd.play('claim'); ui.toast('Taken back, with a full refund', false, 'undo'); if (this.placing) { w.showPlacement(this.placing); ui.placeBar(); } ui.hud(); } break;
      case 'post': this.unselect(); this.afford(g.buildCost('post'), () => g.build('post', v)) && ui.hud(); break;
      case 'stroll': if (!w.terrain.nodes.length) { ui.toast('Build some streets first', true); break; } this.unselect(); ui.close(); ui.set('bubble', null); if (w.startWalk(v ? +v : undefined)) { ui.hud(); ui.strollBar(); } break; case 'strollNext': w.startWalk(); snd.play('tap'); break; case 'strollEnd': w.endWalk(); ui.strollBar(); ui.hud(); break;
      case 'command': { const f = g.beginFight(ui.pv, { ...ui.atk }); if (!f) break; ui.atk = null; ui.close(); this.unselect(); ui.set('toasts', null); this.fight = f; ui.hud(); const B = (this.bs ||= new BattleScene(w)), foe = RIVALS.find((r) => r.id === f.p.owner); B.hot = g.s.age >= 7 ? [0.5, 0.8, 1] : g.s.age >= 4 ? [1, 0.75, 0.35] : null; B.begin(f, g.s.armyTier, g.provTier(f.p), w.cultureColor, foe ? foe.color : '#6b5f50'); ui.fightHud(); snd.play('horn'); break; }
      case 'order': { const f = this.fight; if (!f || this.bs.act) break; const o = g.fightRound(v); $('#fight').classList.add('busy'); ui.shout(ORDERS[v].name, o.res > 0 ? `beats their ${ORDERS[o.foe].name.toLowerCase()}` : o.res < 0 ? `loses to their ${ORDERS[o.foe].name.toLowerCase()}` : 'Both had the same idea'); snd.play(v === 'charge' ? 'horn' : 'sword'); this.bs.round(o); const q = (x) => $('#fight ' + x), sum = (x) => x[0] + x[1] + x[2]; setTimeout(() => { if (q('.ha')) { q('.ha').style.width = sum(o.a) / sum(f.a0) * 100 + '%'; q('.hb').style.width = sum(o.b) / sum(f.b0) * 100 + '%'; } }, 900); this.bs.onDone = () => { if (o.over) { const win = sum(o.b) <= 0.5 && sum(o.a) > 0.5; this.bs.end(win); snd.play(win ? 'age' : 'no'); setTimeout(() => this.leaveFight(false), 1900); } else { $('#fight').classList.remove('busy'); ui.fightHud(o); } }; break; }
      case 'flee': if (!this.bs?.act) this.leaveFight(true); break;
      case 'ftab': ui.ftab = v; snd.play('tap'); again(); break;
      case 'askDone': if (g.finishAsk(+v)) { snd.play('quest'); if (ui.panel === 'folk') again(); } break;
      case 'askSwap': g.swapAsk(+v); snd.play('tap'); again(); break;
      case 'offer': ui.open('offer'); break;
      case 'invite': if (g.invite(v)) { snd.play('tech'); ui.close(); ui.toast(`${PEOPLE.find((p) => p.id === v).name} moves in`, false, 'renown'); this.next(); } break;
      case 'tripGo': this.afford(g.expedCost(), () => g.startTrip()) && ui.open('trip'); break;
      case 'tripDo': { const ok = g.tripChoose(+v); if (ok == null) { ui.toast('You cannot afford that', true); snd.play('no'); } else { snd.play(ok ? 'coin' : 'no'); ui.render(); } break; }
      case 'tripEnd': g.endTrip(); ui.close(); snd.play('quest'); this.next(); break;
      case 'photo': ui.close(); this.unselect(); ui.tray = false; ui.buildTray(); this.photoOn = { clock: g.s.clock, season: g.season(), weather: g.s.weather.type === 'storm' ? 'rain' : g.s.weather.type, tilt: false }; w.fixedClock = g.s.clock; w.look = this.photoOn; ui.set('top', null); w.terrain.border.visible = false; ui.hud(); ui.photoBar(); break;
      case 'phS': this.photoOn.season = +v; snd.play('tap'); ui.photoBar(); break; case 'phW': this.photoOn.weather = v; snd.play('tap'); ui.photoBar(); break; case 'phT': this.photoOn.tilt = !this.photoOn.tilt; w.tilt = this.photoOn.tilt ? 1 : 0; snd.play('tap'); ui.photoBar(); break;
      case 'phX': this.endPhoto(); break;
      case 'phGo': w.photo().then(async (b) => { g.s.stats.photos = (g.s.stats.photos || 0) + 1; snd.play('claim'); const f = new File([b], g.s.name.replace(/[^\w -]/g, '') + '.jpg', { type: 'image/jpeg' }); if (touch && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* closed */ } } else { const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }); break;
      case 'res': snd.play('tap'); ui._ta = null; ui.open('trade', v); break;
      case 'close': ui.close(); break;
      case 'tage': ui.tage = +v; again(); break;
      case 'research': if (g.research(v)) again(); else { ui.toast('Not enough knowledge yet. Build more schools.', true); snd.play('no'); } break;
      case 'advance': this.afford(g.advanceInfo().cost, () => g.advance()); break;
      case 'policy': g.choosePolicy(v); ui.close(); snd.play('quest'); ui.toast('Your people agree', false, 'flag'); break;
      case 'event': { const e = g.s.event; if (g.chooseEvent(+v)) { ui.close(); snd.play('coin'); } else { ui.toast('You cannot afford that', true); snd.play('no'); } void e; break; }
      case 'speed': if (+v === 0) this.paused = !this.paused; else { this.speed = +v; this.paused = false; } snd.play('tap'); ui.hud(); break;
      case 'quest': if (g.claimQuest()) { snd.play('quest'); ui.hud(); } break;
      case 'questHelp': { const q = g.questInfo(); if (/Discover|Enter|Reach the/.test(q.t)) this.act(/Discover/.test(q.t) ? 'tech' : 'age'); else if (/soldier|province|pact/.test(q.t)) this.act('world'); else if (/Launch/.test(q.t)) this.act('space'); else if (/Upgrade/.test(q.t)) this.act('city'); else if (/Claim/.test(q.t)) ui.toast('Tap a tile just outside the coloured border'); else { for (const [r, c] of [[/Hunter/, 'food'], [/Woodcutter|Stone Pit|Mine|Blacksmith|Factory/, 'materials'], [/Circle/, 'knowledge'], [/Bazaar/, 'trade'], [/Wonder|Spaceport/, 'wonders'], [/Tents|people/, 'city']]) if (r.test(q.t)) ui.cat = c; this.act('build'); } break; }
      case 'seeRaid': w.focusTile(g.s.raid.k, 38); break;
      case 'ransom': if (g.payRansom()) { ui.toast('They take the gifts and sail away'); snd.play('coin'); } else { ui.toast('You cannot afford that', true); snd.play('no'); } break;
      case 'tfrom': ui.tr.from = v; if (ui.tr.to === v) ui.tr.to = v === 'food' ? 'wood' : 'food'; again(); break;
      case 'tto': ui.tr.to = v; if (ui.tr.from === v) ui.tr.from = v === 'food' ? 'wood' : 'food'; again(); break;
      case 'tf': ui.tr.f = +v; again(); break;
      case 'trade': if (g.trade(ui.tr.from, ui.tr.to, Math.floor(g.s.res[ui.tr.from] * ui.tr.f))) { snd.play('coin'); again(); } break;
      case 'prov': ui.pv = +v; ui.atk = null; snd.play('tap'); again(); break;
      case 'am': ui.atk[v] = Math.max(0, ui.atk[v] - 1); again(); break; case 'ap': ui.atk[v] = Math.min(g.s.army[v], ui.atk[v] + 1); again(); break;
      case 'train': { const [u, n] = v.split(':'), room = Math.min(+n, g.rates().armyCap - g.units()); if (room > 0 && this.afford(g.unitCost(u, room), () => g.train(u, room))) { ui.atk = null; snd.play('sword'); again(); } break; }
      case 'modern': if (this.afford(g.moderniseCost(), () => g.modernise())) { snd.play('upgrade'); again(); } break;
      case 'attack': { const p = g.s.world.provinces[ui.pv], foe = p.army.foot + p.army.bow + p.army.horse, mine = { ...ui.atk }, r = g.attack(ui.pv, mine); if (r) { r.foe = foe; ui.atk = null; snd.play('horn'); ui.battle(p, r, mine); } break; }
      case 'gift': if (this.afford(g.giftCost(), () => g.gift(v))) { snd.play('coin'); again(); } break; case 'pact': if (g.pact(v)) { snd.play('quest'); ui.toast('Trade pact signed: +10% gold', false, 'gold'); again(); } break; case 'ally': if (g.ally(v)) { snd.play('quest'); ui.toast('A new ally will fight beside you', false, 'army'); again(); } break;
      case 'launch': { const m = g.nextMission(); if (this.afford(g.missionCost(m), () => g.launch())) { ui.close(); this.unselect(); this.cinema = true; ui.hud(); } break; }
      case 'replay': ui.close(); this.showSpace(MISSIONS.find((m) => m.id === v), true); break;
      case 'spaceOk': this.endSpace(); break;
      case 'momentOk': ui.set('moment', null); snd.play('tap'); this.next(); break;
      case 'quality': sv.prefs.quality = v; sv.savePrefs(); w.setQuality(v); again(); break; case 'autotrade': sv.prefs.autoTrade = v === '1'; sv.savePrefs(); again(); break;
      case 'save': sv.saveGame(g, this.slot); ui.toast('Saved', false, 'check'); setTimeout(() => ui.panel === 'menu' && again(), 600); break;
      case 'export': { const u = URL.createObjectURL(new Blob([g.save()], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = g.s.name.replace(/[^\w -]/g, '') + '.json'; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); break; }
      case 'import': { const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json'; f.onchange = async () => { try { const s = JSON.parse(await f.files[0].text()); if (!s.terr || !s.tiles || !s.world) throw 0; const L = ui.slots, e = [0, 1, 2].find((i) => !L[i]); if (e == null) { ui.toast('Delete one city first to make room', true); return; } this.slot = e; this.start(new Game(s)); } catch { ui.toast('That file is not a city save', true); } }; f.click(); break; }
      case 'full': document.fullscreenElement ? document.exitFullscreen?.() : (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)?.call(document.documentElement); ui.close(); break;
      case 'quit': sv.saveGame(g, this.slot); this.titleScreen(); break;
      case 'new': { const e = [0, 1, 2].find((i) => !ui.slots[i]); if (e == null) ui.open('slots'); else { this.slot = e; ui.open('new'); } break; } case 'newIn': this.slot = +v; ui.open('new'); break; case 'slots': ui.open('slots'); break;
      case 'nw': { const [k, x] = v.split(':'); ui.nw[k] = x; snd.play('tap'); ui.render(); break; }
      case 'begin': { const n = ui.nw; this.start(Game.create({ ...n, name: n.name.trim() || 'New Dawn', legacy: sv.prefs.legacy || 0 }), true); break; }
      case 'loadSlot': { const s = await_(sv.loadSlot(+v)); s.then((d) => { if (d) { this.slot = +v; this.start(new Game(d)); } else ui.toast('That save could not be opened', true); }).catch(() => ui.toast('That save could not be opened', true)); break; }
      case 'delSlot': ui.open('confirm', { title: `Delete ${ui.slots[+v]?.name.replace(/[<>&"]/g, '')}?`, text: 'This removes the city from this device and from your server. It cannot be undone.', yes: 'Delete it', no: 'Keep it', back: 'slots', fn: async () => { await sv.deleteSlot(+v); ui.slots = await sv.listSlots(); ui.title(ui.slots); ui.open('slots'); } }); break;
      case 'yes': { const o = ui.arg; ui.close(); o.fn(); break; } case 'no': { const o = ui.arg; o.onNo?.(); o.back ? ui.open(o.back) : ui.close(); break; }
    }
  },
  leaveFight(flee) { const p = this.fight?.p; if (!p) return; const r = this.g.endFight(flee); this.fight = null; this.ui.fightHud(); this.world.fixedClock = undefined; this.ui.hud(); this.ui.open('after', { p, r }); sv.saveGame(this.g, this.slot); },
  person(i, x, y) { const g = this.g, r = g.rates(), w = this.world.life.walk[i], n = NAMES[(i * 7 + g.s.seed) % NAMES.length], T = THOUGHTS.filter((t) => t[0](g.s, r)), t = T[Math.random() < 0.6 ? 0 : Math.floor(Math.random() * T.length)][1]; void w; this.ui.set('bubble', `<b>${n}</b><p>${t[Math.floor(Math.random() * t.length)]}</p><button class="btn sm" data-a="stroll:${i}">${I.walk}Walk with ${n}</button>`, 'card'); const b = $('#bubble'); b.style.left = Math.max(135, Math.min(innerWidth - 135, x)) + 'px'; b.style.top = Math.max(170, y) + 'px'; clearTimeout(this._bt); this._bt = setTimeout(() => this.ui.set('bubble', null), 5000); snd.play('tap'); },
  endPhoto() { this.photoOn = null; const w = this.world; w.fixedClock = undefined; w.look = null; w.tilt = 0; w.terrain.border.visible = true; this.ui.photoBar(); this.ui.hud(); },
  // Show a big card only when nothing else is open; otherwise a small message.
  card(name, arg, text, icon) { const ui = this.ui; if (!ui.panel && !this.placing && !ui.tray && !$('#moment')) ui.open(name, arg); else ui.toast(text, false, icon); },
  badges() { const h = (sv.prefs.badges ||= {}); for (const b of BADGES) if (!h[b.id] && b.c(this.g.s, this.g)) { h[b.id] = 1; sv.savePrefs(); this.ui.toast(`Badge: ${b.name}`, false, 'renown'); snd.play('quest'); return; } },
  markSeen() { for (const t in BUILDINGS) if (BUILDINGS[t].cat === this.ui.cat && this.g.unlocked(t)) this.seenB.add(t); },
  place(t) { this.unselect(); this.placing = t; this.ui.tray = false; this.ui.buildTray(); this.world.showPlacement(t); this.ui.placeBar(); this.ui.hud(); },
  stop() { const wasBuild = this.placing && !this.placing.move; this.placing = null; this.world.clearPlacement(); this.ui.placeBar(); if (wasBuild) { this.ui.tray = true; this.ui.buildTray(); } this.ui.hud(); },
  select(k) { this.sel = k; this.world.select(k, isLand(this.g.s.terr[k]) || this.g.s.owned[k] ? 0xffffff : 0xffffff); this.ui.sheet(k); this.ui.refreshCosts(); }, unselect() { if (this.sel) { this.sel = null; this.world.select(null); this.ui.sheet(null); } },
  tap(x, y) {
    const g = this.g, w = this.world; snd.startAudio(); if (this.mode !== 'play' || this.cinema || this.photoOn || this.fight || w.walk || this.ui.panel) return; if (!this.placing) { this.ui.set('bubble', null); const i = w.pickPerson(x, y); if (i >= 0) { this.unselect(); this.person(i, x, y); return; } } const k = w.pick(x, y, !!this.placing); if (!k) { this.unselect(); return; }
    if (this.placing) { const p = this.placing; if (p.move) { if (g.move(p.move, k)) { this.placing = null; w.clearPlacement(); this.ui.placeBar(); snd.play('build'); this.ui.hud(); } else snd.play('no'); return; }
      if (!w.valid?.has(k)) { if (!g.s.owned[k] && g.canClaim(k)) { this.placing = null; w.clearPlacement(); this.ui.placeBar(); this.select(k); this.ui.hud(); } else { this.ui.toast(g.whyNot(p, k) || 'Not here', true); snd.play('no'); } return; }
      if (this.afford(g.buildCost(p), () => g.build(p, k))) { if (BUILDINGS[p].unique) { this.placing = null; w.clearPlacement(); this.ui.placeBar(); } else { w.showPlacement(p); this.ui.placeBar(); } this.ui.hud(); } return; }
    if (this.ui.tray) { this.ui.tray = false; this.ui.buildTray(); this.ui.hud(); } if (this.sel === k) this.unselect(); else { snd.play('tap'); this.select(k); }
  },
  listen(g) {
    g.on((t, d) => {
      this.world.onEvent(t, d); const ui = this.ui;
      if (t === 'build') { snd.play('build'); if (this.sel) ui.sheet(null); this.sel = null; } else if (t === 'upgrade') snd.play('upgrade'); else if (t === 'claim') snd.play('claim'); else if (t === 'damaged') snd.play('boom'); else if (t === 'demolish' && !d.quiet) snd.play('boom');
      else if (t === 'tech') { snd.play('tech'); const T = TECH[d.id]; ui.toast(`${T.name} discovered`, false, 'science'); if (T.fx.unlock) ui.cat = BUILDINGS[T.fx.unlock[0]].cat; }
      else if (t === 'age') { ui.close(); this.unselect(); if (this.placing) { this.stop(); } ui.tray = false; ui.buildTray(); ui.moment(d.age); snd.play('age'); snd.setMusicAge(d.age); sv.saveGame(g, this.slot); }
      else if (t === 'event') { if (!ui.panel && !this.placing && !ui.tray) ui.open('event'); } else if (t === 'raidWarn') { snd.play('horn'); this.speed = 1; } else if (t === 'raidStart') { snd.play('horn'); const [q, r] = d.k.split(',').map(Number); if (!ui.panel && !this.placing) this.world.focus(...(({ x, z }) => [x * 0.6, z * 0.6])(xy(q, r)), 42); }
      else if (t === 'raidOver' && !d.paid) { if (d.won) { snd.play('quest'); ui.toast(d.held ? 'The walls held! The raiders give up and sail home.' : `Raid beaten${d.hits ? `, ${d.hits} damaged` : ''}. Loot: ${Object.entries(d.loot).map(([a, b]) => fmt(b) + ' ' + RES[a].name.toLowerCase()).join(', ')}`, false, 'army'); } else { snd.play('no'); ui.toast(`The raiders left with some of your supplies. ${d.hits} buildings are damaged.`, true); } }
      else if (t === 'launch') snd.play('rocket');
      else if (t === 'perfect') { snd.play('tech'); const p = this.world.project(d.k, 2); ui.pop(p.x, p.y, 'Perfect spot!'); }
      else if (t === 'quarter') { snd.play('quest'); const q = QUARTERS.find((x) => x.id === d.q); ui.toast(`${q.name}: a new quarter with +20%`, false, 'flag'); }
      else if (t === 'natural') { snd.play('age'); ui.toast(`You found ${SITES[d.id].name.replace(/^The/, 'the')}`, false, 'renown'); }
      else if (t === 'artifact') { snd.play('tech'); if (ui.panel !== 'trip') this.card('found', d, `Treasure found: ${d.a.name}`, 'renown'); }
      else if (t === 'breach') { snd.play('boom'); ui.toast('The wall is broken!', true); } else if (t === 'dealOff') ui.toast('A neighbour ended a trade with you', true);
      else if (t === 'loot') { snd.play('coin'); ui.toast(`${d.title}: ${Object.entries(d.g).map(([a, b]) => fmt(b) + ' ' + RES[a].name.toLowerCase()).join(', ')}`); }
      else if (t === 'renown' && d.up) snd.play('quest'); else if (t === 'season') ui.toast(['Spring is here', 'Summer begins', 'Harvest time: farms +30%', 'Winter comes: farms rest'][d.q], false, ['spring', 'summer', 'autumn', 'winter'][d.q]);
      else if (t === 'bolt') { snd.play('thunder'); if (d.k) ui.toast(`Lightning hit your ${g.nameOf(g.s.tiles[d.k].type, g.s.tiles[d.k].tier)}`, true); } else if (t === 'weather') snd.setRain(d.type === 'rain' ? 0.6 : d.type === 'storm' ? 1 : 0);
    });
  },
  // Show whatever is waiting for a decision.
  next() { const s = this.g.s, ui = this.ui; if (this.cinema || this.photoOn || this.fight || this.world.walk || $('#moment') || ui.panel) return; if (s.choosing) ui.open('policy'); else if (s.trip) ui.open('trip'); else if (s.offer && !this.placing && !ui.tray && s.raid?.phase !== 'fight') ui.open('offer'); else if (s.event && !this.placing && !ui.tray) ui.open('event'); },
  showSpace(m, replay) { this.cinema = true; this.replay = replay; this.space ||= new Space(this.world.r); this.space.show(m.id); this.inSpace = m; this.ui.clearAll(); this.ui.spaceCap(m); if (m.win) snd.play('win'); },
  endSpace() { const m = this.inSpace; this.inSpace = null; this.cinema = false; this.ui.set('space', null); this.ui.hud(); if (m.win && !this.replay) { sv.prefs.legacy = (sv.prefs.legacy || 0) + 1; sv.savePrefs(); this.ui.victory(); this.world.celebrate({ x: 0, z: 0 }, 24); snd.play('age'); } else if (!this.replay) this.ui.toast(`${m.name} complete`, false, 'star'); sv.saveGame(this.g, this.slot); },
  start(g, fresh) { this.g = g; this.mode = 'play'; this.paused = false; this.speed = 1; this.placing = null; this.sel = null; this.cinema = false; this.fight = null; if (this.world.walk) this.world.endWalk(); this.world.look = null; this.world.fixedClock = undefined; this.world.anims.length = 0; this.ui.clearAll(); this.ui._ms = null; this.ui.pv = undefined; this.ui.atk = null; this.seenB = new Set(Object.keys(BUILDINGS).filter((t) => g.unlocked(t))); this.world.cultureColor = CULTURES.find((c) => c.id === g.s.culture).color; this.world.load(g); this.listen(g); snd.setMusicAge(g.s.age); Object.assign(this.world.want, { x: 0, z: 0, d: fresh ? 26 : 40, yaw: 0.5, pitch: 0.86 }); if (fresh) { Object.assign(this.world.view, { d: 78, yaw: 1.7 }); this.ui.cat = 'city'; } this.ui.hud(); sv.saveGame(g, this.slot); snd.setRain(0); if (!fresh && g.s.time > 30 && sv.prefs.news !== '1.2') this.ui.open('news'); sv.prefs.news = '1.2'; sv.savePrefs(); this.next(); },
  async titleScreen() { this.photoOn = null; this.fight = null; if (this.world.walk) this.world.endWalk(); snd.setRain(0); if (this.world.look) { this.world.look = null; this.world.tilt = 0; } this.mode = 'title'; this.g = null; this.ui.clearAll(); this.demoAge = 3; this.demo(); this.ui.title([null, null, null]); const s = await sv.listSlots(); if (this.mode === 'title') this.ui.title(s); },
  demo() { const g = showcase(this.demoAge, [11, 222, 5][this.demoAge % 3], CULTURES[this.demoAge % 6].id); this.demoG = g; this.world.load(g); this.world.fixedClock = [0.4, 0.68, 0.42, 0.36, 0.69, 0.4, 0.45, 0.93, 0.9][this.demoAge]; Object.assign(this.world.want, { x: 0, z: 0, d: 36 + this.demoAge * 1.5, pitch: 0.56 }); Object.assign(this.world.view, { x: 0, z: 0, d: 36 + this.demoAge * 1.5, pitch: 0.56 }); this.demoT = 0; this.world.look = { season: [1, 0, 1, 2, 1, 3, 0, 1, 2][this.demoAge], weather: this.demoAge === 5 ? 'snow' : 'clear' }; this.world.tickSeason(0, g, true); document.documentElement.style.setProperty('--acc', AGES[this.demoAge].accent); },
};
const await_ = (p) => p, xy = (q, r) => ({ x: 3 * Math.sqrt(3) * (q + r / 2), z: 4.5 * r });
// A ready-made city for the title screen.
function showcase(age, seed, culture) {
  const g = Game.create({ seed, culture }), s = g.s; s.age = age; for (const t of TECHS) if (t.age <= age) s.techs[t.id] = 1; for (const k in s.res) s.res[k] = 1e12; s.tiles['0,0'].tier = age; s.walls = age; for (const k in s.terr) if (dist(...k.split(',').map(Number)) <= 3.5 + age * 0.45) s.owned[k] = 1;
  let R = 7; const rnd = () => (R = R * 16807 % 2147483647) / 2147483647; for (const t of Object.keys(BUILDINGS).filter((t) => t !== 'center' && g.unlocked(t))) for (let i = 0; i < (BUILDINGS[t].unique ? 1 : t === 'house' ? 6 + age : t === 'coal' && age > 6 ? 0 : 1); i++) { let b = null, v = -9; for (const k in s.owned) if (!g.whyNot(t, k)) { const o = g.siteBonus(t, k), e = o.prod + o.pop + o.amen + rnd() * 0.5 - dist(...k.split(',').map(Number)) * 0.12 - (s.terr[k] === 'forest' ? 0.5 : 0); if (e > v) { v = e; b = k; } } if (b) g.build(t, b); } s.owned = {}; for (const k in s.sites) if (s.sites[k] === 'ruins') delete s.sites[k]; g.dirty = true; return g;
}

// ---------- fingers, mouse, keys
let pressing = false; for (const [e, v] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) addEventListener(e, () => { if (v) pressing = true; else setTimeout(() => { pressing = false; }, 60); }, true);
const pts = new Map(); let moved = 0, pinch = null, downT = 0;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => { snd.startAudio(); canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (pts.size === 1) { moved = 0; downT = performance.now(); } else { moved = 99; pinch = null; } });
canvas.addEventListener('pointermove', (e) => {
  const p = pts.get(e.pointerId), w = app.world; if (!p) { if (app.placing && e.pointerType === 'mouse') w.hover(w.pick(e.clientX, e.clientY, true)); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved < (e.pointerType === 'touch' ? 9 : 5)) return; } p.x = e.clientX; p.y = e.clientY; if (app.mode !== 'play' || app.cinema || app.fight) return;
  if (w.walk) { w.walk.lx -= dx * 0.005; w.walk.ly += dy * 0.004; return; }
  app.ui.set('bubble', null); if (pts.size === 1) { if (p.b === 2 || p.b === 1 || e.shiftKey) { w.want.yaw -= dx * 0.006; w.want.pitch += dy * 0.004; } else w.pan(dx, dy); }
  else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; if (pinch) { w.zoom(pinch.d / d); let t = an - pinch.an; t = Math.atan2(Math.sin(t), Math.cos(t)); w.want.yaw += t; w.pan(mx - pinch.mx, my - pinch.my); } pinch = { d, an, mx, my }; }
});
const up = (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (e.type === 'pointerup' && p && pts.size === 0 && moved < 10 && p.b === 0 && performance.now() - downT < 700) app.tap(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (app.mode === 'play' && !app.cinema && !app.fight && !app.world.walk) app.world.zoom(Math.exp(Math.max(-90, Math.min(90, e.deltaY)) * 0.0022)); }, { passive: false });
for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());
const keys = new Set(); addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); keys.add(k); if (app.mode !== 'play' || app.cinema) return;
  if (k === 'escape') { if (app.photoOn) app.endPhoto(); else if (app.world.walk) app.act('strollEnd'); else if (app.fight) return; else if (app.placing) { app.stop(); app.ui.tray = false; app.ui.buildTray(); app.ui.hud(); } else if (app.ui.panel) { if ($('#panel [data-a=close]')) app.ui.close(); } else if (app.ui.tray) app.act('closeTray'); else app.unselect(); return; } if (app.ui.panel && !'btmc'.includes(k)) return; if (app.photoOn || app.world.walk || ['policy', 'event', 'battle', 'confirm', 'offer', 'trip', 'found', 'news', 'after'].includes(app.ui.panel) || app.fight) return;
  if (k === ' ') { e.preventDefault(); app.act('speed', '0'); } else if (k === '1' || k === '2' || k === '3') app.act('speed', { 1: '1', 2: '2', 3: '4' }[k]); else if (k === 'b') app.act('build'); else if (k === 't') app.act('tech'); else if (k === 'm') app.act('world'); else if (k === 'c') app.act('city');
}); addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); pts.clear(); pinch = null; });

// ---------- loop
let lastT = 0, uiT = 0, saveT = 0, fps = 0, fN = 0, fT = 0;
function loop(t) {
  requestAnimationFrame(loop); if (document.hidden) return; const dt = Math.min(0.1, (t - lastT) / 1000 || 0.016); lastT = t; step(dt);
  fN++; fT += dt; if (fT > 2.5) { fps = fN / fT; fN = fT = 0; if (!app.inSpace) app.world.adapt(fps); }
}
function step(dt) {
  const w = app.world, ui = app.ui; if (app.inSpace) { app.space.frame(dt); snd.tickMusic(); return; }
  if (app.fight) { w.daylight(0.38); app.bs.frame(dt); snd.tickMusic(); return; }
  if (app.mode === 'title') { app.demoT += dt; w.want.yaw += dt * 0.055; w.view.yaw = w.want.yaw; if (app.demoT > 13) { app.demoAge = (app.demoAge + 1) % 9; app.demo(); } w.frame(dt, app.demoG); snd.tickMusic(); return; }
  const g = app.g, sp = 26 * dt; let kx = 0, ky = 0; if (keys.has('a') || keys.has('arrowleft')) kx += 1; if (keys.has('d') || keys.has('arrowright')) kx -= 1; if (keys.has('w') || keys.has('arrowup')) ky += 1; if (keys.has('s') || keys.has('arrowdown')) ky -= 1; if ((kx || ky) && !app.cinema) w.pan(kx * sp * 34, ky * sp * 34); if (keys.has('q')) w.want.yaw += dt * 1.6; if (keys.has('e')) w.want.yaw -= dt * 1.6;
  const hold = app.paused || app.cinema || $('#moment') || ['policy', 'event', 'battle', 'confirm', 'menu', 'help', 'offer', 'trip', 'found', 'news', 'season', 'after'].includes(ui.panel) || app.photoOn; if (!hold) g.tick(dt * (g.s.raid?.phase === 'fight' ? Math.min(2, app.speed) : app.speed));
  if (g.s.raid?.phase === 'fight' && g.s.raid.shots?.length) snd.play('sword'); w.frame(dt, g); snd.tickMusic();
  uiT += dt; if (uiT > 0.25 && !app.cinema) { uiT = 0; ui.hud(); ui.tradeLive(); app.next(); app.badges(); if (ui.panel === 'folk' && ui.ftab === 'asks' && !pressing) ui.render(); if (app.sel && !ui.panel) for (const [r, v] of Object.entries(g.rates().per[app.sel] || {})) if (r !== 'use') { const n = $(`#sheet [data-per=${r}]`); if (n) { const x = '+' + fmt(v); if (n.textContent !== x) n.textContent = x; } } }
  saveT += dt; if (saveT > 25 && !app.cinema) { saveT = 0; sv.saveGame(g, app.slot); }
}
addEventListener('resize', () => app.world?.resize()); addEventListener('pagehide', () => { if (app.mode === 'play' && !document.hidden) sv.saveGame(app.g, app.slot, true); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { if (app.mode === 'play') sv.saveGame(app.g, app.slot, true); snd.suspendAudio(true); return; } lastT = performance.now(); snd.suspendAudio(false);
  if (app.mode === 'play' && !app.cinema && await sv.newerElsewhere(app.slot)) { const d = await sv.loadSlot(app.slot); if (d) { app.start(new Game(d)); app.ui.toast('Continued from your other device'); } }
});
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (app.mode === 'play') sv.saveGame(app.g, app.slot, true); location.reload(); });

(async () => {
  const ui = (app.ui = new UI(app)); ui.set('boot', 'Gathering firewood');
  try { await Promise.race([document.fonts.load('700 20px "Alegreya Sans"'), new Promise((r) => setTimeout(r, 1500))]); app.world = new World(canvas, sv.prefs.quality || (touch ? 'medium' : 'high')); } catch (e) { console.error(e); ui.set('boot', 'This browser cannot show 3D graphics (WebGL 2).<br>Try a recent Safari, Chrome, Edge or Firefox.'); return; }
  app.world.onSpace = (m) => app.showSpace(m); snd.setVolume(sv.prefs.music, sv.prefs.sfx); await app.titleScreen(); ui.set('boot', null); app.ready = true; requestAnimationFrame(loop);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && import.meta.env.PROD && !import.meta.env.VITE_SINGLE) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
window.__eto = app; window.__step = step; window.__showcase = showcase; void UNITS; void RIVALS; void gen; void I;
