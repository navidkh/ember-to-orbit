import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AOPass } from './ao.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { kitMaterial, U } from './kit.js';
import { model, shape, FOLK, setCulture, boat, ship, rocket } from './models.js';
import { Terrain, SEA } from './terrain.js';
import { FX } from './fx.js';
import { toWorld, fromWorld, key, SIZE, corner, dist } from '../hex.js';
import { BUILDINGS, AGES, RIVALS } from '../data.js';
import { isLand } from '../sim.js';

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), kxy = (k) => { const [q, r] = k.split(',').map(Number); return toWorld(q, r); };
const FOLK_COL = [[0xb58f62, 0x9a6f47, 0xc9a26a], [0xe9dcc0, 0xb0563a, 0xd9a441], [0xf4eddc, 0xb0413e, 0xd8c08a], [0x7a4f3a, 0x5a7a4a, 0xa8483a, 0x4f5f8a], [0x8a3a4a, 0x2f4f7a, 0xc9a23f, 0x4a6a4a], [0x3a3d47, 0x5a4a42, 0x7a7f88, 0x8a4a3a], [0xd9594c, 0x4f9fb5, 0xf2c14e, 0xe9e9e4, 0x5a9e6f], [0x2f3f52, 0xe58b4a, 0xeef1f4, 0x6fb0e0, 0xf0a0b8], [0xf4f6ff, 0x8f8cff, 0x5fe8d8, 0xc9cfe0]];

export class World {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas; this.quality = quality;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: quality === 'low', powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0xbfe0ee, 120, 330);
    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 900); this.view = { x: 0, z: 0, d: 34, yaw: 0.5, pitch: 0.86 }; this.want = { ...this.view };
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8a7a55, 1.2); this.scene.add(this.hemi);
    this.mat = kitMaterial({ detail: true }); this.fadeMat = kitMaterial({ std: { transparent: true, opacity: 0.62 } }); this.char = kitMaterial({ std: { color: 0x4a4038 } });
    this.buildSky(); this.fx = new FX(this.scene); this.city = new THREE.Group(); this.scene.add(this.city); this.meshes = new Map(); this.overlay = new THREE.Group(); this.scene.add(this.overlay);
    this.time = 0; this.anims = []; this.shake = 0; this.quakeT = 0; this.setQuality(quality); this.envFromSky();
  }
  setQuality(q) {
    this.quality = q; const ul = q === 'ultra', hi = q === 'high' || ul, md = q === 'medium'; this.maxPR = hi ? 2 : md ? 1.5 : 1; this.sun.shadow.mapSize.setScalar(hi ? 3072 : md ? 2048 : 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.composer?.dispose(); this.composer = null;
    if (q !== 'low') { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: hi ? 4 : 2 }); if (ul) { rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); } this.composer = new EffectComposer(this.r, rt); this.pass = new RenderPass(this.scene, this.cam); this.composer.addPass(this.pass); if (ul) this.composer.addPass(new AOPass(this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 0.92); this.composer.addPass(this.bloom); const op = (this.op = new OutputPass()); op.uniforms.uTilt = { value: 0 }; op.uniforms.uPx = { value: new THREE.Vector2(0.001, 0.001) }; op.material.uniforms = op.uniforms; op.material.fragmentShader = op.material.fragmentShader.replace('void main() {', `uniform float uTilt; uniform vec2 uPx;\nvoid main() {`).replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
    float tl = uTilt * smoothstep(.1,.5,abs(vUv.y-.47)); if (tl > .01) { vec4 ac = gl_FragColor; for (int i=0;i<20;i++) { float a = float(i)*2.4, r = sqrt(float(i)/20.)*tl*13.; ac += min(texture2D(tDiffuse, vUv+vec2(cos(a),sin(a))*r*uPx), vec4(4.)); } gl_FragColor = ac/21.; }`).replace(/}\s*$/, `  float lm = dot(gl_FragColor.rgb, vec3(.3,.59,.11)); gl_FragColor.rgb = mix(vec3(lm), gl_FragColor.rgb, 1.14); gl_FragColor.rgb = mix(gl_FragColor.rgb, smoothstep(0.,1.,gl_FragColor.rgb), .22); float vg = length(vUv-.5); gl_FragColor.rgb *= 1.-.34*vg*vg;\n}`); this.composer.addPass(op); }
    if (this.terrain) { this.terrain.grass = this.grassFor(q); this.terrain.buildNature(); } this.pr = Math.min(this.maxPR, window.devicePixelRatio || 1); this.resize();
  }
  grassFor(q) { return { low: 4, medium: 12, high: 24, ultra: 40 }[q]; }
  resize() { const w = window.innerWidth, h = window.innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h); this.op.uniforms.uPx.value.set(1 / (w * 1), 1 / (h * 1)); } this.cam.aspect = w / h; this.cam.fov = w < h ? 42 : 32; this.cam.updateProjectionMatrix(); this.fx.mat.uniforms.uS.value = h * this.pr / (2 * Math.tan(this.cam.fov * Math.PI / 360)); }

  buildSky() {
    this.skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSun: { value: V3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: U.time };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 uTop,uHor,uSun,uSunCol; uniform float uNight,uTime; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
      void main(){ vec3 n=normalize(d); float t=pow(clamp(n.y,0.,1.),.55); vec3 c=mix(uHor,uTop,t); float s=max(dot(n,uSun),0.); c+=uSunCol*(pow(s,900.)*5.+pow(s,24.)*.28+pow(s,5.)*.12); vec3 g=floor(n*170.); float st=step(.9972,h(g)); c+=vec3(st)*uNight*smoothstep(.02,.3,n.y)*(.55+.45*sin(uTime*2.+h(g+1.)*40.)); gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), m); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    const cg = shape(FOLK.cloud); this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, emissive: 0x8fa4b8, emissiveIntensity: 0.35 });
    this.clouds = Array.from({ length: 13 }, (_, i) => { const c = new THREE.Mesh(cg, this.cloudMat); const a = i * 2.4, r = 40 + (i * 37) % 95; c.position.set(Math.cos(a) * r, 30 + (i * 7) % 12, Math.sin(a) * r); c.scale.setScalar(1.7 + (i % 4) * 0.7); c.rotation.y = i; this.scene.add(c); return c; });
  }
  envFromSky() { const pm = new THREE.PMREMGenerator(this.r), sc = new THREE.Scene(); this.daylight(0.42); sc.add(this.sky.clone()); const g = new THREE.Mesh(new THREE.SphereGeometry(500, 16, 8, 0, 6.3, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a7a62, side: THREE.BackSide })); sc.add(g); const t = pm.fromScene(sc, 0.02, 1, 900); this.scene.environment = t.texture; this.scene.environmentIntensity = 0.35; pm.dispose(); }
  // clock 0..1: 0.25 sunrise, 0.5 noon, 0.75 sunset. Nights are short and bright enough to play in.
  daylight(clock) {
    const a = (clock - 0.25) * Math.PI * 2, el = Math.sin(a), day = sm(el, -0.12, 0.28), dusk = Math.max(0, 1 - Math.abs(el - 0.04) / 0.3), night = 1 - sm(el, -0.22, 0.12);
    const dir = day > 0.02 ? V3(Math.cos(a) * 0.85, Math.max(0.24, el * 0.95), 0.42) : V3(-0.5, 0.8, 0.35); dir.normalize();
    const C = (x) => new THREE.Color(x); this.sun.color.copy(C(0x9fb8ff)).lerp(C(0xfff1d8), day).lerp(C(0xff9a55), dusk * 0.62 * day); this.sun.intensity = lerp(1.0, 3.3, day);
    this.hemi.color.copy(C(0x5b78b8)).lerp(C(0xcfe6ff), day); this.hemi.groundColor.copy(C(0x2a2f45)).lerp(C(0x9a8a62), day); this.hemi.intensity = lerp(1.45, lerp(1.35, 0.72, sm(el, 0.2, 0.75)), day);
    const top = C(0x0b1636).lerp(C(0x3f8fd0), day).lerp(C(0x4a5fa0), dusk * 0.5), hor = C(0x24365f).lerp(C(0xcdeaf2), day).lerp(C(0xffb27a), dusk * 0.72);
    this.skyU.uTop.value.copy(top); this.skyU.uHor.value.copy(hor); this.skyU.uSun.value.copy(day > 0.02 ? V3(Math.cos(a) * 0.85, el, 0.42).normalize() : dir); this.skyU.uSunCol.value.copy(this.sun.color).multiplyScalar(0.3 + day * 0.7); this.skyU.uNight.value = night; this.scene.fog.color.copy(hor);
    this.sunDir = dir; const gl = this.gloom || 0; this.sun.intensity *= 1 - gl * 0.62; this.hemi.intensity *= 1 - gl * 0.12; this.sun.intensity += (this.flash || 0) * 3; hor.lerp(C(0x8d9aa6).multiplyScalar(0.25 + day * 0.75), gl * 0.75); top.lerp(C(0x5f6f80).multiplyScalar(0.2 + day * 0.8), gl * 0.75); this.skyU.uTop.value.copy(top); this.skyU.uHor.value.copy(hor); this.scene.fog.color.copy(hor); U.day.value = day * (1 - gl * 0.5); this.day = day; U.night.value = Math.max(night, 1 - sm(el, 0.12, 0.45), gl * 0.55); this.scene.environmentIntensity = lerp(0.12, 0.38, day); this.cloudMat.color.copy(C(0x56658a)).lerp(C(0xffffff), day).lerp(C(0xffc9a0), dusk * 0.5); this.cloudMat.emissiveIntensity = 0.12 + day * 0.35; this.fx.mat.uniforms.uDay.value = 0.35 + day * 0.65;
    this.terrain?.tick(this.time, this.skyU.uSun.value, this.sun.color.clone().multiplyScalar(0.25 + day), hor.clone().lerp(top, 0.4), lerp(0.22, 1, day) * (1 - gl * 0.45));
  }

  // ---------- city
  load(game) {
    this.g = game; const s = game.s; setCulture(s.culture); if (this.terrain) this.terrain.setup(s); else { this.terrain = new Terrain(this.scene, s); this.terrain.grass = this.grassFor(this.quality); this.terrain.buildNature(); }
    for (const m of this.meshes.values()) this.city.remove(m.obj); this.meshes.clear(); for (const k in s.tiles) this.place(k); this.terrain.borderMat.uniforms.uCol.value.set(AGES[s.age].accent); this.buildLife(); this.buildWild(); this.clearBattle(); this.tickSeason(0, game, true);
  }
  place(k, anim) {
    this.remove(k); const t = this.g.s.tiles[k]; if (!t) return; const w = kxy(k), h = Math.abs(Math.imul(w.x * 13 | 0, 7) + (w.z * 31 | 0)), m = model(t.type, t.tier, t.type === 'house' ? h % 3 : 0), obj = new THREE.Group();
    obj.position.set(w.x, 0, w.z); if (BUILDINGS[t.type].place[0] === 'water') obj.rotation.y = this.shoreAngle(k); else if (!BUILDINGS[t.type].wonder && !['center', 'farm', 'mine'].includes(t.type)) obj.rotation.y = (h % 6) * Math.PI / 3;
    const mesh = new THREE.Mesh(m.geo, t.dmg ? this.char : this.mat); mesh.castShadow = mesh.receiveShadow = true; obj.add(mesh); mesh.userData.k = k; const spin = [];
    for (const p of m.parts) { const q = new THREE.Mesh(p.geo, t.dmg ? this.char : this.mat); q.castShadow = true; const piv = new THREE.Group(); piv.position.copy(p.pos); piv.rotation.y = -p.rot; piv.scale.setScalar(p.scale); piv.add(q); obj.add(piv); spin.push([q, p, h % 10]); }
    obj.updateMatrixWorld(true); this.city.add(obj); const toW = ([p, s]) => [p.clone().applyAxisAngle(V3(0, 1, 0), obj.rotation.y).add(obj.position), s];
    this.meshes.set(k, { obj, mesh, spin, smoke: m.smoke.map(toW), fire: t.dmg ? [[V3(w.x - 0.5, 0.8, w.z), 1.3], [V3(w.x + 0.7, 0.5, w.z + 0.5), 1]] : m.fire.map(toW), h: m.geo.boundingBox.max.y, dmg: t.dmg });
    if (anim) { obj.scale.setScalar(0.01); this.anims.push({ t: 0, d: 0.65, f: (x) => { const e = x === 1 ? 1 : 1 + Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * 2.09) * (x > 0 ? 1 : 0); obj.scale.set(clamp(e * (2 - Math.min(1, x * 3)), 0.01, 1.25), Math.max(0.01, e), clamp(e * (2 - Math.min(1, x * 3)), 0.01, 1.25)); if (x === 1) obj.scale.setScalar(1); } }); }
  }
  shoreAngle(k) { const [q, r] = k.split(',').map(Number), nb = this.g.neighbours(k); let x = 0, z = 0; const o = toWorld(q, r); for (const n of nb) if (isLand(this.g.s.terr[n])) { const w = kxy(n); x += w.x - o.x; z += w.z - o.z; } return Math.atan2(-x, -z); }
  remove(k) { const m = this.meshes.get(k); if (m) { this.city.remove(m.obj); this.meshes.delete(k); } }
  onEvent(type, d) {
    const at = d.k ? kxy(d.k) : null, G = this.g;
    if (type === 'build') { this.place(d.k, true); this.terrain.updateRoads(); this.terrain.buildNature(); this.buildLife(); this.fx.dust(at.x, at.z); if (BUILDINGS[d.type].wonder) this.celebrate(at, 5); }
    else if (type === 'upgrade') { this.place(d.k, true); this.fx.sparkle(at.x, at.z); }
    else if (type === 'demolish') { this.remove(d.k); if (!d.quiet) this.fx.dust(at.x, at.z, 2, [0.6, 0.56, 0.5]); this.terrain.updateRoads(); this.terrain.buildNature(); this.buildLife(); }
    else if (type === 'cleared') this.terrain.recolor(d.k);
    else if (type === 'ruins') { this.terrain.buildSites(); this.terrain.buildNature(); this.fx.dust(at.x, at.z); this.fx.sparkle(at.x, at.z, [1, 0.85, 0.4], 60, 3); } else if (type === 'natural') { this.fx.sparkle(at.x, at.z, [0.6, 1, 0.7], 80, 5); this.focusTile(d.k, 24); } else if (type === 'perfect') this.fx.sparkle(at.x, at.z, [0.6, 1, 0.5], 40, 3); else if (type === 'quarter') { this.fx.sparkle(at.x, at.z, [1, 0.8, 0.5], 60, 4); this.celebrate(at, 3); } else if (type === 'bolt') this.bolt(d.k);
    else if (type === 'claim') { this.terrain.updateTerritory(); this.fx.sparkle(at.x, at.z, new THREE.Color(AGES[G.s.age].accent).toArray(), 26, 0.6); }
    else if (type === 'age') { this.buildWild(); this.place('0,0', true); this.terrain.updateRoads(); this.terrain.borderMat.uniforms.uCol.value.set(AGES[d.age].accent); this.buildLife(); this.celebrate({ x: 0, z: 0 }, 14); this.focus(0, 0, 30); }
    else if (type === 'damaged') { this.place(d.k); this.fx.boom(at.x, 1, at.z, 1.4); this.shake = 0.35; }
    else if (type === 'launch') this.launch(d.m);
    else if (type === 'raidWarn') this.raidShips(d); else if (type === 'raidOver') this.clearBattle(d.paid);
  }
  celebrate(p, n) { const cs = [[1, 0.6, 0.25], [0.4, 0.8, 1], [1, 0.45, 0.6], [0.6, 1, 0.5], [1, 0.9, 0.5]]; for (let i = 0; i < n; i++) this.anims.push({ t: -i * 0.28, d: 0.01, f: (x) => { if (x === 1) this.fx.burst(p.x + (Math.random() - 0.5) * 13, 7 + Math.random() * 5, p.z + (Math.random() - 0.5) * 13, cs[i % 5]); } }); }

  // ---------- citizens, traffic, birds, ships
  buildLife() {
    const age = this.g.s.age, S = this.scene; if (this.life && this.life.age !== age) { this.life.all.forEach((m) => { S.remove(m); m.dispose?.(); }); this.life = null; }
    if (!this.life) {
      const inst = (g, n, sh) => { const m = new THREE.InstancedMesh(g, this.mat, n); m.castShadow = sh; m.frustumCulled = false; m.count = 0; S.add(m); return m; }; const L = (this.life = { age, all: [], walk: [], cars: [] });
      L.pm = inst(shape(FOLK.person), 130, true); L.cm = inst(shape(FOLK.vehicle, age), 60, true); L.birds = inst(shape(FOLK.bird), 12, false); L.birds.count = age > 6 ? 5 : 9; const wing = shape((k) => k.box(0.17, 0, 0, 0.34, 0.025, 0.15, 0xffffff)); L.wing = inst(wing, 24, false); L.wing.count = L.birds.count * 2; L.all.push(L.pm, L.cm, L.birds, L.wing);
      L.ships = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(shape(i % 2 && age > 1 ? ship : boat, age), this.mat); m.scale.setScalar(1.4); m.castShadow = true; m.userData = { a: i * 1.257, sp: (0.011 + i * 0.0016) * (i % 2 ? 1 : -1), r: 0 }; S.add(m); L.all.push(m); return m; });
      if (age >= 6) L.planes = Array.from({ length: 2 }, (_, i) => { const m = new THREE.Mesh(shape(FOLK.plane, age), this.mat); m.scale.setScalar(0.95); m.userData = { t: i * 0.5, a: i * 2 }; S.add(m); L.all.push(m); return m; });
    }
    const L = this.life, gr = this.terrain.graph, nodes = this.terrain.nodes, pick = () => nodes[Math.floor(Math.random() * nodes.length)], ok = (w) => gr.has(w.a) && gr.has(w.b); L.walk = L.walk.filter(ok); L.cars = L.cars.filter(ok); if (!nodes.length) return; const cols = FOLK_COL[age];
    const nW = Math.min(130, Math.round(8 + nodes.length * 0.7)), nC = age < 1 ? 0 : Math.min(60, Math.round(nodes.length * (age < 5 ? 0.09 : 0.26)));
    const add = (l, n) => { while (l.length < n) { const a = pick(), to = gr.get(a).to; l.push({ a, b: to[Math.floor(Math.random() * to.length)], t: Math.random(), sp: 0.75 + Math.random() * 0.5, off: Math.random(), ph: Math.random() * 6, c: cols[l.length % cols.length] }); } l.length = Math.min(l.length, n); }; add(L.walk, nW); add(L.cars, nC); const c = new THREE.Color();
    L.walk.forEach((w, i) => L.pm.setColorAt(i, c.set(w.c))); if (L.pm.instanceColor) L.pm.instanceColor.needsUpdate = true; const cc = age < 5 ? [0xffffff] : [0xd9594c, 0xf5f5f2, 0x4f7fb5, 0xf2c14e, 0x3a3f45, 0x7fae8b]; L.cars.forEach((w, i) => L.cm.setColorAt(i, c.set(cc[i % cc.length]))); if (L.cm.instanceColor) L.cm.instanceColor.needsUpdate = true;
  }
  tickLife(dt) {
    const L = this.life; if (!L) return; const gr = this.terrain.graph, m4 = this._m4 ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), p = this._p ||= V3(), s1 = this._s1 ||= V3(1, 1, 1), up = this._up ||= V3(0, 1, 0), T = this.time;
    const go = (l, mesh, speed, car) => { mesh.count = l.length; l.forEach((w, i) => { let A = gr.get(w.a), B = gr.get(w.b); if (!A || !B) return; w.t += dt * speed * w.sp / SIZE; if (w.t >= 1) { w.t = 0; const o = B.to.filter((x) => x !== w.a); const n = o.length ? o[Math.floor(Math.random() * o.length)] : w.a; w.a = w.b; w.b = n; A = gr.get(w.a); B = gr.get(w.b); }
      const dx = (B.x - A.x) / SIZE, dz = (B.z - A.z) / SIZE, off = car ? 0.15 : (this.life.age >= 5 ? 0.42 : 0.05 + w.off * 0.2), tt = 0.06 + w.t * 0.88; p.set(A.x + (B.x - A.x) * tt - dz * off, 0.055 + (car ? 0 : Math.abs(Math.sin(T * 7 * w.sp + w.ph)) * 0.035), A.z + (B.z - A.z) * tt + dx * off); const an = Math.atan2(dx, dz); w.an = w.an == null ? an : w.an + Math.atan2(Math.sin(an - w.an), Math.cos(an - w.an)) * Math.min(1, dt * 8); q.setFromAxisAngle(up, w.an); mesh.setMatrixAt(i, m4.compose(p, q, s1)); }); mesh.instanceMatrix.needsUpdate = true; };
    go(L.walk, L.pm, 0.55, false); go(L.cars, L.cm, L.age < 5 ? 0.7 : 1.7, true);
    const n = L.birds.count, e = this._e ||= new THREE.Euler(); for (let i = 0; i < n; i++) { const a = T * 0.11 + 2, R = 24, row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, bx = Math.cos(a) * R, bz = Math.sin(a) * R, h = Math.atan2(-Math.sin(a), Math.cos(a)), lx = sd * row * 0.75, lz = -row * 0.7; p.set(bx + Math.cos(h) * lx + Math.sin(h) * lz, 11 + Math.sin(T * 0.7 + i) * 0.3, bz - Math.sin(h) * lx + Math.cos(h) * lz); q.setFromAxisAngle(up, h); L.birds.setMatrixAt(i, m4.compose(p, q, s1)); const fl = Math.sin(T * 8 + i * 0.6) * 0.6; for (const w of [0, 1]) { e.set(0, h + (w ? Math.PI : 0), fl * 1, 'YXZ'); q.setFromEuler(e); L.wing.setMatrixAt(i * 2 + w, m4.compose(p, q, s1)); } } L.birds.instanceMatrix.needsUpdate = L.wing.instanceMatrix.needsUpdate = true;
    for (const b of L.ships) { const u = b.userData; u.a += u.sp * dt * 1.6; const r = this.seaRadius(u.a); u.r = u.r ? lerp(u.r, r, Math.min(1, dt * 0.35)) : r; b.position.set(Math.cos(u.a) * u.r, SEA - 0.1 + Math.sin(T * 1.3 + u.a * 9) * 0.05, Math.sin(u.a) * u.r); b.rotation.set(Math.sin(T * 0.9 + u.a) * 0.03, -u.a + (u.sp > 0 ? 0 : Math.PI), Math.sin(T * 1.1 + u.a) * 0.04); if (Math.random() < dt * 3) this.fx.emit(b.position.x, SEA + 0.03, b.position.z, { life: 1.7, s0: 0.35, s1: 1.1, a: 0.24 }); }
    for (const b of L.planes || []) { const u = b.userData; u.t += dt * 0.028; if (u.t > 1) { u.t = 0; u.a = Math.random() * 6; } const x = lerp(-140, 140, u.t); b.position.set(Math.cos(u.a) * x + Math.sin(u.a) * 14, 15, Math.sin(u.a) * x - Math.cos(u.a) * 14); b.rotation.y = Math.atan2(Math.cos(u.a), Math.sin(u.a)); b.visible = b.position.distanceTo(this.cam.position) > 30; if (b.visible && Math.random() < dt * 9) this.fx.emit(b.position.x, 15, b.position.z, { life: 3, s0: 0.3, s1: 0.9, a: 0.3 }); }
  }
  seaRadius(a) { const c = (this._sea ||= {}), i = Math.round(((a % 6.2832) + 6.2832) % 6.2832 * 10) % 63; if (c.seed !== this.g.s.seed) { this._sea = { seed: this.g.s.seed }; return this.seaRadius(a); } if (c[i]) return c[i]; let r = 80; for (; r > 34; r -= 1.5) { const ang = i / 10; let land = false; for (const o of [-0.1, 0, 0.1]) { const [q, rr] = fromWorld(Math.cos(ang + o) * r, Math.sin(ang + o) * r); if (isLand(this.g.s.terr[key(q, rr)])) land = true; } if (land) break; } return (c[i] = r + 6); }

  // ---------- placing buildings
  showPlacement(type) {
    this.clearPlacement(); this.placing = type; if (!type) return; const g = this.g, valid = [], isMove = type.move; const ty = isMove ? g.s.tiles[type.move].type : type;
    for (const k in g.s.owned) if (isMove ? (!g.s.tiles[k] && BUILDINGS[ty].place.includes(g.s.terr[k])) : !g.whyNot(ty, k)) { const b = g.siteBonus(ty, k); valid.push([k, b.prod + b.pop + b.amen]); }
    const max = Math.max(0.01, ...valid.map((v) => v[1])); const im = new THREE.InstancedMesh(this._hexG ||= (() => { const gg = new THREE.CylinderGeometry(SIZE * 0.93, SIZE * 0.93, 0.06, 6); return gg; })(), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), Math.max(1, valid.length)); im.count = valid.length; const m = new THREE.Matrix4(), c = new THREE.Color();
    this.labels = [];
    valid.forEach(([k, b], i) => { const w = kxy(k), y = g.s.terr[k] === 'water' ? SEA + 0.12 : 0.1; im.setMatrixAt(i, m.makeTranslation(w.x, y, w.z)); im.setColorAt(i, c.setRGB(0.13, 0.12, 0.07).lerp(new THREE.Color(0.06, 0.42, 0.1), clamp(b / max, 0, 1)).multiplyScalar(0.45 + this.day * 0.55)); if (Math.abs(b) >= 0.01) { const s = this.label((b > 0 ? '+' : '') + Math.round(b * 100) + '%', b >= max - 0.001 && b > 0 ? '#b8ff9a' : b < 0 ? '#ff9a8a' : '#ffffff'); s.position.set(w.x, y + (g.s.terr[k] === 'mountain' ? 3.9 : g.s.terr[k] === 'forest' ? 1.9 : 1), w.z); this.overlay.add(s); } });
    im.renderOrder = 3; this.overlay.add(im); this.valid = new Set(valid.map((v) => v[0])); return valid.length;
  }
  label(text, col) { const id = text + col, c = (this._lab ||= {}); if (!c[id]) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 56; const x = cv.getContext('2d'); x.font = '700 36px "Alegreya Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 8; x.strokeStyle = 'rgba(20,18,14,.8)'; x.lineJoin = 'round'; x.strokeText(text, 64, 29); x.fillStyle = col; x.fillText(text, 64, 29); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; c[id] = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false }); } const s = new THREE.Sprite(c[id]); s.scale.set(2.3, 1, 1); s.renderOrder = 8; return s; }
  clearPlacement() { this.placing = null; this.valid = null; while (this.overlay.children.length) { const c = this.overlay.children.pop(); c.parent = null; if (c.isInstancedMesh) { c.material.dispose(); c.dispose(); } } this.ghost = null; this.sel = null; }
  hover(k) { if (!this.placing || this.placing.move) return; if (this.ghost?.userData.k === k) return; if (this.ghost) this.overlay.remove(this.ghost); this.ghost = null; if (!k || !this.valid?.has(k)) return; const m = model(this.placing, this.g.maxTier(this.placing), 0), o = new THREE.Mesh(m.geo, this.fadeMat), w = kxy(k); o.position.set(w.x, 0, w.z); if (BUILDINGS[this.placing].place[0] === 'water') o.rotation.y = this.shoreAngle(k); o.userData.k = k; this.ghost = o; this.overlay.add(o); }
  select(k, col = 0xffffff) { if (this.sel) this.overlay.remove(this.sel); this.sel = null; if (!k) return; const w = kxy(k), g = this._selG ||= new THREE.RingGeometry(SIZE * 0.84, SIZE * 0.97, 6, 1).rotateZ(Math.PI / 6).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthWrite: false })); m.position.set(w.x, isLand(this.g.s.terr[k]) ? 0.14 : SEA + 0.12, w.z); m.renderOrder = 4; this.sel = m; this.overlay.add(m); }
  pick(cx, cy, ground) {
    const n = new THREE.Vector2(cx / window.innerWidth * 2 - 1, -(cy / window.innerHeight) * 2 + 1), rc = this._rc ||= new THREE.Raycaster(); rc.setFromCamera(n, this.cam);
    if (!ground) { const h = rc.intersectObjects([...this.meshes.values()].map((m) => m.mesh), false)[0]; if (h) return h.object.userData.k; }
    const t = -rc.ray.origin.y / rc.ray.direction.y; if (t < 0) return null; const p = rc.ray.at(t, V3()), [q, r] = fromWorld(p.x, p.z), k = key(q, r); return this.g.s.terr[k] ? k : null;
  }
  project(k, h = 0) { const w = kxy(k), v = V3(w.x, h, w.z).project(this.cam); return { x: (v.x + 1) / 2 * window.innerWidth, y: (1 - v.y) / 2 * window.innerHeight, ok: v.z < 1 }; }

  // ---------- camera
  focus(x, z, d) { this.want.x = x; this.want.z = z; if (d) this.want.d = d; }
  focusTile(k, d) { const w = kxy(k); this.focus(w.x, w.z, d); }
  pan(dx, dy) { const v = this.want, f = v.d * 0.00118 * (this.cam.fov / 32) * (900 / window.innerHeight) , c = Math.cos(v.yaw), s = Math.sin(v.yaw); v.x -= (dx * c + dy * 1.25 * s) * f; v.z -= (-dx * s + dy * 1.25 * c) * f; const R = Math.hypot(v.x, v.z); if (R > 62) { v.x *= 62 / R; v.z *= 62 / R; } this.follow = null; }
  zoom(f) { this.want.d = clamp(this.want.d * f, 11, 120); }
  tickCam(dt) {
    const v = this.view, w = this.want, k = 1 - Math.exp(-dt * 9); for (const a of ['x', 'z', 'd', 'yaw', 'pitch']) v[a] += (w[a] - v[a]) * k; const p = clamp(w.pitch, 0.3, 1.35); w.pitch = p; const pt = v.pitch * lerp(0.86, 1.08, sm(v.d, 14, 80)), h = Math.sin(pt) * v.d, g = Math.cos(pt) * v.d, ty = this.lookY || 0;
    const sh = this.shake > 0 ? this.shake : 0; this.shake = Math.max(0, this.shake - dt * 0.9); this.cam.position.set(v.x + Math.sin(v.yaw) * g + (Math.random() - 0.5) * sh, h + ty * 0.6, v.z + Math.cos(v.yaw) * g + (Math.random() - 0.5) * sh); this.cam.lookAt(v.x, 0.6 + ty, v.z);
    const S = clamp(v.d * 0.95, 20, 72), c = this.sun.shadow.camera; if (Math.abs((c.right || 0) - S) > 1.5) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = 260; c.updateProjectionMatrix(); } const tx = S * 2 / this.sun.shadow.mapSize.x, sx = Math.round(v.x / tx) * tx, sz = Math.round(v.z / tx) * tx; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx, 0, sz).addScaledVector(this.sunDir, 120); this.scene.fog.near = 60 + v.d * 1.3; this.scene.fog.far = 230 + v.d * 2.4; this.sky.position.copy(this.cam.position);
  }

  // ---------- battles
  raidShips(raid) { this.clearBattle(); const w = kxy(raid.k), land = this.g.neighbours(raid.k).map((n) => [n, isLand(this.g.s.terr[n])]).find((x) => x[1]), l = land ? kxy(land[0]) : { x: 0, z: 0 }, a = Math.atan2(l.x - w.x, l.z - w.z); this.rs = [-1, 0, 1].map((i) => { const m = new THREE.Mesh(shape(ship, Math.max(1, this.g.s.age)), this.mat); m.scale.setScalar(1.5); m.rotation.y = a; const ox = Math.cos(a) * i * 2.7, oz = -Math.sin(a) * i * 2.7; m.userData = { x: w.x + ox, z: w.z + oz, a, t: 0 }; m.castShadow = true; this.scene.add(m); return m; }); }
  clearBattle(leave) { for (const m of this.rs || []) this.scene.remove(m); this.rs = null; void leave; for (const m of this.troops || []) { this.scene.remove(m); m.dispose(); } this.troops = null; }
  tickBattle(dt) {
    for (const m of this.rs || []) { const u = m.userData; u.t = Math.min(1, u.t + dt / 14); const b = (1 - u.t) * (1 - u.t) * 46; m.position.set(u.x - Math.sin(u.a) * b, SEA - 0.05 + Math.sin(this.time * 1.7 + u.x) * 0.05, u.z - Math.cos(u.a) * b); }
    const raid = this.g.s.raid; if (raid?.phase !== 'fight') { if (this.troops) this.clearBattle(); return; }
    if (!this.troops) { const col = RIVALS.find((r) => r.id === raid.from)?.color || '#3a3030', own = new THREE.Color(this.cultureColor || 0x2a9d9a); this.troops = []; for (let i = 0; i < 6; i++) { const m = new THREE.InstancedMesh(shape(FOLK.soldier, i < 3 ? this.g.s.armyTier : this.g.s.age, i % 3), this.mat, 60); m.castShadow = true; m.frustumCulled = false; const c = i < 3 ? own : new THREE.Color(col); for (let j = 0; j < 60; j++) m.setColorAt(j, c); this.scene.add(m); this.troops.push(m); } }
    const n = [0, 0, 0, 0, 0, 0], m4 = this._m4, q = this._q, p = this._p, s1 = this._s1; for (const a of raid.agents) { if (a.hp <= 0) { if (!a.gone) { a.gone = 1; for (let i = 0; i < 6; i++) this.fx.emit(a.x, 0.4, a.z, { vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: (Math.random() - 0.5) * 2, g: -3, life: 0.6, s0: 0.3, s1: 0.5, a: 0.5, c: [0.75, 0.7, 0.62] }); } continue; } const i = (a.side ? 3 : 0) + a.kind; if (n[i] >= 60) continue; p.set(a.x, 0.06 + (a.moving ? Math.abs(Math.sin(this.time * 11 + a.id)) * 0.07 : 0), a.z); q.setFromAxisAngle(this._up, (a.face || 0)); s1.setScalar(1.45 + (a.hit > 0 ? 0.12 : 0)); this.troops[i].setMatrixAt(n[i]++, m4.compose(p, q, s1)); } s1.setScalar(1); this.troops.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
    for (const [x, z, X, Z, t] of raid.shots.splice(0)) { const y0 = t === 2 ? 2.6 : 0.6, d = Math.hypot(X - x, Z - z), T = d / 22, hot = this.g.s.age >= 4, c = this.g.s.age >= 7 ? [0.5, 0.8, 1] : hot ? [1, 0.75, 0.35] : [0.9, 0.85, 0.7]; for (let i = 0; i < 4; i++) this.fx.emit(x, y0, z, { vx: (X - x) / T * (1 - i * 0.04), vz: (Z - z) / T * (1 - i * 0.04), vy: (0.4 - y0) / T + (hot ? 0 : 3 * T), g: hot ? 0 : -6, life: T, s0: 0.16, s1: 0.1, a: 1, add: hot ? 1 : 0, c }); if (t === 2 || hot) this.anims.push({ t: -T, d: 0.01, f: (e) => { if (e === 1) this.fx.boom(X, 0.4, Z, t === 2 ? 0.6 : 0.3); } }); }
  }

  // ---------- seasons, weather, wildlife
  tickSeason(dt, g, snap) {
    const o = this.look, q = o?.season ?? g.season(), p = o?.season != null ? 0.5 : g.seasonPart(), w = o?.weather ?? g.s.weather.type, to = { snow: q === 3 ? sm(p, 0, 0.16) : q === 0 ? 1 - sm(p, 0, 0.12) : 0, autumn: q === 2 ? sm(p, 0, 0.3) : q === 3 ? 1 : q === 0 ? 1 - sm(p, 0, 0.2) : 0, wet: w === 'rain' || w === 'storm' ? 1 : 0 };
    const k = snap ? 1 : Math.min(1, dt * 0.8); for (const a in to) U[a].value += (to[a] - U[a].value) * (a === 'wet' && !to.wet ? k * 0.35 : k); this.gloom = (this.gloom || 0) + ((w === 'storm' ? 1 : w === 'rain' ? 0.62 : w === 'snow' ? 0.35 : 0) - (this.gloom || 0)) * k; this.terrain.rain = U.wet.value * (to.wet ? 1 : 0);
    const kind = w === 'rain' || w === 'storm' ? 'rain' : w === 'snow' ? 'snow' : q === 2 ? 'leaf' : q === 0 ? 'petal' : null, fly = q === 1 && this.day < 0.35; this.precip(fly && !to.wet ? 'fly' : kind, w === 'storm' ? 1 : 0.65);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 3.2);
  }
  precip(kind, amount) {
    if (!this.pp) { const n = 2600, a = new Float32Array(n * 3), r = new Float32Array(n); for (let i = 0; i < n; i++) { a.set([Math.random(), Math.random(), Math.random()], i * 3); r[i] = Math.random(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('rn', new THREE.BufferAttribute(r, 1));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.time, uC: { value: V3() }, uB: { value: 50 }, uK: { value: 0 }, uS: { value: 600 }, uDay: U.day }, vertexShader: `attribute float rn; varying float vR; varying float vA; uniform float uT, uB, uK, uS; uniform vec3 uC;
        void main(){ vR=rn; vec3 p=position; float sp = uK<.5 ? .9+rn*.25 : uK<1.5 ? .07+rn*.04 : .035+rn*.03; if (uK>3.5) sp=0.; float h = uK<.5?26.:uK<1.5?22.:uK<3.5?12.:3.5; p.y = fract(p.y - uT*sp); vec2 dr = uK<.5 ? vec2(.05,.02)*uT : vec2(.012,.006)*uT; vec2 xz = fract(p.xz + dr - uC.xz/uB)-.5; vec3 w = vec3(uC.x + xz.x*uB, p.y*h, uC.z + xz.y*uB);
        if (uK>.5) { w.x += sin(uT*(.7+rn)+rn*40.)*.6; w.z += cos(uT*(.6+rn)+rn*70.)*.6; } if (uK>3.5) w.y = .3 + p.y*2.6 + sin(uT*.8+rn*50.)*.4; vA = smoothstep(.5,.4,max(abs(xz.x),abs(xz.y))); if (uK>3.5) vA *= pow(max(0.,sin(uT*(1.2+rn)+rn*60.)),3.);
        vec4 m = modelViewMatrix*vec4(w,1.); gl_Position=projectionMatrix*m; float s = uK<.5 ? .85 : uK<1.5 ? .15+rn*.12 : uK<2.5 ? .2+rn*.12 : uK<3.5 ? .1+rn*.06 : .26; gl_PointSize = min(60., s*uS/-m.z); }`,
        fragmentShader: `varying float vR, vA; uniform float uK, uDay, uT; void main(){ vec2 p=gl_PointCoord-.5; float l=.3+.7*uDay; if (uK<.5) { float a = smoothstep(.045,.0,abs(p.x+p.y*.06))*smoothstep(.5,.2,abs(p.y)); gl_FragColor=vec4(vec3(.8,.88,.96)*l, a*.42*vA); } else if (uK<1.5) gl_FragColor=vec4(vec3(l), smoothstep(.5,.2,length(p))*.9*vA); else if (uK<3.5) { float a=uT*2.*(vR-.5)+vR*9.; p=mat2(cos(a),-sin(a),sin(a),cos(a))*p; p.y*=1.9; vec3 c = uK<2.5 ? mix(vec3(.8,.32,.08),vec3(.92,.66,.16),fract(vR*7.)) : mix(vec3(1.,.78,.86),vec3(1.),fract(vR*5.)); gl_FragColor=vec4(c*l, smoothstep(.42,.34,length(p))*vA); } else gl_FragColor=vec4(vec3(1.,.95,.45)*1.6, smoothstep(.5,.0,length(p))*vA); if (gl_FragColor.a<.01) discard; }` });
      this.pp = new THREE.Points(g, m); this.pp.frustumCulled = false; this.pp.renderOrder = 6; this.scene.add(this.pp); }
    const u = this.pp.material.uniforms, k = { rain: 0, snow: 1, leaf: 2, petal: 3, fly: 4 }[kind], n = { rain: 2600, snow: 2300, leaf: 110, petal: 80, fly: 260 }[kind] || 0; this.pn = (this.pn || 0); if (this.pk !== kind) { this.pn -= 45; if (this.pn <= 0) { this.pk = kind; this.pn = 0; } } else this.pn = Math.min(n * (kind === 'rain' || kind === 'snow' ? amount : 1), this.pn + 14); this.pp.visible = this.pn > 1; this.pp.geometry.setDrawRange(0, Math.max(0, Math.floor(this.pn))); u.uK.value = { rain: 0, snow: 1, leaf: 2, petal: 3, fly: 4 }[this.pk] ?? 0; void k; u.uC.value.set(this.view.x, 0, this.view.z); u.uB.value = clamp(this.view.d * 1.6, 34, 110); u.uS.value = this.fx.mat.uniforms.uS.value;
  }
  bolt(k) {
    const w = k ? kxy(k) : { x: this.view.x + (Math.random() - 0.5) * 60, z: this.view.z - 10 - Math.random() * 40 }, g = new THREE.BufferGeometry(), p = []; let x = w.x + (Math.random() - 0.5) * 6, z = w.z, y = 34; while (y > 0.5) { const nx = lerp(x, w.x, 0.2) + (Math.random() - 0.5) * 2.4, ny = y - 2 - Math.random() * 2, s = 0.13; p.push(x - s, y, z, x + s, y, z, nx, Math.max(0.5, ny), z, nx - s, Math.max(0.5, ny), z, x - s, y, z, nx + s, Math.max(0.5, ny), z); x = nx; y = ny; } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.4, 5), side: THREE.DoubleSide, transparent: true, fog: false })); this.scene.add(m); this.flash = 1; this.anims.push({ t: 0, d: 0.35, f: (e) => { m.material.opacity = 1 - e; if (e === 1) { this.scene.remove(m); g.dispose(); m.material.dispose(); } } }); if (k) { this.place(k); this.fx.boom(w.x, 1.2, w.z, 1.3); this.shake = 0.3; } }
  buildWild() {
    for (const m of this.wild || []) this.scene.remove(m); this.wild = []; const s = this.g.s, R = (n) => Math.abs(Math.sin(n * 12.9898 + s.seed % 97) * 43758.5) % 1, add = (g, u, sc, sh = true) => { const m = new THREE.Mesh(g, this.mat); m.scale.setScalar(sc); m.castShadow = sh; m.userData = u; this.scene.add(m); this.wild.push(m); }, free = Object.keys(s.terr).filter((k) => ['grass', 'fertile'].includes(s.terr[k]) && !s.owned[k] && !s.tiles[k] && !s.sites[k]), dg = (this._dg ||= shape(FOLK.deer)), wg = (this._wg ||= shape(FOLK.whale));
    for (let h = 0; h < Math.min(4, free.length); h++) { const w = kxy(free[Math.floor(R(h + 1) * free.length)]); for (let i = 0; i < 3 + (h % 2); i++) add(dg, { kind: 'deer', x: w.x, z: w.z, a: R(h * 9 + i) * 6, r: 0.8 + R(i * 5 + h) * 1.3, sp: 0.1 + R(i + h * 3) * 0.12 }, 0.95 + R(i) * 0.3); }
    add(wg, { kind: 'whale', t: 0, a: R(5) * 6 }, 1.5); if (s.age >= 4 && s.age <= 6) for (let i = 0; i < 3; i++) add(shape(FOLK.balloon, i), { kind: 'balloon', a: i * 2.1, r: 14 + i * 9 }, 1.5);
  }
  tickWild(dt) {
    const T = this.time; for (const m of this.wild || []) { const u = m.userData;
      if (u.kind === 'deer') { const walk = Math.sin(T * 0.23 + u.a * 3) > 0.1; if (walk) u.a += u.sp * dt; m.position.set(u.x + Math.cos(u.a) * u.r, walk ? Math.abs(Math.sin(T * 5 + u.r * 9)) * 0.04 : 0, u.z + Math.sin(u.a) * u.r); m.rotation.y = -u.a; m.rotation.x = walk ? 0 : 0.06 * Math.sin(T * 1.3 + u.r); }
      else if (u.kind === 'whale') { u.t += dt / 9; if (u.t > 3.5) { u.t = 0; u.a += 1.7; } const r = this.seaRadius(u.a) + 9, j = clamp(u.t, 0, 1), y = Math.sin(j * Math.PI) * 2.3 - 1.9; m.visible = u.t < 1; const a = u.a + j * 0.13; m.position.set(Math.cos(a) * r, SEA + y, Math.sin(a) * r); m.rotation.set(0, -a, 0); m.rotateX((j - 0.5) * 1.9); if (u.t < 1 && y > -0.7 && Math.random() < dt * 22) this.fx.emit(m.position.x + (Math.random() - 0.5), SEA + 0.1, m.position.z + (Math.random() - 0.5), { vy: 1.7, vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, g: -4, life: 0.8, s0: 0.35, s1: 0.5, a: 0.55 }); }
      else { const a = u.a + T * 0.013; m.position.set(Math.cos(a) * u.r, 9 + Math.sin(T * 0.3 + u.a) * 0.9, Math.sin(a) * u.r); m.rotation.y = T * 0.08; m.visible = m.position.distanceTo(this.cam.position) > 15 && !this.terrain.rain; } }
    for (const s of this.terrain.sites || []) { if (s.id === 'volcano' && Math.random() < dt * 5) this.fx.smoke({ x: s.x, y: 3.6, z: s.z }, 1); else if (s.id === 'springs' && Math.random() < dt * 4) this.fx.smoke({ x: s.x + (Math.random() - 0.5), y: 0.3, z: s.z + (Math.random() - 0.5) }, 2); else if ((s.id === 'ruins' || s.id === 'greattree' || s.id === 'crystals') && Math.random() < dt * 3) this.fx.emit(s.x + (Math.random() - 0.5) * 2.6, 0.4 + Math.random() * (s.id === 'greattree' ? 4 : 1.2), s.z + (Math.random() - 0.5) * 2.6, { vy: 0.5, life: 1.8, s0: 0.13, s1: 0.02, a: 1, add: 1, c: s.id === 'crystals' ? [0.7, 0.6, 1] : [1, 0.85, 0.4] }); }
  }

  // ---------- rockets
  launch(m) {
    const k = Object.keys(this.g.s.tiles).find((x) => this.g.s.tiles[x].type === 'spaceport'); if (!k) return; const w = kxy(k), r = new THREE.Mesh(shape(rocket, m.win), this.mat); r.castShadow = true; r.position.set(w.x, 0.2, w.z); this.scene.add(r); this.focus(w.x, w.z, 25); this.want.pitch = 0.6; const fx = this.fx; let pr = 0;
    this.anims.push({ t: 0, d: 13, f: (x) => { const T = x * 13, dt = Math.max(0, T - pr); pr = T; const fly = Math.max(0, T - 3), y = 0.2 + 0.32 * fly * fly * (1 + fly * 0.14); r.position.y = y; r.rotation.z = -Math.min(0.12, fly * 0.01); if (T > 1.4) { this.shake = Math.max(this.shake, T < 7 ? 0.09 : 0); const n = Math.ceil(dt * 90); for (let i = 0; i < n; i++) { fx.emit(r.position.x + (Math.random() - 0.5) * 0.3, y + 0.1, w.z + (Math.random() - 0.5) * 0.3, { vy: -6, life: 0.35, s0: 0.95, s1: 0.2, a: 1, add: 1, c: [1, 0.62, 0.22] }); if (i % 2) { const a = Math.random() * 6.283, g = y < 5; fx.emit(w.x, g ? 0.3 : y - 1, w.z, { vx: Math.cos(a) * (g ? 6 : 0.6), vz: Math.sin(a) * (g ? 6 : 0.6), vy: g ? 0.7 : -1, drag: 1.4, life: 2.6 + Math.random() * 2, s0: 0.7, s1: 2.8, a: 0.55, c: [0.96, 0.95, 0.94] }); } } } this.lookY = Math.min(46, Math.max(0, y - 2)) * (x < 0.97 ? 1 : 0); if (x === 1) { this.scene.remove(r); r.geometry.dispose(); this.lookY = 0; this.want.pitch = 0.86; this.want.d = 34; this.onSpace?.(m); } } });
  }

  // ---------- pictures of buildings for the menus
  thumb(type, tier, custom) {
    const id = type + tier + (custom ? '' : this.g.s.culture), c = (this._th ||= {}); if (c[id]) return c[id]; const S = 176, m = custom ? { geo: shape(custom), parts: [] } : model(type, tier, 0), sc = new THREE.Scene(), o = new THREE.Mesh(m.geo, this.mat); sc.add(o); for (const p of m.parts) { if (p.axis === 'lift') continue; const q = new THREE.Mesh(p.geo, this.mat); q.position.copy(p.pos); q.rotation.y = -p.rot; q.scale.setScalar(p.scale); sc.add(q); }
    const l = new THREE.DirectionalLight(0xfff0d8, 3.2); l.position.set(4, 7, 5); sc.add(l, new THREE.HemisphereLight(0xdcecff, 0xa08a68, 1.7)); sc.environment = this.scene.environment; sc.environmentIntensity = 0.4; const h = Math.min(7, m.geo.boundingBox.max.y), R = custom ? Math.max(1.35, h * 0.62) : Math.max(2.75, h * 0.62 + 0.9), cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 60); cam.position.set(9, 8.4 + h / 2, 12); cam.lookAt(0, h * 0.42, 0);
    const rt = this._thRT ||= new THREE.WebGLRenderTarget(S, S, { samples: 4 }), r = this.r, tm = r.toneMapping, sh = r.shadowMap.enabled, night = U.night.value, keep = ['snow', 'autumn', 'wet', 'day'].map((a) => [a, U[a].value]), cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); U.night.value = 0; U.snow.value = U.autumn.value = U.wet.value = U.day.value = 0; r.shadowMap.enabled = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); const px = new Uint8Array(S * S * 4); r.readRenderTargetPixels(rt, 0, 0, S, S, px); r.setRenderTarget(null); r.setClearColor(cc, ca); r.toneMapping = tm; r.shadowMap.enabled = sh; U.night.value = night; keep.forEach(([a, v]) => { U[a].value = v; });
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), im = x.createImageData(S, S); for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const a = ((S - 1 - y) * S + i) * 4, b = (y * S + i) * 4, A = px[a + 3] / 255 || 1; for (let j = 0; j < 3; j++) { let v = px[a + j] / 255 / A; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14) * 0.98; im.data[b + j] = 255 * Math.pow(clamp(v, 0, 1), 1 / 2.2); } im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); return (c[id] = cv.toDataURL('image/png'));
  }

  // ---------- frame
  frame(dt, game) {
    dt = Math.min(dt, 0.06); this.time += dt; U.time.value = this.time; this.daylight(this.fixedClock ?? game.s.clock);
    for (let i = this.anims.length - 1; i >= 0; i--) { const a = this.anims[i]; a.t += dt; if (a.t < 0) continue; const x = Math.min(1, a.t / a.d); a.f(x); if (x === 1) this.anims.splice(i, 1); }
    const T = this.time; for (const m of this.meshes.values()) {
      if (!m.dmg) for (const [o, p, h] of m.spin) { const s = p.speed; if (p.axis === 'y') o.rotation.y = T * s; else if (p.axis === 'z') o.rotation.z = -T * s - h; else if (p.axis === 'x') o.rotation.x = T * s; else if (p.axis === 'yo') o.rotation.y = Math.sin(T * s + h) * 1.4; else if (p.axis === 'flag') { o.rotation.y = Math.sin(T * 2.4 + h) * 0.3; } else if (p.axis === 'lift') o.position.y = ((T * 1.4) % 34); }
      for (const [p, kind] of m.smoke) if (Math.random() < dt * (kind === 3 ? 26 : kind ? 4.5 : 2.4) && !m.dmg) this.fx.smoke(p, kind); for (const [p, s] of m.fire) { if (Math.random() < dt * 26) this.fx.fire(p, s); if (m.dmg && Math.random() < dt * 3) this.fx.smoke(p, 1); }
    }
    for (const c of this.clouds) { c.position.x += dt * 0.55; if (c.position.x > 135) c.position.x = -135; c.visible = c.position.distanceTo(this.cam.position) > 45; }
    this.tickSeason(dt, game); this.tickLife(dt); this.tickWild(dt); this.tickBattle(dt); this.fx.tick(dt); this.tickCam(dt);
    if (this.op) this.op.uniforms.uTilt.value = this.tilt || 0; if (this.bloom) this.bloom.strength = lerp(0.5, 0.13, this.day);
    if (this.composer) this.composer.render(dt); else this.r.render(this.scene, this.cam);
  }
  photo() { this.frame(0.0001, this.g); return new Promise((ok) => this.canvas.toBlob(ok, 'image/jpeg', 0.94)); }
  // Lower the resolution a little when a device struggles, raise it again when it has room.
  adapt(fps) { const mx = Math.min(this.maxPR, window.devicePixelRatio || 1); let p = this.pr; if (fps < 34) p = Math.max(0.75, p - 0.2); else if (fps > 56 && p < mx) p = Math.min(mx, p + 0.1); if (Math.abs(p - this.pr) > 0.05) { this.pr = p; this.resize(); } }
}
