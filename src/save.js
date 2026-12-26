// Saves live in this browser and, when the game server is running, on the server too, so every device continues the same city.
const KEY = 'eto.', dev = (() => { try { return (localStorage[KEY + 'dev'] ||= Math.random().toString(36).slice(2, 10)); } catch { return 'x'; } })();
export const prefs = (() => { const d = { quality: '', music: 0.5, sfx: 0.7, autoTrade: true, legacy: 0 }; try { return { ...d, ...JSON.parse(localStorage[KEY + 'prefs'] || '{}') }; } catch { return d; } })();
export const savePrefs = () => { try { localStorage[KEY + 'prefs'] = JSON.stringify(prefs); } catch { /* private mode */ } };
export let online = false; let last = 0, busy = false, queued = null;
const lget = (s) => { try { return JSON.parse(localStorage[KEY + 'slot' + s] || 'null'); } catch { return null; } };
async function api(path, o = {}) { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { const r = await fetch('api/' + path, { ...o, signal: c.signal }); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('http ' + r.status); online = true; return await r.json(); } catch (e) { if (o.method !== 'PUT') online = false; throw e; } finally { clearTimeout(t); } }
export async function listSlots() { const out = [0, 1, 2].map((s) => { const l = lget(s); return l ? { ...l.meta, slot: s, at: l.at, src: 'local' } : null; }); try { const r = await api('saves'); for (const m of r.saves) if (!out[m.slot] || m.at > out[m.slot].at) out[m.slot] = { ...m.meta, slot: m.slot, at: m.at, src: 'server' }; } catch { /* offline is fine */ } return out; }
export async function loadSlot(s) { const l = lget(s); let r = null; try { r = await api('saves/' + s); } catch { /* use local */ } const b = r && (!l || r.at > l.at) ? r : l; if (!b) return null; last = b.at; return JSON.parse(b.data); }
const pack = (g, slot) => ({ at: Date.now(), dev, slot, meta: { name: g.s.name, age: g.s.age, culture: g.s.culture, pop: Math.floor(g.s.pop), time: Math.round(g.s.time), won: g.s.won }, data: g.save() });
export function saveGame(g, slot, final) { const p = pack(g, slot), body = JSON.stringify(p); last = p.at; try { localStorage[KEY + 'slot' + slot] = body; } catch { /* full or private */ } if (location.protocol.startsWith('http')) { if (final) { try { fetch('api/saves/' + slot, { method: 'PUT', body, headers: { 'content-type': 'application/json' }, keepalive: body.length < 60000 }).catch(() => {}); } catch { /* closing */ } } else push(slot, body); } }
async function push(slot, body) { if (busy) { queued = [slot, body]; return; } busy = true; try { await api('saves/' + slot, { method: 'PUT', body, headers: { 'content-type': 'application/json' } }); } catch { /* try again at the next save */ } busy = false; if (queued) { const q = queued; queued = null; push(...q); } }
export async function deleteSlot(s) { try { delete localStorage[KEY + 'slot' + s]; } catch { /* ok */ } try { await api('saves/' + s, { method: 'DELETE' }); } catch { /* ok */ } }
// Did another device play on since our last save?
export async function newerElsewhere(slot) { if (!online) return false; try { const r = await api('saves'); const m = r.saves.find((x) => x.slot === slot); return !!m && m.dev !== dev && m.at > last + 500; } catch { return false; } }
export const localLast = () => last;
export const getVersion = () => api('version').catch(() => null);
