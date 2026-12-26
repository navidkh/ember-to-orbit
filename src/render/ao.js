// Soft contact shadows computed from the depth buffer: one pass to measure, one to blur and apply.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class AOPass extends Pass {
  constructor(cam) {
    super(); this.cam = cam; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.u = { tD: { value: null }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uR: { value: 1.15 }, uPx: { value: new THREE.Vector2() } };
    this.a = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform highp sampler2D tD; uniform mat4 uP, uI; uniform float uR; uniform vec2 uPx;
      vec3 pos(vec2 uv){ float d = texture2D(tD, uv).r; vec4 p = uI * vec4(vec3(uv, d)*2.-1., 1.); return p.xyz/p.w; }
      void main(){ float d0 = texture2D(tD, vUv).r; if (d0 > .99995) { gl_FragColor = vec4(1.); return; }
        vec3 p = pos(vUv); vec3 r1 = pos(vUv+vec2(uPx.x,0.))-p, r2 = p-pos(vUv-vec2(uPx.x,0.)), u1 = pos(vUv+vec2(0.,uPx.y))-p, u2 = p-pos(vUv-vec2(0.,uPx.y));
        vec3 n = normalize(cross(abs(r1.z)<abs(r2.z)?r1:r2, abs(u1.z)<abs(u2.z)?u1:u2)); float rot = 6.283*fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00584)))); float scr = uR * uP[1][1] / -p.z * .5; float o = 0.;
        for (int i=0;i<18;i++) { float f = (float(i)+.5)/18., a = rot + float(i)*2.39996; vec2 off = vec2(cos(a)*uP[0][0]/uP[1][1], sin(a)) * f * scr; vec3 v = pos(vUv+off) - p; float l = length(v); o += max(0., dot(n, v)/(l+.0001) - .12) * smoothstep(uR*1.5, uR*.35, l); }
        gl_FragColor = vec4(vec3(clamp(1. - o/18.*2.3, 0., 1.)), 1.); }` }));
    this.v = { tC: { value: null }, tA: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uN: { value: 0.5 }, uF: { value: 900 }, uK: { value: 1 } };
    this.b = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: this.v, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv; uniform sampler2D tC, tA; uniform highp sampler2D tD; uniform vec2 uPx; uniform float uN, uF, uK; float lin(float d){ return uN*uF/(uF-d*(uF-uN)); }
      void main(){ float z = lin(texture2D(tD,vUv).r), s=0., w=0.; for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++){ vec2 q=vUv+vec2(float(x),float(y))*uPx; float k = 1./(1.+abs(lin(texture2D(tD,q).r)-z)*5.); s+=texture2D(tA,q).r*k; w+=k; } float ao = mix(s/w, 1., smoothstep(70.,190.,z)); vec4 c = texture2D(tC,vUv); ao = mix(1., ao, uK * (1.-smoothstep(1.2,3.,max(c.r,max(c.g,c.b))))); gl_FragColor = vec4(c.rgb * mix(vec3(.16,.13,.2)+ao*.0, vec3(1.), ao), c.a); }` }));
  }
  setSize(w, h) { const a = Math.max(2, Math.round(w * 0.6)), b = Math.max(2, Math.round(h * 0.6)); this.rt.setSize(a, b); this.v.uPx.value.set(1 / a, 1 / b); this.u.uPx.value.set(1 / w, 1 / h); }
  render(r, write, read) { this.u.tD.value = this.v.tD.value = read.depthTexture; this.u.uP.value.copy(this.cam.projectionMatrix); this.u.uI.value.copy(this.cam.projectionMatrixInverse); r.setRenderTarget(this.rt); this.a.render(r); this.v.tC.value = read.texture; this.v.tA.value = this.rt.texture; this.v.uN.value = this.cam.near; this.v.uF.value = this.cam.far; r.setRenderTarget(this.renderToScreen ? null : write); this.b.render(r); }
  dispose() { this.rt.dispose(); this.a.material.dispose(); this.b.material.dispose(); this.a.dispose(); this.b.dispose(); }
}
