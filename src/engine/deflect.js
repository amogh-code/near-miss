// Changing an asteroid's mind: how far a push at any time moves the arrival, and which rockets can deliver it.
import { AU, DAY, GM } from './constants.js';
import { targetPlane } from './encounter.js';
import { cross, dot, len, mul, sub, unit } from './vector.js';

// Follows the asteroid with six near-copies, once. Afterwards asking "what would a push at time t do?" is instant.
export class Sensitivity {
  constructor(sim, state0, t0, tImpact, every = 5 * DAY) {
    this.sim = sim;
    const nudge = [20, 20, 20, 2e-6, 2e-6, 2e-6], all = new Float64Array(42);
    for (let i = 0; i < 7; i++) { all.set(state0, 6 * i); if (i) all[6 * i + i - 1] += nudge[i - 1]; }
    this.t0 = t0; this.every = every; this.samples = []; this.tImpact = tImpact;
    let next = t0; const stop = tImpact - 2 * DAY, out = new Float64Array(6);
    const take = (t, get) => {
      const x = Array.from(get(0)), phi = Array.from({ length: 6 }, () => new Float64Array(6));
      for (let k = 0; k < 6; k++) { const y = get(k + 1); for (let r = 0; r < 6; r++) phi[r][k] = (y[r] - x[r]) / nudge[k]; }
      this.samples.push({ t, x, phi });
    };
    take(t0, i => all.subarray(6 * i, 6 * i + 6)); next += every;
    const end = sim.run(all, t0, stop, step => { while (next <= step.end && next < stop) { take(next, i => step.at(next, i, out)); next += every; } }, { maxStep: 20 * DAY });
    // Aim points: each copy's straight-line crossing of the target plane, two days out.
    const e = sim.eph.state('earth', stop), aims = [];
    for (let i = 0; i < 7; i++) { const s = end.states.subarray(6 * i, 6 * i + 6); aims.push(targetPlane([s[0] - e[0], s[1] - e[1], s[2] - e[2]], [s[3] - e[3], s[4] - e[4], s[5] - e[5]], e.slice(3))); }
    // copies share one set of axes
    const ref = aims[0].axes; this.axes = ref;
    const p = i => { const { S } = aims[i].axes, v = [0, 1, 2].map(c => aims[i].x * aims[i].axes.xi[c] + aims[i].z * aims[i].axes.zeta[c]); return [dot(v, ref.xi), dot(v, ref.zeta), S]; };
    const base = p(0); this.dx0 = new Float64Array(6); this.dz0 = new Float64Array(6);
    for (let k = 0; k < 6; k++) { const q = p(k + 1); this.dx0[k] = (q[0] - base[0]) / nudge[k]; this.dz0[k] = (q[1] - base[1]) / nudge[k]; }
    this.aim = aims[0];
    // Motion under gravity keeps its volume, so the reverse of phi is phi itself, rearranged. No inversion needed.
    const push = (d, phi) => [0, 1, 2].map(j => { let q = 0; for (let k = 0; k < 3; k++) q += d[k + 3] * phi[j][k] - d[k] * phi[j][k + 3]; return q; });
    for (const s of this.samples) { s.sx = push(this.dx0, s.phi); s.sz = push(this.dz0, s.phi); }
  }
  // Interpolates state and push-sensitivity (km on the target plane per km/s) at time t.
  at(t) {
    const S = this.samples, f = Math.max(0, Math.min(S.length - 1.000001, (t - this.t0) / this.every)), i = Math.floor(f), u = f - i, a = S[i], b = S[i + 1], h = this.every;
    const h00 = (1 + 2 * u) * (1 - u) ** 2, h10 = u * (1 - u) ** 2, h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
    const r = [0, 1, 2].map(c => h00 * a.x[c] + h10 * h * a.x[c + 3] + h01 * b.x[c] + h11 * h * b.x[c + 3]);
    const g = k => [0, 1, 2].map(c => k(a)[c] * (1 - u) + k(b)[c] * u);
    const d00 = (6 * u * u - 6 * u) / h, d10 = 3 * u * u - 4 * u + 1, d11 = 3 * u * u - 2 * u;
    const v = [0, 1, 2].map(c => d00 * (a.x[c] - b.x[c]) + d10 * a.x[c + 3] + d11 * b.x[c + 3]);
    return { r, v, sx: g(s => s.sx), sz: g(s => s.sz) };
  }
  // The exact state at time t, for restarting the full simulation after a push.
  exact(t) { const s = this.samples[Math.max(0, Math.min(this.samples.length - 1, Math.floor((t - this.t0) / this.every)))]; return t - s.t < 1 ? s.x.slice() : Array.from(this.sim.run(s.x, s.t, t).states); }
  // Where the aim point goes after a push dv (km/s vector) at time t.
  shift(t, dv) { const s = this.at(t); return { x: dot(s.sx, dv), z: dot(s.sz, dv) }; }
}

// Lambert's problem: the path from r1 to r2 (km from the Sun) in dt seconds. Returns [v1, v2] or null.
export function lambert(r1, r2, dt, mu = GM.sun) {
  const a = len(r1), b = len(r2), c = cross(r1, r2); let cosd = dot(r1, r2) / (a * b), turn = Math.acos(Math.max(-1, Math.min(1, cosd))); if (c[2] < 0) turn = 2 * Math.PI - turn;
  const A = Math.sin(turn) * Math.sqrt(a * b / (1 - Math.cos(turn))); if (Math.abs(A) < 1e-3) return null;
  let lo = -4 * Math.PI ** 2, hi = 4 * Math.PI ** 2 - 1e-6, z = 0, y = 0;
  const stumpff = z => z > 1e-6 ? [(1 - Math.cos(Math.sqrt(z))) / z, (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / Math.sqrt(z) ** 3] : z < -1e-6 ? [(Math.cosh(Math.sqrt(-z)) - 1) / -z, (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / Math.sqrt(-z) ** 3] : [1 / 2 - z / 24, 1 / 6 - z / 120];
  for (let i = 0; i < 60; i++) {
    z = (lo + hi) / 2; const [C, S] = stumpff(z); y = a + b + A * (z * S - 1) / Math.sqrt(C);
    if (y < 0) { lo = z; continue; }
    const x = Math.sqrt(y / C), t = (x ** 3 * S + A * Math.sqrt(y)) / Math.sqrt(mu); if (t < dt) lo = z; else hi = z;
  }
  if (y <= 0) return null;
  const f = 1 - y / a, g = A * Math.sqrt(y / mu), gd = 1 - y / b;
  return [mul(sub(r2, mul(r1, f)), 1 / g), mul(sub(mul(r2, gd), r1), 1 / g)];
}

// Falcon Heavy, fully expended: kg it can throw against launch energy C3 (NASA launch services figures).
const LIFT = [15010, 12345, 10115, 8225, 6640, 5280, 4100, 3080, 2195, 1425, 770];
export function payload(c3) { if (c3 >= 100) return 0; const f = Math.max(0, c3) / 10, i = Math.floor(f); return LIFT[i] + (LIFT[i + 1] - LIFT[i]) * (f - i); }

// One mission: leave at t1, hit at t2. mass kg of the asteroid, splash = momentum multiplier.
export function mission(eph, sens, t1, t2, { mass, splash }) {
  if (t2 - t1 < 60 * DAY) return null;
  const s1 = eph.state('sun', t1), s2 = eph.state('sun', t2), e = eph.state('earth', t1), a = sens.at(t2);
  const p = lambert([0, 1, 2].map(i => e[i] - s1[i]), [0, 1, 2].map(i => a.r[i] - s2[i]), t2 - t1); if (!p) return null;
  const out = [0, 1, 2].map(i => p[0][i] - (e[i + 3] - s1[i + 3])), into = [0, 1, 2].map(i => p[1][i] - (a.v[i] - s2[i + 3]));
  const c3 = dot(out, out), kg = payload(c3), speed = len(into), dv = mul(into, splash * kg / mass), move = sens.shift(t2, dv);
  return { t1, t2, c3, kg, speed, dv, push: len(dv), ...move, path: p, along: dot(dv, unit(a.v)) };
}

// Points along the flight, for drawing (km from the Sun).
export function flight(eph, m, n = 80) {
  const s = eph.state('sun', m.t1), e = eph.state('earth', m.t1); let r = [0, 1, 2].map(i => e[i] - s[i]), v = m.path[0].slice(); const pts = [r], N = n * 6, h = (m.t2 - m.t1) / N;
  const acc = r => mul(r, -GM.sun / len(r) ** 3);
  for (let i = 1; i <= N; i++) { const a = acc(r), vh = v.map((q, c) => q + a[c] * h / 2); r = r.map((q, c) => q + vh[c] * h); const b = acc(r); v = vh.map((q, c) => q + b[c] * h / 2); if (i % 6 === 0) pts.push(r); }
  return pts;
}
export const ballMass = (metres, density) => density * Math.PI / 6 * metres ** 3;
export const escapeSpeed = (metres, density) => metres / 2 * Math.sqrt(8 / 3 * Math.PI * 6.6743e-11 * density); // m/s
// Energy per kg that shatters a rock of this size (Benz & Asphaug 1999, basalt hit at 5 km/s), J/kg.
export function shatter(metres, density) { const R = metres * 50; return (9e7 * R ** -.36 + .5 * density / 1000 * R ** 1.36) / 1e4; }
