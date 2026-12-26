import * as THREE from 'three';
import { SIZE, corner, toWorld, key, DIRS, noise2, rng, dist } from '../hex.js';
import { RADIUS } from '../mapgen.js';
import { isLand } from '../sim.js';
import { Kit, kitMaterial, U, WORLD_GLSL, worldUniforms } from './kit.js';
import { NATURE, SITE_MODELS, GOOD_MODELS, WALL, shape } from './models.js';

const COLS = { grass: 0x86ad52, fertile: 0x7a8a3e, forest: 0x5f8a44, hills: 0x98a064, mountain: 0x85866f, sand: 0xe6d2a0, water: 0xd9c795, deep: 0x5f8f8f };
const N = 5; // subdivisions per hex triangle
export const SEA = -0.42;

export class Terrain {
  constructor(scene, state) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.setup(state);
  }
  setup(s) {
    this.s = s; this.n = noise2(s.seed + 3); this.group.clear();
    this.cc = {}; this.buildGround(); this.buildWater(); this.buildNature(); this.buildSites(); this.border = null; this.roads = null; this.updateTerritory(); this.updateRoads();
  }
  tileH(k) { const t = this.s.terr[k]; return !t ? -3 : t === 'deep' ? -2.4 : t === 'water' ? -1.05 : 0; }
  // height of a hex corner: the lowest neighbour pulls it down, so coasts slope into the sea
  cornerH(q, r, i) { const a = this.tileH(key(q, r)), b = this.tileH(key(q + DIRS[(i + 5) % 6][0], r + DIRS[(i + 5) % 6][1])), c = this.tileH(key(q + DIRS[i % 6][0], r + DIRS[i % 6][1])); const m = Math.min(a, b, c), M = Math.max(a, b, c); return m === M ? m : m * 0.62 + M * 0.38; }
  height(x, z, h) { return h < -0.02 ? h + (this.n(x * 0.55 + 40, z * 0.55 + 40, 2) - 0.5) * 0.75 : h; }
  buildGround() {
    const s = this.s, pos = [], tiles = [], cols = [], C = {}; for (const t in COLS) C[t] = new THREE.Color(COLS[t]); const tmp = new THREE.Color(), out = new THREE.Color(0x4f8088);
    const all = []; for (let q = -RADIUS - 1; q <= RADIUS + 1; q++) for (let r = -RADIUS - 1; r <= RADIUS + 1; r++) if (dist(q, r) <= RADIUS + 1) all.push([q, r]);
    const colOf = (q, r) => C[s.terr[key(q, r)]] || out;
    this.owners = []; this.ranges = {};
    for (const [q, r] of all) {
      const w = toWorld(q, r), k = key(q, r), h0 = this.tileH(k), c0 = colOf(q, r); this.ranges[k] = [pos.length / 3, 0];
      for (let e = 0; e < 6; e++) {
        const [ax, az] = corner(e), [bx, bz] = corner(e + 1), ha = this.cornerH(q, r, e), hb = this.cornerH(q, r, (e + 1) % 6);
        const mixC = (i) => { tmp.copy(c0).add(colOf(q + DIRS[(i + 5) % 6][0], r + DIRS[(i + 5) % 6][1])).add(colOf(q + DIRS[i % 6][0], r + DIRS[i % 6][1])).multiplyScalar(1 / 3); return tmp.clone(); };
        const ca = mixC(e), cb = mixC((e + 1) % 6);
        const P = (i, j) => { const u = i / N, v = j / N, t = 1 - u - v; let x = w.x + ax * u + bx * v, z = w.z + az * u + bz * v, h = h0 * t + ha * u + hb * v; if (h0 === 0) h = Math.min(0, (u + v) < 0.72 ? 0 : h * 1); return [x, this.height(x, z, h), z, u, v, t]; };
        const V = (p) => { pos.push(p[0], p[1], p[2]); const b = Math.pow(p[3] + p[4], 1.6), f = (p[3] + p[4]) || 1; tmp.copy(ca).multiplyScalar(p[3] / f).add(cb.clone().multiplyScalar(p[4] / f)); const c = c0.clone().lerp(tmp, b); if (isLand(s.terr[k]) && p[1] < -0.06) c.lerp(C.sand, Math.min(1, -p[1] * 3.4)); const nn = 0.9 + this.n(p[0] * 0.8, p[2] * 0.8, 3) * 0.22; cols.push(c.r * nn, c.g * nn, c.b * nn); };
        for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1); V(a); V(c); V(b); if (i + j < N - 1) { const d = P(i + 1, j + 1); V(b); V(c); V(d); } }
      }
      this.ranges[k][1] = pos.length / 3;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); this.own = new Float32Array(pos.length / 3); g.setAttribute('own', new THREE.BufferAttribute(this.own, 1)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    m.onBeforeCompile = (sh) => {
      worldUniforms(sh);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float own; varying float vOwn; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = own; vWp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vOwn; varying vec3 vWp; float wetP = 0.;
        ${WORLD_GLSL}
        float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float g1 = ns(vWp.xz * 1.1), g2 = ns(vWp.xz * 5.) , g3 = ns(vWp.xz * vec2(17., 13.));
        diffuseColor.rgb *= .86 + .2 * g1 + .1 * (g2 - .5) + .1 * (g3 - .5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.06, .8), smoothstep(.55, .85, g1) * .5);
        float un = 1. - smoothstep(0., 1., vOwn); float lum = dot(diffuseColor.rgb, vec3(.3,.6,.1));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(lum) * vec3(.95,1.,1.), .26) * .84, un);
        if (vWp.y < ${SEA.toFixed(2)}) diffuseColor.rgb *= mix(vec3(1.), vec3(.42,.72,.78), clamp((${SEA.toFixed(2)} - vWp.y) * 1.3, 0., 1.));
        else diffuseColor.rgb *= mix(.8, 1., smoothstep(${SEA.toFixed(2)}, ${(SEA + 0.14).toFixed(2)}, vWp.y));
        if (vWp.y > ${SEA.toFixed(2)}) {
          float gl2 = dot(diffuseColor.rgb, vec3(.3,.6,.1)); float grn = smoothstep(.0,.12, diffuseColor.g - diffuseColor.r*.92);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gl2*1.45, gl2*1.02, gl2*.3), grn * uAutumn * (.35 + .5*g1));
          diffuseColor.rgb *= cloudShade(vWp.xz) * (1. - .28*uWet);
          float pud = uWet * smoothstep(.62,.7,ns(vWp.xz*.9+3.)) * smoothstep(-.03,.0,vWp.y); diffuseColor.rgb *= 1.-.35*pud; wetP = pud;
          float sn = uSnow * smoothstep(${(SEA + 0.1).toFixed(2)}, ${(SEA + 0.34).toFixed(2)}, vWp.y) * smoothstep(.12,.42, g2*.5+uSnow*.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.84,.89,.97)*(.9+.12*g3)*cloudShade(vWp.xz)*(un>.5?.88:1.), sn*.95);
        }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, wetP);');
    };
    this.ground = new THREE.Mesh(g, m); this.ground.receiveShadow = true; this.group.add(this.ground);
  }
  recolor(k) { // after a forest is cleared
    const g = this.ground.geometry, old = this.group.children.indexOf(this.ground); this.group.remove(this.ground); g.dispose(); this.ground.material.dispose(); this.buildGround(); void old; this.updateTerritory();
  }
  buildWater() {
    const S = 128, R = SIZE * 1.75 * (RADIUS + 2), data = new Uint8Array(S * S * 4), cell = {};
    // bake a depth map from the ground so the water knows where the shore is
    const g = this.ground.geometry.attributes.position; const sum = new Float32Array(S * S), cnt = new Float32Array(S * S);
    for (let i = 0; i < g.count; i++) { const u = Math.floor((g.getX(i) / R * 0.5 + 0.5) * S), v = Math.floor((g.getZ(i) / R * 0.5 + 0.5) * S); if (u < 0 || v < 0 || u >= S || v >= S) continue; sum[v * S + u] += g.getY(i); cnt[v * S + u]++; }
    for (let i = 0; i < S * S; i++) { let h = -3; if (cnt[i]) h = sum[i] / cnt[i]; else { let a = 0, b = 0; for (const d of [-1, 1, -S, S, -S - 1, S + 1, S - 1, 1 - S]) if (cnt[i + d]) { a += sum[i + d] / cnt[i + d]; b++; } if (b) h = a / b; } const v = Math.max(0, Math.min(255, (SEA - h) / 2.2 * 255)); data[i * 4] = v; data[i * 4 + 3] = 255; }
    void cell; const tex = new THREE.DataTexture(data, S, S); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uDepth: { value: null }, uTime: { value: 0 }, uR: { value: R }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.6, 0.8, 1) }, uDay: { value: 1 }, uSnow: { value: 0 }, uRain: { value: 0 }, uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefK: { value: 0 } }]),
      vertexShader: `varying vec3 vW; varying vec4 vRf; uniform mat4 uRefM;
#include <fog_pars_vertex>
        void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vRf = uRefM * w; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
        }`,
      fragmentShader: `varying vec3 vW; varying vec4 vRf; uniform sampler2D uDepth, uRef; uniform float uRefK; uniform float uTime, uR, uDay, uSnow, uRain; uniform vec3 uSun, uSunCol, uSky;
#include <common>
        #include <fog_pars_fragment>
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.98,78.23)))*43758.5); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float w(vec2 p){ return n(p*.55+uTime*vec2(.22,.13))*.55 + n(p*1.4-uTime*vec2(.25,.3))*.3 + n(p*3.6+uTime*vec2(.5,-.4))*.15; }
        void main(){
          vec2 uv = vW.xz/uR*.5+.5; float d = (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) ? 1. : texture2D(uDepth, uv).r;
          vec2 e = vec2(.12,0.); float a=w(vW.xz), b=w(vW.xz+e.xy), c=w(vW.xz+e.yx);
          vec3 nn = normalize(vec3((a-b)*1.5, 1., (a-c)*1.5)); vec3 V = normalize(cameraPosition - vW);
          vec3 shal = vec3(.20,.66,.66), mid = vec3(.055,.37,.49), deep = vec3(.022,.18,.33);
          vec3 col = mix(shal, mid, smoothstep(.05,.42,d)); col = mix(col, deep, smoothstep(.4,1.,d)); col *= .28 + .72*uDay;
          float fr = pow(1.-max(dot(nn,V),0.), 4.); vec3 rc = uSky; float rk = clamp(fr*.75+.05,0.,.8); if (uRefK > .5) { vec2 ruv = vRf.xy/vRf.w + nn.xz*.035; rc = texture2D(uRef, clamp(ruv, .002, .998)).rgb; rk = clamp(.3 + pow(1.-max(dot(nn,V),0.), 2.2)*.9, 0., .92) * smoothstep(.02,.2,d); } col = mix(col, rc, rk);
          vec3 H = normalize(uSun+V); float sp = pow(max(dot(nn,H),0.), 210.); col += uSunCol*sp*1.5;
          float gt = pow(n(vW.xz*7.+uTime*vec2(.9,.6))*n(vW.xz*9.3-uTime*vec2(.7,.8)), 5.); col += uSunCol*gt*2.4*uDay*smoothstep(.1,.4,d);
          vec2 q = vW.xz*.032 + uTime*vec2(.016,.007); float cs = n(q)*.65+n(q*2.3+7.)*.35; col *= 1.-smoothstep(.52,.74,cs)*.22*uDay;
          if (uRain > .01) { vec2 g=vW.xz*1.6; vec2 id=floor(g); vec2 f=fract(g)-.5; float ph=fract(uTime*1.1+h(id)); float rr=length(f-(vec2(h(id+3.),h(id+7.))-.5)*.4); col += vec3(.35)*uRain*smoothstep(.04,.0,abs(rr-ph*.4))*(1.-ph)*uDay; }
          float ice = uSnow * smoothstep(.2,.1,d + (n(vW.xz*.8)-.5)*.2); col = mix(col, vec3(.74,.86,.93)*(.3+.7*uDay)*(.9+.14*n(vW.xz*3.)), ice*.85);
          float fo = sin(d*46. - uTime*1.5 + n(vW.xz*.9)*5.); float band = smoothstep(.2,.02,d) * smoothstep(.45,.95,fo) * .6; float edge = smoothstep(.055,.012,d) * (.65+.35*n(vW.xz*3.+uTime*.5));
          float foam = clamp(band*n(vW.xz*2.3+uTime*.2)*1.5 + edge,0.,1.); col = mix(col, vec3(.97,.99,1.)*(.3+.7*uDay), foam*.85);
          gl_FragColor = vec4(col, max(mix(.5,.95,smoothstep(0.,.45,d)), foam*.85));
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    mat.uniforms.uDepth.value = tex; const m = new THREE.Mesh(new THREE.CircleGeometry(420, 48).rotateX(-Math.PI / 2), mat); m.position.y = SEA; m.renderOrder = 1; this.water = m; this.group.add(m);
  }
  buildNature() {
    if (this.nature) { this.nature.forEach((m) => { this.group.remove(m); m.dispose(); }); }
    const s = this.s, list = {}, put = (t, x, z, sc, ry, y = 0) => (list[t] ||= []).push([x, y, z, sc, ry]);
    for (const k in s.terr) {
      const [q, r] = k.split(',').map(Number), w = toWorld(q, r), t = s.terr[k], b = s.tiles[k] || s.sites?.[k] || (s.goods?.[k] && s.goods[k] !== 'pearls'), R = rng(s.seed + q * 7919 + r * 104729); const rs = [R(), R(), R(), R()];
      const spot = (rad) => { const a = R() * 6.283, d = Math.sqrt(R()) * rad; return [w.x + Math.cos(a) * d, w.z + Math.sin(a) * d]; };
      if (t === 'forest') { const pine = this.n(w.x * 0.05, w.z * 0.05, 2) > 0.5; for (let i = 0; i < 11; i++) { const [x, z] = spot(2.45); if (!b) put(R() < (pine ? 0.8 : 0.15) ? 'pine' : R() < 0.8 ? 'oak' : 'birch', x, z, 0.95 + R() * 0.65, R() * 6); } }
      else if (t === 'mountain') { if (!b) put('peak', w.x, w.z, 0.92 + rs[0] * 0.32, rs[1] * 6); }
      else if (t === 'hills') { if (!b) { put('hill', w.x, w.z, 0.95 + rs[0] * 0.3, rs[1] * 6); if (rs[2] < 0.5) put('pine', w.x + 1.5, w.z + 1, 0.8, 0); } }
      else if (!b && (t === 'grass' || t === 'fertile')) { for (let i = 0; i < (this.grass ?? 16); i++) { const [x, z] = spot(2.55); put(R() < 0.14 ? 'flower' : 'tuft', x, z, 0.9 + R() * 0.6, R() * 6); } if (rs[0] < 0.22) { const [x, z] = spot(1.8); put('oak', x, z, 0.8 + R() * 0.5, R() * 6); } if (rs[1] < 0.1) { const [x, z] = spot(1.8); put('rock', x, z, 0.8 + R() * 0.7, R() * 6); } }
      else if (t === 'sand' && !b) { if (rs[0] < 0.5) { const [x, z] = spot(1.6); put('palm', x, z, 0.95 + R() * 0.4, R() * 6); } if (rs[1] < 0.3) { const [x, z] = spot(1.6); put('rock', x, z, 0.7, R() * 6); } }
      else if (t === 'water' && !b && rs[0] < 0.1) { const [x, z] = spot(1.4); put('rock', x, z, 1.7, R() * 6, -0.5); }
    }
    this.mats ||= { sway: kitMaterial({ sway: true }), still: kitMaterial(), site: kitMaterial({ detail: false }) }; this.geos ||= Object.fromEntries(Object.keys(NATURE).map((t) => [t, shape(NATURE[t])]));
    this.nature = []; const m4 = new THREE.Matrix4(), qn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (const t in list) { const l = list[t], still = t === 'peak' || t === 'rock' || t === 'hill', im = new THREE.InstancedMesh(this.geos[t], still ? this.mats.still : this.mats.sway, l.length); l.forEach(([x, y, z, sc, ry], i) => { im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), qn.setFromAxisAngle(up, ry), new THREE.Vector3(sc, sc * (still ? 1 : 0.9 + ((i * 7) % 10) / 40), sc))); const v = 0.9 + ((i * 37) % 20) / 100; im.setColorAt(i, c.setRGB(v, v, v * 0.97)); }); im.castShadow = t !== 'tuft' && t !== 'flower'; im.receiveShadow = true; im.frustumCulled = false; this.nature.push(im); this.group.add(im); }
  }
  buildSites() {
    for (const m of this.sites || []) this.group.remove(m.obj); this.sites = []; const s = this.s;
    for (const k in s.sites || {}) { const id = s.sites[k], [q, r] = k.split(',').map(Number), w = toWorld(q, r); this.siteCache ||= {}; const g = (this.siteCache[id] ||= shape(SITE_MODELS[id])); const obj = new THREE.Mesh(g, this.mats.site); obj.position.set(w.x, 0, w.z); obj.rotation.y = id === 'ruins' ? (q * 7 + r * 3) % 6 : 0; obj.castShadow = obj.receiveShadow = true; this.group.add(obj); this.sites.push({ obj, k, id, x: w.x, z: w.z }); }
    for (const k in s.goods || {}) { const id = s.goods[k], [q, r] = k.split(',').map(Number), w = toWorld(q, r); this.siteCache ||= {}; const obj = new THREE.Mesh((this.siteCache['g' + id] ||= shape(GOOD_MODELS[id])), this.mats.site); obj.position.set(w.x, s.tiles[k] ? 0.06 : 0, w.z); obj.castShadow = obj.receiveShadow = true; this.group.add(obj); this.sites.push({ obj, k, id: 'good', x: w.x, z: w.z }); }
  }
  // Walls: a mitred line just outside the outermost buildings, skipping water and mountains.
  buildWalls(inside) {
    for (const m of this.wall || []) { this.group.remove(m); m.dispose(); } this.wall = []; const s = this.s; if (!(s.walls >= 0)) return; const V = new Map(), E = [], id = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
    for (const k of inside) { const [q, r] = k.split(',').map(Number), w = toWorld(q, r); for (let i = 0; i < 6; i++) { const nk = key(q + DIRS[i][0], r + DIRS[i][1]), t = s.terr[nk]; if (inside.has(nk) || !t || !isLand(t) || (t === 'mountain' && !s.tiles[nk]) || s.sites[nk] === 'volcano') continue; if (this.cornerH(q, r, i) < -0.5 || this.cornerH(q, r, (i + 1) % 6) < -0.5) continue; const [ax, az] = corner(i), [bx, bz] = corner(i + 1), an = Math.PI / 3 * i, n = [Math.cos(an), Math.sin(an)], A = [w.x + ax, w.z + az], B = [w.x + bx, w.z + bz], e = { A: id(...A), B: id(...B), n }; E.push(e); for (const [v, p] of [[e.A, A], [e.B, B]]) { if (!V.has(v)) V.set(v, { p, n: [], q: null }); V.get(v).n.push(n); } } }
    for (const v of V.values()) { const x = v.n.reduce((a, b) => a + b[0], 0), z = v.n.reduce((a, b) => a + b[1], 0), l = Math.hypot(x, z) || 1, u = [x / l, z / l], c = Math.max(0.5, u[0] * v.n[0][0] + u[1] * v.n[0][1]); v.q = [v.p[0] + u[0] * 0.62 / c, v.p[1] + u[1] * 0.62 / c]; }
    const t = s.walls, P = [], G = [], W = []; E.forEach((e, i) => { const a = V.get(e.A).q, b = V.get(e.B).q, L = Math.hypot(b[0] - a[0], b[1] - a[1]); (i % 7 === 3 && L > 2.9 ? G : P).push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(e.n[0], e.n[1]), L / 3]); }); let j = 0; for (const v of V.values()) if (v.n.length === 1 || j++ % 3 === 0) W.push([...v.q, 0, 1]);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); for (const [l, f] of [[P, WALL.piece], [G, WALL.gate], [W, WALL.tower]]) { if (!l.length) continue; const im = new THREE.InstancedMesh(shape(f, t), this.mats.detail ||= kitMaterial({ detail: true }), l.length); l.forEach(([x, z, r, sx], i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, -0.02, z), q.setFromAxisAngle(up, r), new THREE.Vector3(sx, 1, 1)))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); this.wall.push(im); }
  }
  // Warm pools of light on the streets after sunset.
  buildLamps() {
    if (this.lamps) { this.group.remove(this.lamps); this.lamps.dispose(); this.lamps = null; } const l = []; for (const n of this.graph.values()) if (n.to.length > 1) l.push([n.x, n.z, 2.5]); for (const k in this.s.tiles) if (this.s.terr[k] !== 'water') { const w = toWorld(...k.split(',').map(Number)); l.push([w.x, w.z, 3.4]); } if (!l.length) return;
    this.lampMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uN: U.night, uC: { value: new THREE.Color(0xffa650) } }, vertexShader: 'varying vec2 v; void main(){ v=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uN; uniform vec3 uC; void main(){ float d=1.-smoothstep(0.,.5,length(v)); gl_FragColor=vec4(uC*d*d*.34*smoothstep(.25,1.,uN),1.); }' });
    this.lampMat.uniforms.uC.value.set(['#ff8a3a', '#ff9040', '#ff9848', '#ff9c4c', '#ffa655', '#ffb866', '#ffdca0', '#bfe0ff', '#b9b6ff'][this.s.age]); const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.lampMat, l.length), m = new THREE.Matrix4(); l.forEach(([x, z, r], i) => im.setMatrixAt(i, m.makeScale(r * 1.6, 1, r * 1.6).setPosition(x, 0.13, z))); im.renderOrder = 2; im.frustumCulled = false; this.lamps = im; this.group.add(im);
  }
  updateTerritory() {
    const s = this.s; for (const k in this.ranges) { const [a, b] = this.ranges[k]; this.own.fill(s.owned[k] ? 1 : 0, a, b); } this.ground.geometry.attributes.own.needsUpdate = true;
    if (this.border) { this.group.remove(this.border); this.border.geometry.dispose(); }
    const p = [], al = []; for (const k in s.owned) { const [q, r] = k.split(',').map(Number), w = toWorld(q, r); for (let i = 0; i < 6; i++) { const nk = key(q + DIRS[i][0], r + DIRS[i][1]); if (s.owned[nk]) continue; const [ax, az] = corner(i, SIZE), [bx, bz] = corner(i + 1, SIZE), [cx, cz] = corner(i, SIZE - 0.42), [dx, dz] = corner(i + 1, SIZE - 0.42), y = 0.1; const A = [w.x + ax, y, w.z + az], B = [w.x + bx, y, w.z + bz], C = [w.x + cx, y, w.z + cz], D = [w.x + dx, y, w.z + dz]; p.push(...A, ...C, ...B, ...B, ...C, ...D); al.push(1, 0, 1, 1, 0, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('al', new THREE.Float32BufferAttribute(al, 1));
    this.borderMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(0xffffff) }, uTime: U.time }, vertexShader: 'attribute float al; varying float v; varying vec3 w; void main(){ v=al; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; varying vec3 w; uniform vec3 uCol; uniform float uTime; void main(){ float k = clamp(v,0.,1.); float a = k*k*.5 + smoothstep(.72,.8,k)*.5; gl_FragColor = vec4(uCol*1.25, a*(.72+.12*sin(uTime*1.5+w.x*.4+w.z*.4))); }' });
    this.border = new THREE.Mesh(g, this.borderMat); this.border.renderOrder = 2; this.group.add(this.border);
  }
  // Streets run along the hex edges around every building.
  updateRoads() {
    const s = this.s; if (this.roads) { this.group.remove(this.roads); this.roads.geometry.dispose(); }
    const age = s.age, k = new Kit(); k.vary = 0.04; const col = [0xa98a5c, 0xbfa374, 0xc9bda4, 0x9b9489, 0xa89c8a, 0x6d6a68, 0x4d5156, 0x474c54, 0xaeb6c8][age], hw = [0.2, 0.22, 0.26, 0.26, 0.28, 0.32, 0.34, 0.34, 0.34][age];
    this.graph = new Map(); const done = new Set(), id = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
    for (const t in s.tiles) { const type = s.tiles[t].type; if (['fishery', 'harbor'].includes(type)) continue; const [q, r] = t.split(',').map(Number), w = toWorld(q, r);
      for (let i = 0; i < 6; i++) {
        if (this.cornerH(q, r, i) < -0.01 || this.cornerH(q, r, (i + 1) % 6) < -0.01) continue; const nk = key(q + DIRS[i][0], r + DIRS[i][1]); if (s.terr[nk] === 'mountain' && !s.tiles[nk]) continue;
        const [ax, az] = corner(i), [bx, bz] = corner(i + 1), A = [w.x + ax, w.z + az], B = [w.x + bx, w.z + bz], ia = id(...A), ib = id(...B), e = ia < ib ? ia + '|' + ib : ib + '|' + ia; if (done.has(e)) continue; done.add(e);
        for (const [n, p] of [[ia, A], [ib, B]]) if (!this.graph.has(n)) this.graph.set(n, { x: p[0], z: p[1], to: [] }); this.graph.get(ia).to.push(ib); this.graph.get(ib).to.push(ia);
        const ry = Math.atan2(A[0] - B[0], A[1] - B[1]), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2; k.box(mx, 0.0, mz, hw * 2, 0.05, SIZE, col, { ry });
        if (age >= 5) for (let j = -1; j <= 1; j++) k.at(mx, 0, mz, ry, 1, () => k.box(0, 0.045, j * 0.85, 0.04, 0.012, 0.42, age === 8 ? 0x8f8cff : 0xe8e2cf, { glow: age === 8 ? 2 : 0 }));
        if (age >= 5) k.at(mx, 0, mz, ry, 1, () => { for (const d of [-1, 1]) k.box(d * (hw + 0.09), 0, 0, 0.16, 0.075, SIZE * 0.86, age >= 8 ? 0xe4e8f2 : 0xb9b6ae); if ((i * 7 + q * 3 + r) % 2 === 0) { k.cyl(hw + 0.1, 0, 0, 0.022, 0.72, 0x3b3f45, { seg: 4 }); k.box(hw - 0.02, 0.72, 0, 0.26, 0.03, 0.05, 0x3b3f45); k.box(hw - 0.08, 0.7, 0, 0.13, 0.03, 0.06, age === 8 ? 0xcfd0ff : 0xffe2a8, { glow: 2 }); } });
      } }
    for (const n of this.graph.values()) k.cyl(n.x, 0, n.z, hw * 1.12, 0.052, col, { seg: 6 });
    this.roads = new THREE.Mesh(k.build(), this.mats.still); this.roads.receiveShadow = true; this.group.add(this.roads); this.nodes = [...this.graph.keys()]; this.buildLamps();
  }
  tick(t, sunDir, sunCol, sky, day) { const u = this.water.material.uniforms; u.uSnow.value = U.snow.value; u.uRain.value = this.rain || 0; u.uTime.value = t; u.uSun.value.copy(sunDir); u.uSunCol.value.copy(sunCol); u.uSky.value.copy(sky); u.uDay.value = day; }
}
