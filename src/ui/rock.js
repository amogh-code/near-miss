// The asteroid up close: a loose heap of boulders in hard sunlight, built from noise.
import { THREE } from './space.js';
import { random } from '../engine/track.js';
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
const noise = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z), s = t => t * t * (3 - 2 * t), u = s(x - a), v = s(y - b), w = s(z - c), m = (p, q, t) => p + (q - p) * t; return m(m(m(hash(a, b, c), hash(a + 1, b, c), u), m(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v), m(m(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), m(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w); };
const fbm = (x, y, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= .5; } return s; };

const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function makeRock(seed = 4) {
  const rnd = random(seed), S = [1.08, .92, .84], pits = Array.from({ length: 22 }, () => { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z, .06 + .3 * rnd() ** 3]; });
  const height = (x, y, z) => { let h = 1 + .42 * (fbm(x * 1.3 + 9, y * 1.3, z * 1.3, 3) - .45) + .13 * (fbm(x * 5, y * 5 + 4, z * 5, 4) - .45); for (const p of pits) { const d = Math.hypot(x - p[0], y - p[1], z - p[2]) / p[3]; if (d < 1.5) h += p[3] * (d < 1 ? .32 * (d * d - 1) + .07 : .07 * Math.exp(-(d - 1) * 7)); } return h; };
  const g = new THREE.SphereGeometry(1, 220, 140), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); const h = height(v.x, v.y, v.z); P.setXYZ(i, v.x * h * S[0], v.y * h * S[1], v.z * h * S[2]); } g.computeVertexNormals();
  const uniforms = { sun: { value: new THREE.Vector3(-.75, .5, .45).normalize() }, near: { value: 0 }, flash: { value: 0 }, spot: { value: new THREE.Vector3(0, 0, 1) } };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: `varying vec3 n, w, o; void main() { mat4 m = modelMatrix; vec4 q = vec4(position, 1.); vec3 k = normal; 
      #ifdef USE_INSTANCING
      q = instanceMatrix * q; k = mat3(instanceMatrix) * k;
      #endif
      o = q.xyz; vec4 p = m * q; w = p.xyz; n = mat3(m) * k; gl_Position = projectionMatrix * viewMatrix * p; }`, fragmentShader: `uniform vec3 sun, spot; uniform float near, flash; varying vec3 n, w, o; ${NOISE}
    float b(vec3 p) { return n3(p * 9.) * .5 + n3(p * 21.) * .3 + n3(p * 47.) * .2 + near * n3(p * 110.) * .12; }
    void main() { vec3 N = normalize(n), V = normalize(cameraPosition - w); float e = .004; vec3 g = vec3(b(o + vec3(e, 0, 0)), b(o + vec3(0, e, 0)), b(o + vec3(0, 0, e))) - b(o); N = normalize(N - .017 * (g - dot(g, N) * N) / e);
      float a = max(dot(N, sun), 0.), c = max(dot(N, V), .05), d = max(dot(normalize(n), sun) * 4. + .3, 0.); float lit = 2. * a / (a + c) * min(1., d); float tone = .30 + .16 * n3(o * 3.) + .1 * n3(o * 30.);
      vec3 col = vec3(1., .975, .94) * tone * lit * 1.25 + .004; float r = distance(w, spot); col += flash * vec3(1., .95, .85) * .5 / (.02 + r * r * 6.); gl_FragColor = vec4(pow(col, vec3(1. / 2.2)), 1.); }` });
  const group = new THREE.Group(); group.add(new THREE.Mesh(g, mat));
  const bg = new THREE.IcosahedronGeometry(1, 2), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i); const h = .72 + .55 * noise(v.x * 1.7 + 5, v.y * 1.7, v.z * 1.7); bp.setXYZ(i, v.x * h, v.y * h, v.z * h); } bg.computeVertexNormals();
  const N = 1500, inst = new THREE.InstancedMesh(bg, mat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  for (let i = 0; i < N; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.283, k = Math.sqrt(1 - z * z), x = k * Math.cos(a), y = k * Math.sin(a), h = height(x, y, z), r = Math.min(.13, .011 * (1 - rnd()) ** -.52); v.set(x * h * S[0], y * h * S[1], z * h * S[2]).multiplyScalar(1 - r * .25); e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); s.set(r * (.8 + .6 * rnd()), r * (.6 + .5 * rnd()), r * (.7 + .5 * rnd())); inst.setMatrixAt(i, m.compose(v, q, s)); } group.add(inst);
  return { group, uniforms, dispose() { g.dispose(); bg.dispose(); mat.dispose(); inst.dispose(); } };
}
// The splash: a cone of rock thrown back out of the hole.
export function makeSplash(seed = 3, count = 26000) {
  const rnd = random(seed), pos = new Float32Array(count * 3), size = new Float32Array(count); for (let i = 0; i < count; i++) { const a = rnd() * 6.283, ang = .72 + .22 * (rnd() - .5) + .16 * rnd() * Math.sin(a * 5), v = .05 + .95 * rnd() ** 2.2; pos.set([Math.sin(ang) * Math.cos(a) * v, Math.sin(ang) * Math.sin(a) * v, Math.cos(ang) * v], 3 * i); size[i] = .6 + 2.4 * rnd() ** 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, dpr: { value: 1 } }, vertexShader: `attribute float size; uniform float t, dpr; varying float a; void main() { vec3 p = position * t * 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); gl_PointSize = dpr * size * clamp(5. / gl_Position.w, .8, 3.) * 1.5; a = (.75 - .4 * length(position)) * smoothstep(0., .05, t) * exp(-t * .12); }`, fragmentShader: `varying float a; void main() { vec2 c = gl_PointCoord - .5; if (dot(c, c) > .25) discard; gl_FragColor = vec4(vec3(1., .97, .92) * a * .55, 1.); }` });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; return { pts, mat, dispose() { g.dispose(); mat.dispose(); } };
}
