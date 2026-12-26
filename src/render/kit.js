import * as THREE from 'three';
// Builds one merged low-poly mesh out of simple shapes, with colour, night glow and gloss per vertex.
const cache = {};
const G = (id, f) => (cache[id] ||= (() => { let g = f(); if (g.index) g = g.toNonIndexed(); return g.attributes.position.array; })());
const col = new THREE.Color(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
let seed = 1; export const rnd = () => ((seed = (seed * 16807) % 2147483647) & 0xfffffff) / 0xfffffff; export const reseed = (s) => { seed = (s * 7919 + 13) % 2147483647 || 1; for (let i = 0; i < 4; i++) rnd(); };
export const mix = (x, y, t) => new THREE.Color(x).lerp(new THREE.Color(y), t).getHex();

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.m = new THREE.Matrix4(); this.stack = []; this.parts = []; this.smoke = []; this.fire = []; this.vary = 0.05; }
  at(x, y, z, ry, s, f) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s || 1, s || 1, s || 1))); f(this); this.m = this.stack.pop(); return this; }
  world(x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(this.m); }
  // o: rx, ry, rz, glow (1 = lit at night, 2 = always glowing, -1 = glossy glass)
  add(arr, x, y, z, sx, sy, sz, color, o = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new THREE.Vector3(sx, sy, sz)).premultiply(this.m);
    const gl = o.glow || 0, k = 1 + (rnd() - 0.5) * this.vary * 2;
    for (let i = 0; i < arr.length; i += 9) {
      a.fromArray(arr, i).applyMatrix4(m); b.fromArray(arr, i + 3).applyMatrix4(m); c.fromArray(arr, i + 6).applyMatrix4(m);
      v.copy(c).sub(b).cross(a.clone().sub(b)); if (v.lengthSq() < 1e-12) continue; v.normalize();
      for (const q of [a, b, c]) { this.p.push(q.x, q.y, q.z); this.n.push(v.x, v.y, v.z); col.set(o.top != null && v.y > 0.7 ? o.top : color); const ao = gl === 2 ? 1 : (0.7 + 0.3 * Math.min(1, Math.max(0, q.y / 0.9))) * k * (v.y < -0.5 ? 0.7 : 1); this.c.push(col.r * ao, col.g * ao, col.b * ao); this.g.push(gl); }
    }
    return this;
  }
  // y is always the base of the shape
  box(x, y, z, w, h, d, color, o) { return this.add(G('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, color, o); }
  cyl(x, y, z, r, h, color, o = {}) { const s = o.seg || 8, t = o.t ?? 1; return this.add(G(`cy${s}_${t}`, () => new THREE.CylinderGeometry(t, 1, 1, s)), x, y + h / 2, z, r, h, r, color, o); }
  cone(x, y, z, r, h, color, o = {}) { const s = o.seg || 8; return this.add(G('co' + s, () => new THREE.ConeGeometry(1, 1, s)), x, y + h / 2, z, r, h, r, color, o); }
  pyr(x, y, z, w, h, d, color, o = {}) { return this.add(G('pyr', () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4)), x, y + h / 2, z, w, h, d, color, o); }
  ball(x, y, z, r, color, o = {}) { const dt = o.det ?? 1; return this.add(G('ico' + dt, () => new THREE.IcosahedronGeometry(1, dt)), x, y, z, r, r * (o.sy || 1), r, color, o); }
  dome(x, y, z, r, color, o = {}) { const s = o.seg || 12; return this.add(G('dome' + s, () => new THREE.SphereGeometry(1, s, 5, 0, Math.PI * 2, 0, Math.PI / 2)), x, y, z, r, r * (o.sy || 1), r, color, o); }
  ring(x, y, z, r, tube, color, o = {}) { const k = (tube / r).toFixed(2), s = o.seg || 20; return this.add(G(`t${k}_${s}`, () => new THREE.TorusGeometry(1, +k, 5, s).rotateX(Math.PI / 2)), x, y, z, r, r, r, color, o); }
  gable(x, y, z, w, h, d, color, o = {}) { return this.add(G('gab', () => { const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5); }), x, y, z, w, h, d, color, o); }
  quad(x, y, z, w, h, color, o) { return this.add(G('quad', () => new THREE.PlaneGeometry(1, 1)), x, y, z, w, h, 1, color, o); }
  // Turned shape from a profile [[radius, height], ...], e.g. a stadium bowl.
  lathe(x, y, z, pts, cols, o = {}) {
    const n = o.seg || 24, full = o.arc ?? Math.PI * 2;
    pts.slice(1).forEach((q, j) => { const p = pts[j], f = []; for (let i = 0; i < n; i++) { const a0 = (o.from || 0) + i / n * full, a1 = (o.from || 0) + (i + 1) / n * full, P = (r, h, t) => [Math.cos(t) * r, h, Math.sin(t) * r]; const A = P(p[0], p[1], a0), B = P(p[0], p[1], a1), C = P(q[0], q[1], a1), D = P(q[0], q[1], a0); f.push(...A, ...C, ...B, ...A, ...D, ...C); } this.add(f, x, y, z, 1, 1, 1, Array.isArray(cols) ? cols[j % cols.length] : cols, o); });
    return this;
  }
  hex(r, h, color, o = {}) { return this.add(G('hex', () => new THREE.CylinderGeometry(1, 1.02, 1, 6)), 0, o.y ?? (h / 2 - 0.02), 0, r, h, r, color, o); }
  // Box with window rows on its four sides.
  block(x, y, z, w, h, d, color, o = {}) {
    this.at(x, y, z, o.ry || 0, 1, () => {
      this.box(0, 0, 0, w, h, d, color, { top: o.top });
      const rows = o.rows ?? Math.max(1, Math.round(h / 0.42)), gw = o.gw ?? 0.42, fh = h / rows, glass = o.glass ?? 0x3c4a56;
      for (const [len, off, ry] of [[w, d / 2, 0], [w, d / 2, Math.PI], [d, w / 2, Math.PI / 2], [d, w / 2, -Math.PI / 2]]) {
        const cols = Math.max(1, Math.round(len / (o.cw ?? 0.42)));
        for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
          if (o.skip && rnd() < o.skip) continue;
          const u = ((i + 0.5) / cols - 0.5) * len, yy = (r + 0.55) * fh;
          this.quad(Math.cos(ry) * u + Math.sin(ry) * (off + 0.012), yy, -Math.sin(ry) * u + Math.cos(ry) * (off + 0.012), (len / cols) * gw * 1.25, fh * (o.gh ?? 0.52), glass, { ry, glow: rnd() < (o.lit ?? 0.55) ? 1 : (o.gloss ? -1 : 0) });
        }
      }
    }); return this;
  }
  part(x, y, z, axis, speed, f) { const k = new Kit(); f(k); const w = this.world(x, y, z); this.parts.push({ geo: k.build(), pos: w, axis, speed, rot: Math.atan2(this.m.elements[8], this.m.elements[0]) * -1, scale: this.m.getMaxScaleOnAxis() }); return this; }
  puff(x, y, z, kind = 0) { this.smoke.push([this.world(x, y, z), kind]); return this; }
  flame(x, y, z, s = 1) { this.fire.push([this.world(x, y, z), s]); return this; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}

export const U = { night: { value: 0 }, time: { value: 0 }, glowCol: { value: new THREE.Color(0xffc070) }, snow: { value: 0 }, autumn: { value: 0 }, wet: { value: 0 }, day: { value: 1 }, spring: { value: 0 } };
// Shared by the ground and everything on it, so cloud shadows and snow line up.
export const WORLD_GLSL = `uniform float uSnow, uAutumn, uSpring, uWet, uDay, uTime2;
  float wh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float wn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
  float cloudShade(vec2 p){ vec2 q = p*.032 + uTime2*vec2(.016,.007); float n = wn2(q)*.65 + wn2(q*2.3+7.)*.35; return 1. - smoothstep(.52,.74,n) * .3 * uDay; }`;
export const worldUniforms = (s) => { s.uniforms.uSnow = U.snow; s.uniforms.uAutumn = U.autumn; s.uniforms.uSpring = U.spring; s.uniforms.uWet = U.wet; s.uniforms.uDay = U.day; s.uniforms.uTime2 = U.time; };
export function kitMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o.std });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.night; s.uniforms.uTime = U.time; s.uniforms.uGlow = U.glowCol; worldUniforms(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGl; varying float vUp; varying vec3 vWp; varying vec3 vOp; varying float vRnd; uniform float uTime;')
      .replace('#include <color_vertex>', o.sway ? '#include <color_vertex>' : `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
        vColor.rgb = color.rgb * mix(vec3(1.), instanceColor.rgb, smoothstep(.36,.5,min(color.r,min(color.g,color.b))));
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGl = glow; vOp = position; vec4 kw = vec4(position, 1.); vec3 kn = normal; vRnd = .5;
        #ifdef USE_INSTANCING
        kw = instanceMatrix * kw; kn = mat3(instanceMatrix) * kn; vRnd = fract(instanceMatrix[3].x * 3.17 + instanceMatrix[3].z * 1.31);
        #endif
        vWp = (modelMatrix * kw).xyz; vUp = normalize(mat3(modelMatrix) * kn).y;` + (o.sway ? `
        #ifdef USE_INSTANCING
        vec4 ip = instanceMatrix * vec4(0.,0.,0.,1.);
        float sw = sin(uTime*1.3 + ip.x*.35 + ip.z*.27) * .035 + sin(uTime*2.9 + ip.x) * .012;
        transformed.x += sw * transformed.y; transformed.z += sw * .6 * transformed.y;
        #endif` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl, vUp, vRnd; varying vec3 vWp, vOp; uniform float uNight; uniform vec3 uGlow;\n' + WORLD_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vGl < 1.5) {
          vec3 dc = diffuseColor.rgb;` + (o.sway ? `
          float lum = dot(dc, vec3(.3,.6,.1)); float leaf = smoothstep(.36,.26, dc.b/max(dc.g,.001)) * step(dc.r, dc.g*1.05);
          dc = mix(dc, mix(vec3(lum*2.6,lum*.75,lum*.12), vec3(lum*2.3,lum*1.35,lum*.16), vRnd), leaf * uAutumn * .9); dc = mix(dc, vec3(lum*2.5,lum*1.25,lum*1.7) + .05, leaf * uSpring * step(.66, vRnd) * .9); dc = mix(dc, vec3(lum*1.5,lum*1.05,lum*.8), leaf * uSnow * .75); dc = mix(dc, vec3(.8,.85,.92), uSnow * .07);` : '') + (o.detail ? `
          if (vGl > -.5 && vGl < .5) {
            float ry = vOp.y * 10.5, aa = fwidth(ry); float vis = 1. - smoothstep(.12,.5,aa);
            if (vUp > .28 && vUp < .96) { float ln = smoothstep(.0,.22,fract(ry)); float col = floor(ry); float tx = (vOp.x+vOp.z)*7. + mod(col,2.)*.5; dc *= mix(1., (.74+.3*ln) * (.9+.2*wh(vec2(col,floor(tx)))), vis); }
            else if (abs(vUp) < .28) { float row = floor(ry*1.25); float bx = (vOp.x-vOp.z)*4.2 + mod(row,2.)*.5; dc *= mix(1., .9 + .16*wh(vec2(row,floor(bx))) - .1*(1.-smoothstep(.0,.16,fract(ry*1.25))), vis); }
          }` : '') + `
          dc *= cloudShade(vWp.xz);
          float sn = uSnow * smoothstep(.3,.75,vUp) * (vGl < -.5 ? .5 : 1.) * mix(.4, .82, smoothstep(.1,.5,vWp.y)) * (.86 + .2*wn2(vWp.xz*3.)); dc = mix(dc, vec3(.86,.91,.98) * cloudShade(vWp.xz), sn * .93);
          dc *= 1. - .22 * uWet * smoothstep(-.2,.6,vUp);
          diffuseColor.rgb = dc;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vGl < -.5) roughnessFactor = .12; else roughnessFactor = mix(roughnessFactor, .38, uWet * smoothstep(.5,.95,vUp));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vGl < -.5) metalnessFactor = .75;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vGl > 1.5) totalEmissiveRadiance += vColor.rgb * (.55 + 1.75 * uNight); else if (vGl > .5) totalEmissiveRadiance += uGlow * uNight * 1.5;');
  };
  m.customProgramCacheKey = () => 'kit' + (o.sway ? 1 : 0) + (o.detail ? 1 : 0); return m;
}
