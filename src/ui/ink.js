// A pen for the plate: thin black lines, a red pencil and a blue pencil.
import { random } from '../engine/track.js';
export const RED = '#c8102e', BLUE = '#0b4fb3';
export class Ink {
  constructor(canvas) { this.canvas = canvas; this.x = canvas.getContext('2d'); this.dark = false; this.resize(); }
  resize() { const d = this.dpr = Math.min(2, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.canvas.width = this.W * d; this.canvas.height = this.H * d; this.small = this.W < 700; }
  get black() { return this.dark ? '#fff' : '#000'; }
  get red() { return this.dark ? '#ff5a6e' : RED; }
  get blue() { return this.dark ? '#78a9ff' : BLUE; }
  clear() { this.x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.x.clearRect(0, 0, this.W, this.H); this.x.lineCap = 'round'; this.x.lineJoin = 'round'; }
  line(points, color = this.black, width = 1, dash) { const { x } = this; if (points.length < 2) return; x.beginPath(); let up = true; for (const p of points) { if (!p) { up = true; continue; } if (up) x.moveTo(p[0], p[1]); else x.lineTo(p[0], p[1]); up = false; } x.strokeStyle = color; x.lineWidth = width; x.setLineDash(dash || []); x.stroke(); x.setLineDash([]); }
  dot(px, py, r, color = this.black) { const { x } = this; x.beginPath(); x.arc(px, py, Math.max(0, r), 0, 7); x.fillStyle = color; x.fill(); }
  ring(px, py, r, color = this.black, width = 1, dash) { const { x } = this; x.beginPath(); x.arc(px, py, Math.max(0, r), 0, 7); x.strokeStyle = color; x.lineWidth = width; x.setLineDash(dash || []); x.stroke(); x.setLineDash([]); }
  text(s, px, py, { color = this.black, size = 15, align = 'left', bold = false, alpha = 1, halo = true } = {}) { const { x } = this; x.font = `${bold ? 700 : 400} ${size}px B612, sans-serif`; x.textAlign = align; x.textBaseline = 'middle'; x.globalAlpha = alpha; if (halo) { x.strokeStyle = this.dark ? 'rgba(0,0,0,.7)' : 'rgba(246,247,247,.92)'; x.lineWidth = 6; x.strokeText(s, px, py); } x.fillStyle = color; x.fillText(s, px, py); x.globalAlpha = 1; }
  // Calms the picture behind words: a soft patch of plain plate.
  quiet(px, py, w, h) { const { x } = this; x.save(); x.fillStyle = this.dark ? 'rgba(0,0,0,.85)' : 'rgba(246,247,247,.9)'; x.shadowColor = x.fillStyle; x.shadowBlur = 44 * this.dpr; x.shadowOffsetX = 9000 * this.dpr; x.fillRect(px - 9000, py, w, h); x.restore(); }
  // The mark: a circle drawn by hand, a bit more than once round. part 0..1 draws it in.
  mark(px, py, r, { color = this.red, width = 3, part = 1, seed = 1 } = {}) {
    const f = random(seed), a0 = -2.2 + f(), turn = 6.9, n = 60, k = [f() * .09, f() * .07, f() * 6, f() * 6], pts = [];
    for (let i = 0; i <= n * part; i++) { const u = i / n, a = a0 + turn * u, q = r * (1 + k[0] * Math.sin(a + k[2]) + k[1] * Math.sin(2 * a + k[3]) + .1 * (u - .5)); pts.push([px + q * 1.04 * Math.cos(a), py + q * .96 * Math.sin(a)]); }
    this.line(pts, color, width);
  }
  arrow(ax, ay, bx, by, color = this.blue, width = 3) { const d = Math.hypot(bx - ax, by - ay); if (d < 2) return; const a = Math.atan2(by - ay, bx - ax), h = Math.min(13, d * .6); this.line([[ax, ay], [bx, by]], color, width); this.line([[bx - h * Math.cos(a - .45), by - h * Math.sin(a - .45)], [bx, by], [bx - h * Math.cos(a + .45), by - h * Math.sin(a + .45)]], color, width); }
}
// Earth as a line drawing, seen from above (lat, lon).
export function globe(ink, coast, px, py, r, lat, lon, { fill = true } = {}) {
  const { x } = ink; ink.dot(px, py, r, fill ? (ink.dark ? '#000' : '#fff') : 'transparent');
  if (r > 14 && coast) {
    const D = Math.PI / 180, sl = Math.sin(lat * D), cl = Math.cos(lat * D), skip = r < 60 ? 8 : r < 160 ? 3 : 1; x.beginPath();
    for (const l of coast) { if (l.length / 2 < skip * 3) continue; let up = true; for (let i = 0; i < l.length; i += 2 * skip) { const a = l[i + 1] * D, b = (l[i] - lon) * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b); if (sl * sa + cl * ca * cb < .02) { up = true; continue; } const X = px + r * ca * Math.sin(b), Y = py - r * (cl * sa - sl * ca * cb); if (up) x.moveTo(X, Y); else x.lineTo(X, Y); up = false; } }
    x.strokeStyle = ink.black; x.globalAlpha = .7; x.lineWidth = r > 120 ? 1 : .7; x.stroke(); x.globalAlpha = 1;
  }
  ink.ring(px, py, r, ink.black, r > 40 ? 2 : 1.5);
}
