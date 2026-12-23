// What we know after so many nights of watching: a cloud of possible orbits that shrinks.
import { DAY } from './constants.js';
const ARCSEC = Math.PI / 648000;

export function random(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.normal = () => Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); return f; }

export function invert(M) {
  const n = M.length, A = M.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c]; for (let k = 0; k < 2 * n; k++) A[c][k] /= d;
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; if (f) for (let k = 0; k < 2 * n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map(r => r.slice(n));
}
export function cholesky(M) { const n = M.length, L = M.map(r => r.map(() => 0)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = M[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(1e-30, s)) : s / L[j][j]; } return L; }
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
export const between = (a, b, mean, sd) => .5 * (erf((b - mean) / sd / Math.SQRT2) - erf((a - mean) / sd / Math.SQRT2));

// nights: days after t0 on which it is measured. truth: the real aim point (z, km). Returns one entry per night count.
export function watch(sim, sens, state0, t0, nights, { truth = 0, seed = 7, blur = .2, perNight = 4 } = {}) {
  const nudge = [2000, 2000, 2000, 1e-3, 1e-3, 1e-3], all = new Float64Array(42), rnd = random(seed), X = [1e7, 1e7, 1e7, 1, 1, 1]; // work in scaled units
  for (let i = 0; i < 7; i++) { all.set(state0, 6 * i); if (i) all[6 * i + i - 1] += nudge[i - 1]; }
  const N = Array.from({ length: 6 }, (_, i) => Array.from({ length: 6 }, (_, j) => i === j ? (i < 3 ? 1 / (4e7 / 1e7) ** 2 : 1 / 8 ** 2) : 0)), g = new Array(6).fill(0);
  const out = []; let t = t0, y = all;
  for (const night of nights) {
    const time = t0 + night * DAY; if (Math.abs(time - t) > 1) { y = sim.run(y, t, time).states; t = time; }
    const e = sim.eph.get('earth', time), sky = i => { const o = 6 * i, x = y[o] - e[0], q = y[o + 1] - e[1], z = y[o + 2] - e[2]; return [Math.atan2(q, x), Math.asin(z / Math.hypot(x, q, z))]; };
    const s0 = sky(0), H = [[], []], c = Math.cos(s0[1]);
    for (let k = 0; k < 6; k++) { const s = sky(k + 1); let a = s[0] - s0[0]; if (a > 3) a -= 2 * Math.PI; if (a < -3) a += 2 * Math.PI; H[0][k] = a * c / nudge[k] * X[k]; H[1][k] = (s[1] - s0[1]) / nudge[k] * X[k]; }
    const w = perNight / (blur * ARCSEC) ** 2;
    for (const h of H) { const miss = rnd.normal() / Math.sqrt(w); for (let i = 0; i < 6; i++) { g[i] += h[i] * w * miss; for (let j = 0; j < 6; j++) N[i][j] += h[i] * h[j] * w; } }
    const C = invert(N), dz = Array.from(sens.dz0, (d, i) => d * X[i]), dx = Array.from(sens.dx0, (d, i) => d * X[i]);
    const off = C.map(r => r.reduce((s, q, i) => s + q * g[i], 0)), quad = (a, b) => a.reduce((s, q, i) => s + q * C[i].reduce((u, p, j) => u + p * b[j], 0), 0);
    const mean = truth + dz.reduce((s, q, i) => s + q * off[i], 0), sd = Math.sqrt(quad(dz, dz)), sdx = Math.sqrt(quad(dx, dx)), slope = quad(dx, dz) / quad(dz, dz);
    const L = cholesky(C), d = Math.hypot(...[0, 1, 2].map(i => y[i] - e[i]));
    out.push({ night, mean, sd, slope, wide: Math.sqrt(Math.max(0, sdx ** 2 - slope ** 2 * sd ** 2)), odds: between(-sens.aim.capture, sens.aim.capture, mean, sd), distance: d,
      clone: r => { const n = [0, 1, 2, 3, 4, 5].map(() => r.normal()); return Array.from(state0, (s, i) => s + X[i] * (off[i] + L[i].reduce((u, p, j) => u + p * n[j], 0))); } });
  }
  return out;
}
