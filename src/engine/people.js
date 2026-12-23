// Counts who lives inside a circle. The map holds people per 0.1 degree square on a logarithmic scale of 0 to 255.
const TABLE = Float64Array.from({ length: 256 }, (_, c) => c ? .5 * Math.exp((c - 1) / 254 * Math.log(2e7)) : 0);
export class People {
  constructor(bytes) { this.map = bytes; }   // 3600 x 1800, north first, from 180 west
  // radii in km, any order. Returns people within each.
  within(lat, lon, radii) {
    const far = Math.max(...radii), out = radii.map(() => 0); if (far <= 0) return out;
    const dLat = far / 111.2, top = Math.max(0, Math.floor((90 - lat - dLat) * 10)), low = Math.min(1799, Math.floor((90 - lat + dLat) * 10)), fine = far < 40 ? 6 : far < 150 ? 3 : 1;
    for (let j = top; j <= low; j++) {
      const la = 90 - (j + .5) / 10, w = Math.cos(la * Math.PI / 180), half = Math.min(1800, Math.ceil(dLat * 10 / Math.max(.02, w)) + 1), mid = Math.floor((lon + 180) * 10);
      for (let q = -half; q < half + 1; q++) {
        const n = TABLE[this.map[j * 3600 + ((mid + q) % 3600 + 3600) % 3600]]; if (!n) continue;
        for (let a = 0; a < fine; a++) for (let b = 0; b < fine; b++) {
          const y = (90 - (j + (a + .5) / fine) / 10 - lat) * 111.2, x = ((mid + q + (b + .5) / fine) / 10 - 180 - lon) * 111.2 * w, d = Math.hypot(x, y);
          for (let k = 0; k < radii.length; k++) if (d <= radii[k]) out[k] += n / (fine * fine);
        }
      }
    }
    return out;
  }
  // People hurt or worse: each ring's share, as NASA counts "affected population".
  affected(lat, lon, rings) {
    const n = this.within(lat, lon, rings.map(r => r.km)); let sum = 0;
    for (let k = 0; k < rings.length; k++) sum += (n[k] - (n[k + 1] || 0)) * rings[k].share;
    return { total: sum, inside: n };
  }
}
