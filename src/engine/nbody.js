// Moves asteroids through the solar system. Every asteroid in a batch feels the Sun, eight planets, the Moon
// and three big asteroids, Einstein's correction for the Sun, Earth's bulge, and sunlight's push if given.
// Method: Dormand-Prince order 8 with automatic step size and a 7th-order curve inside each step.
import { AU, C_LIGHT, DAY, GM, J2_EARTH, OBLIQUITY, R_EARTH } from './constants.js';
import { ORDER } from './ephemeris.js';
import { A, B, C, D, E3, E5, STAGES } from './dop853-coefficients.js';

const MU = ORDER.map(n => GM[n]), BODIES = ORDER.length, EARTH = 9, C2 = C_LIGHT * C_LIGHT;
const SIN_E = Math.sin(OBLIQUITY), COS_E = Math.cos(OBLIQUITY);

export class NBody {
  // ephemeris: Ephemeris.  sunlight: { a1, a2 } in km/s2 at 1 au.
  // thrust: { from, to, size, sign } a steady pull along the asteroid's motion, km/s2 (gravity tractor).
  constructor(ephemeris, { sunlight = null, thrust = null, precision = 1 } = {}) {
    this.eph = ephemeris; this.sunlight = sunlight; this.thrust = thrust; this.precision = precision;
    this.where = new Float64Array(3 * BODIES);
  }

  derivative(t, y, k, count, dead) {
    const p = this.eph.all(t, this.where), { sunlight, thrust } = this;
    const pushing = thrust && t >= thrust.from && t < thrust.to;
    for (let i = 0; i < count; i++) {
      const o = 6 * i;
      if (dead && dead[i]) { k.fill(0, o, o + 6); continue; }
      const x = y[o], q = y[o + 1], z = y[o + 2], vx = y[o + 3], vy = y[o + 4], vz = y[o + 5];
      let ax = 0, ay = 0, az = 0;
      for (let b = 0, j = 0; b < BODIES; b++, j += 3) {
        const dx = p[j] - x, dy = p[j + 1] - q, dz = p[j + 2] - z, r2 = dx * dx + dy * dy + dz * dz, f = MU[b] / (r2 * Math.sqrt(r2));
        ax += dx * f; ay += dy * f; az += dz * f;
      }
      // Sun: general relativity (the term that turns Mercury's orbit), and sunlight.
      const sx = x - p[0], sy = q - p[1], sz = z - p[2], r2 = sx * sx + sy * sy + sz * sz, r = Math.sqrt(r2), rv = sx * vx + sy * vy + sz * vz;
      const g = MU[0] / (C2 * r2 * r), gr = g * (4 * MU[0] / r - (vx * vx + vy * vy + vz * vz)), gv = 4 * g * rv;
      ax += gr * sx + gv * vx; ay += gr * sy + gv * vy; az += gr * sz + gv * vz;
      if (sunlight) {
        const s = AU * AU / r2, tx = vx - rv * sx / r2, ty = vy - rv * sy / r2, tz = vz - rv * sz / r2, tn = Math.sqrt(tx * tx + ty * ty + tz * tz);
        const a1 = sunlight.a1 * s / r, a2 = sunlight.a2 * s / tn;
        ax += a1 * sx + a2 * tx; ay += a1 * sy + a2 * ty; az += a1 * sz + a2 * tz;
      }
      if (pushing) { const f = thrust.size * thrust.sign / Math.sqrt(vx * vx + vy * vy + vz * vz); ax += f * vx; ay += f * vy; az += f * vz; }
      // Earth is not a ball: its bulge matters close in.
      const ex = x - p[EARTH], ey = q - p[EARTH + 1], ez = z - p[EARTH + 2], e2 = ex * ex + ey * ey + ez * ez;
      if (e2 < 4e12) {
        const up = ey * SIN_E + ez * COS_E, u2 = up * up / e2, f = 1.5 * J2_EARTH * MU[3] * R_EARTH * R_EARTH / (e2 * e2 * Math.sqrt(e2));
        const m = f * (5 * u2 - 1), w = -2 * f * up;
        ax += m * ex; ay += m * ey + w * SIN_E; az += m * ez + w * COS_E;
      }
      k[o] = vx; k[o + 1] = vy; k[o + 2] = vz; k[o + 3] = ax; k[o + 4] = ay; k[o + 5] = az;
    }
  }

  // Runs states (6 numbers each, km and km/s) from t0 to t1. onStep(step) may return false to stop early.
  run(states, t0, t1, onStep, { firstStep = 5 * DAY, maxStep = 40 * DAY } = {}) {
    const size = states.length, count = size / 6, way = Math.sign(t1 - t0) || 1;
    const scP = 1e-3 * this.precision, scV = 1e-10 * this.precision;
    let y = Float64Array.from(states), next = new Float64Array(size);
    const mid = new Float64Array(size), dead = new Uint8Array(count);
    const K = Array.from({ length: STAGES + 4 }, () => new Float64Array(size));
    let t = t0, h = way * Math.min(firstStep, Math.abs(t1 - t0)), steps = 0, rejected = false;
    this.derivative(t, y, K[0], count, dead);
    while ((t1 - t) * way > 1e-6 && steps < 200000) {
      if ((t + h - t1) * way > 0) h = t1 - t;
      for (let s = 1; s < STAGES; s++) {
        const row = A[s];
        for (let j = 0; j < size; j++) { let sum = 0; for (let m = 0; m < s; m++) { const c = row[m]; if (c !== 0) sum += c * K[m][j]; } mid[j] = y[j] + h * sum; }
        this.derivative(t + C[s] * h, mid, K[s], count, dead);
      }
      for (let j = 0; j < size; j++) { let sum = 0; for (let m = 0; m < STAGES; m++) sum += B[m] * K[m][j]; next[j] = y[j] + h * sum; }
      this.derivative(t + h, next, K[STAGES], count, dead);
      let worst = 0;
      for (let i = 0; i < count; i++) {
        if (dead[i]) continue;
        let e5 = 0, e3 = 0;
        for (let c = 0; c < 6; c++) {
          const j = 6 * i + c, sc = c < 3 ? scP : scV; let a = 0, b = 0;
          for (let m = 0; m <= STAGES; m++) { a += E5[m] * K[m][j]; b += E3[m] * K[m][j]; }
          e5 += (a / sc) ** 2; e3 += (b / sc) ** 2;
        }
        const e = e5 === 0 ? 0 : Math.abs(h) * e5 / Math.sqrt((e5 + 0.01 * e3) * 6);
        if (e > worst) worst = e;
      }
      if (worst > 1) { h *= Math.max(0.2, 0.9 * worst ** (-1 / 8)); rejected = true; continue; }
      steps++;
      const step = new Step(this, t, h, y, next, K, count, dead);
      const go = onStep ? onStep(step) : true;
      let grow = worst === 0 ? 6 : Math.min(6, 0.9 * worst ** (-1 / 8));
      if (rejected) grow = Math.min(1, grow);
      rejected = false;
      t += h;
      const swap = y; y = next; next = swap;
      const k0 = K[0]; K[0] = K[STAGES]; K[STAGES] = k0;
      if (step.killed) for (let i = 0; i < count; i++) if (dead[i]) K[0].fill(0, 6 * i, 6 * i + 6);
      h = way * Math.min(Math.abs(h * grow), maxStep);
      if (go === false) break;
    }
    return { t, states: y, dead, steps };
  }
}

// One accepted step. at(time, i, out) reads asteroid i anywhere inside it.
class Step {
  constructor(sim, t, h, y, next, K, count, dead) { Object.assign(this, { sim, t, h, y, next, K, count, dead, F: null, killed: false }); }
  get end() { return this.t + this.h; }
  kill(i) { this.dead[i] = 1; this.killed = true; }

  curve() {
    const { K, y, next, h, t, count } = this, size = y.length, mid = new Float64Array(size);
    for (let s = STAGES + 1; s < STAGES + 4; s++) {
      const row = A[s];
      for (let j = 0; j < size; j++) { let sum = 0; for (let m = 0; m < s; m++) { const c = row[m]; if (c !== 0) sum += c * K[m][j]; } mid[j] = y[j] + h * sum; }
      this.sim.derivative(t + C[s] * h, mid, K[s], count, this.dead);
    }
    const F = Array.from({ length: 7 }, () => new Float64Array(size));
    for (let j = 0; j < size; j++) {
      const dy = next[j] - y[j];
      F[0][j] = dy; F[1][j] = h * K[0][j] - dy; F[2][j] = 2 * dy - h * (K[STAGES][j] + K[0][j]);
      for (let r = 0; r < 4; r++) { let sum = 0; const row = D[r]; for (let m = 0; m < STAGES + 4; m++) { const c = row[m]; if (c !== 0) sum += c * K[m][j]; } F[3 + r][j] = h * sum; }
    }
    return F;
  }

  at(time, i, out = new Float64Array(6)) {
    const F = this.F || (this.F = this.curve()), x = (time - this.t) / this.h;
    for (let c = 0; c < 6; c++) {
      const j = 6 * i + c; let v = 0;
      for (let r = 6; r >= 0; r--) v = (v + F[r][j]) * ((6 - r) % 2 === 0 ? x : 1 - x);
      out[c] = v + this.y[j];
    }
    return out;
  }
}
