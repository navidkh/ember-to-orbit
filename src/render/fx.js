import * as THREE from 'three';
// One pooled particle system for smoke, sparks, dust, fire and fireworks.
const MAX = 1400;
export class FX {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.size = new Float32Array(MAX);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uS: { value: 600 }, uDay: { value: 1 } },
      vertexShader: 'attribute vec4 col; attribute float size; varying vec4 c; uniform float uS; void main(){ c=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(260., size*uS/-m.z); }',
      fragmentShader: 'varying vec4 c; uniform float uDay; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); bool add=c.a<0.; float al=abs(c.a)*a; vec3 k = add ? c.rgb*al*1.7 : c.rgb*al*(.3+.7*uDay); gl_FragColor=vec4(k, add?al*.55:al); }' });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points); this.p = []; this.free = MAX;
  }
  // o: v velocity, life, s0/s1 size, c colour, a alpha, add (light), g gravity, drag
  emit(x, y, z, o) { if (this.p.length < MAX) this.p.push({ x, y, z, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s0: 0.3, s1: 0.6, a: 0.6, c: [1, 1, 1], g: 0, drag: 0, ...o }); }
  smoke(p, kind) { const r = Math.random; if (kind === 3) { this.emit(p.x, p.y, p.z, { vx: (r() - 0.5) * 0.9, vz: (r() - 0.5) * 0.9, vy: 1.5, g: -4, life: 0.8, s0: 0.1, s1: 0.06, a: 0.75, c: [0.75, 0.93, 1] }); return; } const k = [[0.93, 0.92, 0.9], [0.42, 0.41, 0.42], [1, 1, 1]][kind], big = kind ? 1.6 : 0.8; this.emit(p.x + (r() - 0.5) * 0.15, p.y, p.z + (r() - 0.5) * 0.15, { vx: 0.25 + r() * 0.15, vy: 0.5 + r() * 0.35, vz: 0.1, life: 2.6 + r() * 1.6, s0: 0.22 * big, s1: 0.95 * big, a: kind === 0 ? 0.3 : 0.42, c: k }); }
  fire(p, s) { const r = Math.random; this.emit(p.x + (r() - 0.5) * 0.18 * s, p.y, p.z + (r() - 0.5) * 0.18 * s, { vy: 0.8 * s + r() * 0.5, life: 0.45 + r() * 0.3, s0: 0.42 * s, s1: 0.06, a: 0.75, add: 1, c: [1, 0.42 + r() * 0.2, 0.1] }); if (r() < 0.08) this.emit(p.x, p.y + 0.5, p.z, { vx: (r() - 0.5) * 0.4, vy: 1.2, life: 1.3, s0: 0.05, s1: 0.03, a: 1, add: 1, c: [1, 0.6, 0.2] }); }
  dust(x, z, r = 2.2, c = [0.85, 0.77, 0.62]) { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; this.emit(x + Math.cos(a) * r * 0.7, 0.2, z + Math.sin(a) * r * 0.7, { vx: Math.cos(a) * 1.7, vz: Math.sin(a) * 1.7, vy: 0.5 + Math.random() * 0.5, drag: 2.2, life: 0.8 + Math.random() * 0.4, s0: 0.35, s1: 1, a: 0.5, c }); } }
  sparkle(x, z, c = [1, 0.8, 0.35], n = 34, h = 2.5) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 0.6 + Math.random() * 1.6; this.emit(x + Math.cos(a) * r, Math.random() * h, z + Math.sin(a) * r, { vy: 1.4 + Math.random() * 1.8, life: 0.7 + Math.random() * 0.7, s0: 0.17, s1: 0.02, a: 1, add: 1, c }); } }
  burst(x, y, z, c, n = 60, sp = 7) { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), v = sp * (0.75 + Math.random() * 0.3); this.emit(x, y, z, { vx: s * Math.cos(a) * v, vy: u * v, vz: s * Math.sin(a) * v, g: -2.4, drag: 1.3, life: 1.3 + Math.random() * 0.7, s0: 0.3, s1: 0.04, a: 1, add: 1, c }); } }
  boom(x, y, z, s = 1) { for (let i = 0; i < 14; i++) this.emit(x, y, z, { vx: (Math.random() - 0.5) * 4 * s, vy: Math.random() * 3 * s, vz: (Math.random() - 0.5) * 4 * s, drag: 3, life: 0.4 + Math.random() * 0.3, s0: 0.5 * s, s1: 0.1, a: 0.9, add: 1, c: [1, 0.55, 0.15] }); for (let i = 0; i < 5; i++) this.smoke({ x, y, z }, 1); }
  tick(dt) {
    let n = 0; const P = this.p; for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt; if (p.t >= p.life) continue; P[n] = p; const k = p.t / p.life, d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z; const f = p.add ? 1 - k * k : Math.min(1, k * 6) * (1 - k); this.col[n * 4] = p.c[0]; this.col[n * 4 + 1] = p.c[1]; this.col[n * 4 + 2] = p.c[2]; this.col[n * 4 + 3] = (p.add ? -1 : 1) * p.a * f; this.size[n] = p.s0 + (p.s1 - p.s0) * k; n++; }
    P.length = n; const g = this.points.geometry; g.setDrawRange(0, n); for (const a of ['position', 'col', 'size']) g.attributes[a].needsUpdate = true;
  }
}
