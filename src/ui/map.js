// The ground as ink: every dot is a crowd of people. The map slides under a fixed target.
import { random } from '../engine/track.js';
const TABLE = Float64Array.from({ length: 256 }, (_, c) => c ? .5 * Math.exp((c - 1) / 254 * Math.log(2e7)) : 0);
export class Ground {
  constructor(people, cities, coast) { this.people = people; this.cities = cities; this.coast = coast; this.lat = 12.97; this.lon = 77.59; this.km = 1; }
  // px per km; cx, cy: where the target sits
  place(lat, lon, scale, cx, cy) { this.lat = lat; this.lon = lon; this.scale = scale; this.cx = cx; this.cy = cy; this.w = Math.cos(lat * Math.PI / 180); }
  to(lat, lon) { let d = lon - this.lon; if (d > 180) d -= 360; if (d < -180) d += 360; return [this.cx + d * 111.2 * this.w * this.scale, this.cy - (lat - this.lat) * 111.2 * this.scale]; }
  slide(dx, dy) { this.lat = Math.max(-60, Math.min(75, this.lat + dy / 111.2 / this.scale)); this.lon = ((this.lon - dx / 111.2 / this.w / this.scale + 540) % 360) - 180; }
  draw(ink, { color = () => ink.black, box = [0, 0, ink.W, ink.H], names = true, min = 0 } = {}) {
    const { x } = ink, [bx, by, bw, bh] = box, s = this.scale * 11.12, sw = s * this.w; x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip();
    x.beginPath(); for (const l of this.coast) { let up = true, was = 0; for (let i = 0; i < l.length; i += 2) { let d = l[i] - this.lon; if (d > 180) d -= 360; if (d < -180) d += 360; const X = this.cx + d * 111.2 * this.w * this.scale, Y = this.cy - (l[i + 1] - this.lat) * 111.2 * this.scale; if (X < bx - 300 || X > bx + bw + 300 || Y < by - 300 || Y > by + bh + 300 || Math.abs(d - was) > 90) { up = true; was = d; continue; } if (up) x.moveTo(X, Y); else x.lineTo(X, Y); up = false; was = d; } } x.strokeStyle = ink.black; x.lineWidth = 1.2; x.stroke();
    const top = Math.max(0, Math.floor((90 - (this.lat + (this.cy - by) / this.scale / 111.2)) * 10)), low = Math.min(1799, Math.ceil((90 - (this.lat - (by + bh - this.cy) / this.scale / 111.2)) * 10)), left = Math.floor((this.lon + 180) * 10 - (this.cx - bx) / sw), right = Math.ceil((this.lon + 180) * 10 + (bx + bw - this.cx) / sw);
    const each = this.each = Math.max(2000, [2000, 5000, 10000, 20000, 50000, 100000].find(n => n >= 26000 * (60 / Math.max(6, s * sw / 6)) / 10) || 100000), skip = 1, heaps = new Map();
    for (let j = top; j <= low; j += skip) for (let i = left; i <= right; i += skip) {
      const n = TABLE[this.people.map[j * 3600 + ((i % 3600) + 3600) % 3600]]; if (!n) continue; const rnd = random(j * 3600 + ((i % 3600) + 3600) % 3600), k = Math.floor(n / each + rnd()); if (!k) continue; const X0 = this.cx + (i / 10 - 180 - this.lon) * 111.2 * this.w * this.scale, Y0 = this.cy - (90 - j / 10 - this.lat) * 111.2 * this.scale;
      for (let q = 0; q < Math.min(k, 260); q++) { const X = X0 + (rnd() + rnd() - .5) * sw, Y = Y0 + (rnd() + rnd() - .5) * s, c = color(Math.hypot(X - this.cx, Y - this.cy) / this.scale, rnd); let h = heaps.get(c); if (!h) heaps.set(c, h = []); h.push(X, Y); }
    }
    for (const [c, h] of heaps) { x.fillStyle = c; const r = c === ink.black ? 1.7 : 2.3; for (let i = 0; i < h.length; i += 2) x.fillRect(h[i], h[i + 1], r, r); }
    if (by < 100) ink.quiet(-60, -60, Math.min(620, bw * .8), 222);
    if (names) { const used = []; for (const c of this.cities) { if (Math.abs(c.lat - this.lat) > 12 || c.pop < min) continue; const [X, Y] = this.to(c.lat, c.lon); if (X < bx + 10 || X > bx + bw - 60 || Y < by + 10 || Y > by + bh - 10 || (Y < 170 && X < 620 && by < 100) || (Y > ink.H - 130 && X < 440) || used.some(u => Math.abs(u[0] - X) < 110 && Math.abs(u[1] - Y) < 26)) continue; used.push([X, Y]); ink.ring(X, Y, 3, ink.black, 1.5); ink.text(c.name, X + 8, Y, { size: used.length < 4 ? 16 : 14, bold: used.length < 4 }); if (used.length > 16) break; } }
    x.restore();
  }
}
