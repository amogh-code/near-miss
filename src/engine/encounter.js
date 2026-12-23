// What happens when asteroids meet Earth: who hits, where, when, and by how much the rest miss.
import { AIR_TOP, GM, R_EARTH } from './constants.js';
import { toEquator, apply, earthMatrix, toGeodetic } from './frames.js';
import { cross, dot, len, mul, sub, unit } from './vector.js';

// The target plane: a sheet through Earth's centre, square to the way in. "aim" is where a straight path would cross it.
// late > 0 means the asteroid crosses Earth's track after Earth has gone by.
export function targetPlane(r, v, earthV) {
  const mu = GM.earth, d = len(r), v2 = dot(v, v), vinf = Math.sqrt(Math.max(1e-6, v2 - 2 * mu / d)), h = cross(r, v);
  const e = sub(mul(cross(v, h), 1 / mu), mul(r, 1 / d)), ecc = len(e), ê = mul(e, 1 / ecc), q = cross(unit(h), ê);
  const s = Math.sqrt(1 - 1 / (ecc * ecc)), S = [0, 1, 2].map(i => ê[i] / ecc + s * q[i]);
  const b = mul(cross(S, h), 1 / vinf);
  const across = sub(earthV, mul(S, dot(earthV, S))), slide = len(across), zeta = mul(across, -1 / slide), xi = cross(zeta, S);
  const x = dot(b, xi), z = dot(b, zeta), capture = R_EARTH * Math.sqrt(1 + 2 * mu / (R_EARTH * vinf * vinf));
  return { x, z, b: len(b), vinf, capture, late: z / slide, slide, axes: { S, xi, zeta }, perigee: mu / (vinf * vinf) * (ecc - 1) };
}

// Runs a batch until it has met Earth. window: [from, to] in which a meeting counts.
export function meetEarth(sim, states, t0, window, { onStep, options } = {}) {
  const count = states.length / 6, out = Array.from({ length: count }, () => null), eph = sim.eph;
  const rel = new Float64Array(6), e0 = new Float64Array(3), y = new Float64Array(6);
  const look = (step, i, time) => {
    step.at(time, i, y); eph.position(3, time, e0);
    const ev = eph.velocity('earth', time);
    for (let c = 0; c < 3; c++) { rel[c] = y[c] - e0[c]; rel[c + 3] = y[c + 3] - ev[c]; }
    return rel;
  };
  const altitude = (r, time) => toGeodetic(apply(earthMatrix(time), toEquator(r))).alt;
  const end = sim.run(states, t0, window[1], step => {
    if (step.end >= window[0]) {
      const a = Math.max(step.t, window[0]), b = step.end;
      const ea = eph.get('earth', a), va = eph.velocity('earth', a), eb = eph.get('earth', b), vb = eph.velocity('earth', b);
      for (let i = 0; i < count; i++) {
        if (step.dead[i]) continue;
        const o = 6 * i, near = Math.hypot(step.y[o] - ea[0], step.y[o + 1] - ea[1], step.y[o + 2] - ea[2]);
        if (near > 4e7) continue;
        const A = a === step.t ? step.y.subarray(o, o + 6) : step.at(a, i), da = (A[0] - ea[0]) * (A[3] - va[0]) + (A[1] - ea[1]) * (A[4] - va[1]) + (A[2] - ea[2]) * (A[5] - va[2]);
        const N = step.next, db = (N[o] - eb[0]) * (N[o + 3] - vb[0]) + (N[o + 1] - eb[1]) * (N[o + 4] - vb[1]) + (N[o + 2] - eb[2]) * (N[o + 5] - vb[2]);
        const farB = Math.hypot(N[o] - eb[0], N[o + 1] - eb[1], N[o + 2] - eb[2]), turning = da < 0 && db >= 0;
        if (!turning && farB > R_EARTH + 400) continue;
        let lo = a, hi = b;                                    // closest point, by halving
        if (turning) { for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2, r = look(step, i, m); if (r[0] * r[3] + r[1] * r[4] + r[2] * r[5] < 0) lo = m; else hi = m; } } else { lo = hi = b; }
        const best = look(step, i, hi).slice(), dmin = Math.hypot(best[0], best[1], best[2]);
        if (dmin < R_EARTH + AIR_TOP + 30 && altitude(best, hi) < AIR_TOP) {
          let p = a, q = hi;
          for (let k = 0; k < 45; k++) { const m = (p + q) / 2; if (altitude(look(step, i, m), m) > AIR_TOP) p = m; else q = m; }
          const s = Array.from(look(step, i, q)); out[i] = { hit: true, t: q, r: s.slice(0, 3), v: s.slice(3), distance: 0 };
          step.kill(i);
        } else if (turning && (!out[i] || dmin < out[i].distance)) out[i] = { hit: false, t: hi, r: Array.from(best.slice(0, 3)), v: Array.from(best.slice(3)), distance: dmin };
      }
    }
    if (onStep) onStep(step);
    return !step.dead.every(Boolean);
  }, options);
  for (const m of out) if (m) m.plane = targetPlane(m.r, m.v, eph.velocity('earth', m.t));
  out.steps = end.steps;
  return out;
}
