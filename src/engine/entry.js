// The last seconds: air breaks the rock, the rock's energy becomes a blast. SI units inside.
// Break-up: spreading-fragment model (Hills & Goda 1993; Chyba 1993). Blast, crater: Collins, Melosh & Marcus 2005.
const G0 = 9.81, SEA = 1.225, H = 7160, CD = 1, MT = 4.184e15;
const DEG = Math.PI / 180;

export function airDensity(z) { return z > 100000 ? 0 : SEA * Math.exp(-z / (z < 11000 ? 9300 : 6700) + (z < 11000 ? 0 : 11000 / 6700 - 11000 / 9300)); }

// size m, density kg/m3, speed km/s, angle degrees above the horizon, strength MPa at which it gives way.
export function fall({ size, density, speed, angle, strength = 2, ablation = 1e-8, spread = 7, scatter = 1.5 }) {
  let v = speed * 1000, m = density * Math.PI / 6 * size ** 3, z = 100000, r = size / 2, vr = 0, t = 0, broken = 0, th = angle * DEG;
  const E0 = .5 * m * v * v, path = [[z, v, E0, r]], glow = []; let peak = 0, burst = 0, lastE = E0; const m0 = m, r0 = r;
  while (z > 0 && v > 300 && t < 400) {
    const q = airDensity(z) * v * v, dt = Math.min(.05, 100 / v), A = Math.PI * r * r;
    if (!broken && q > strength * 1e6) broken = z;
    if (broken && r < spread * r0) { vr = Math.sqrt(scatter * airDensity(z) / density) * v; r = Math.min(spread * r0, r + vr * dt); }
    v += (-CD * q * A / (2 * m) * 1 + G0 * Math.sin(th)) * dt; m = Math.max(m0 * .001, m - .5 * ablation * 2 * q * v * A * dt * .5);
    th += Math.cos(th) * (G0 / v - v / 6.371e6) * dt; const dz = v * Math.sin(th) * dt; z -= dz; t += dt;
    const E = .5 * m * v * v, rate = (lastE - E) / dz; lastE = E; glow.push([z, rate * 1000 / MT, E]);
    if (rate > peak) { peak = rate; burst = z; } path.push([z, v, E, r]);
    if (E < E0 * 1e-4) break;
  }
  const last = path[path.length - 1], ground = last[0] <= 0 ? last[2] / E0 : 0, vg = last[0] <= 0 ? last[1] : 0;
  return { energy: E0 / MT, mass: m0, broken: broken / 1000, burst: ground > .5 ? 0 : burst / 1000, ground, groundSpeed: vg / 1000, seconds: t, glow, path };
}

export const LEVELS = [
  { psi: 1, pa: 6895, share: .1, word: 'Windows break' },
  { psi: 2, pa: 13790, share: .3, word: 'Walls crack' },
  { psi: 4, pa: 27579, share: .6, word: 'Homes fall' },
  { psi: 10, pa: 68948, share: 1, word: 'Nothing stands' },
];

// Peak overpressure (Pa) at ground distance r (m) from a burst of kt kilotons at height zb (m).
export function pressure(r, kt, zb) {
  const s = Math.cbrt(kt), r1 = Math.max(1, r / s), z1 = zb / s, mach = z1 < 550 ? 550 * z1 / (1.2 * (550 - z1)) : Infinity;
  const over = () => { const rx = 289 + .65 * z1; return 75000 * rx / (4 * r1) * (1 + 3 * (rx / r1) ** 1.3); };
  if (z1 < 1) { const rx = 290; return 75000 * rx / (4 * r1) * (1 + 3 * (rx / r1) ** 1.3); }
  const regular = 3.14e11 * z1 ** -2.6 * Math.exp(-34.87 * z1 ** -1.73 * r1);
  return r1 > mach ? over() : regular;
}
// Ground distance (km) out to which the blast reaches pa.
export function reach(pa, kt, zb) {
  let out = 0; for (let i = 0; i < 240; i++) { const r = 100 * Math.exp(i * .04); if (pressure(r, kt, zb) >= pa) out = r; }
  if (!out && pressure(1, kt, zb) < pa) return 0;
  let lo = out || 1, hi = lo * 1.05; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (pressure(m, kt, zb) >= pa) lo = m; else hi = m; } return lo / 1000;
}
export const soundDelay = (km, burst = 0) => Math.hypot(km, burst) / .33;

// Final crater diameter in km on sedimentary rock.
export function crater(size, density, speed, angle, target = 2500) {
  const d = 1.161 * Math.cbrt(density / target) * size ** .78 * (speed * 1000) ** .44 * G0 ** -.22 * Math.cbrt(Math.sin(angle * DEG)) / 1000;
  return d * 1.25 < 3.2 ? d * 1.25 : 1.17 * d ** 1.13 / 3.2 ** .13;
}
export function strike(rock) {
  const f = fall(rock), kt = f.energy * 1000 * (f.ground > .5 ? f.ground : 1);
  const rings = LEVELS.map(l => ({ ...l, km: reach(l.pa, kt, f.burst * 1000) }));
  return { ...f, rings, crater: f.ground > .1 && f.groundSpeed > 1 ? crater(rock.size * Math.cbrt(f.path[f.path.length - 1][2] / (.5 * f.mass * (f.groundSpeed * 1000) ** 2) || 1), rock.density, f.groundSpeed, rock.angle) : 0 };
}
