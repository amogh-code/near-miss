// Turns positions in space into places on the ground.
import { DAY, OBLIQUITY, R_EARTH, R_POLE, tToJd, tdbMinusUtc } from './constants.js';
import { len } from './vector.js';

const DEG = Math.PI / 180, CE = Math.cos(OBLIQUITY), SE = Math.sin(OBLIQUITY);
export const toEquator = v => [v[0], v[1] * CE - v[2] * SE, v[1] * SE + v[2] * CE];
export const toEcliptic = v => [v[0], v[1] * CE + v[2] * SE, -v[1] * SE + v[2] * CE];

// Rows of the matrix from the fixed sky (J2000 equator) to the turning Earth: precession, nutation, spin.
export function earthMatrix(t) {
  const jd = tToJd(t), T = (jd - 2451545) / 36525, as = DEG / 3600;
  const zeta = (2306.2181 * T + 0.30188 * T * T) * as, z = (2306.2181 * T + 1.09468 * T * T) * as, theta = (2004.3109 * T - 0.42665 * T * T) * as;
  const node = (125.04 - 1934.136 * T) * DEG, L = (280.4665 + 36000.7698 * T) * DEG, M = (218.3165 + 481267.8813 * T) * DEG;
  const dpsi = (-17.2 * Math.sin(node) - 1.32 * Math.sin(2 * L) - 0.23 * Math.sin(2 * M) + 0.21 * Math.sin(2 * node)) * as;
  const deps = (9.2 * Math.cos(node) + 0.57 * Math.cos(2 * L) + 0.1 * Math.cos(2 * M) - 0.09 * Math.cos(2 * node)) * as;
  const eps = OBLIQUITY - 46.815 * T * as;
  const utc = jd - tdbMinusUtc(jd) / DAY, U = (utc - 2451545) / 36525;
  const gmst = (280.46061837 + 360.98564736629 * (utc - 2451545) + 0.000387933 * U * U) * DEG;
  let m = mult(rz(-z), mult(ry(theta), rz(-zeta)));
  m = mult(rx(-(eps + deps)), mult(rz(-dpsi), mult(rx(eps), m)));
  return mult(rz(gmst + dpsi * Math.cos(eps)), m);
}
const rx = a => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
const ry = a => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]];
const rz = a => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const mult = (a, b) => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
export const apply = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
export const applyBack = (m, v) => [0, 1, 2].map(j => m[0][j] * v[0] + m[1][j] * v[1] + m[2][j] * v[2]);

const E2 = 1 - (R_POLE / R_EARTH) ** 2;
export function toGeodetic(p) {
  const w = Math.hypot(p[0], p[1]); let lat = Math.atan2(p[2], w * (1 - E2)), h = 0;
  for (let i = 0; i < 6; i++) {
    const s = Math.sin(lat), n = R_EARTH / Math.sqrt(1 - E2 * s * s);
    h = Math.abs(lat) < 1 ? w / Math.cos(lat) - n : p[2] / s - n * (1 - E2);
    lat = Math.atan2(p[2], w * (1 - E2 * n / (n + h)));
  }
  return { lat: lat / DEG, lon: Math.atan2(p[1], p[0]) / DEG, alt: h };
}
export function fromGeodetic(lat, lon, alt = 0) {
  const s = Math.sin(lat * DEG), c = Math.cos(lat * DEG), n = R_EARTH / Math.sqrt(1 - E2 * s * s);
  return [(n + alt) * c * Math.cos(lon * DEG), (n + alt) * c * Math.sin(lon * DEG), (n * (1 - E2) + alt) * s];
}

// Where on the ground, how steep and from which way: geocentric ecliptic position and velocity at time t.
export function entryPoint(r, v, t) {
  const m = earthMatrix(t), p = apply(m, toEquator(r)), q = apply(m, toEquator(v)), w = 7.2921159e-5;
  const g = toGeodetic(p), air = [q[0] + w * p[1], q[1] - w * p[0], q[2]];       // speed through the air
  const sLat = Math.sin(g.lat * DEG), cLat = Math.cos(g.lat * DEG), sLon = Math.sin(g.lon * DEG), cLon = Math.cos(g.lon * DEG);
  const up = air[0] * cLat * cLon + air[1] * cLat * sLon + air[2] * sLat;
  const east = -air[0] * sLon + air[1] * cLon, north = -air[0] * sLat * cLon - air[1] * sLat * sLon + air[2] * cLat, speed = len(air);
  return { ...g, speed, angle: Math.asin(-up / speed) / DEG, heading: (Math.atan2(east, north) / DEG + 360) % 360, t };
}

// Walk from a point along a compass heading for so many km.
export function travel(lat, lon, heading, km) {
  const d = km / 6371, a = lat * DEG, h = heading * DEG;
  const b = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(h));
  const o = lon * DEG + Math.atan2(Math.sin(h) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(b));
  return { lat: b / DEG, lon: ((o / DEG + 540) % 360) - 180 };
}
export function distance(a, b) {
  const p = a.lat * DEG, q = b.lat * DEG, s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin((b.lon - a.lon) * DEG / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}
