// A camera for the solar system drawings, and the WebGL layer under the ink.
import * as THREE from '../../vendor/three.js';
import { AU, DAY } from '../engine/constants.js';
import { clamp } from '../engine/vector.js';
export { THREE };

// Orbiting camera around a point, in au, with the plane of the planets flat.
export class View {
  constructor() { this.az = -1.2; this.el = .95; this.far = 4; this.at = [0, 0, 0]; this.goal = { az: -1.2, el: .95, far: 4, at: [0, 0, 0] }; this.shift = [0, 0]; this.fov = 38; }
  set(g, now) { Object.assign(this.goal, g); if (now) Object.assign(this, { ...this.goal, at: [...this.goal.at] }); }
  drag(dx, dy) { this.goal.az -= dx * .005; this.goal.el = clamp(this.goal.el + dy * .005, -1.5, 1.5); }
  zoom(f) { this.goal.far = clamp(this.goal.far * f, .3, 14); }
  update(dt, W, H) {
    const k = 1 - Math.exp(-dt * 5); for (const q of ['az', 'el', 'far']) this[q] += (this.goal[q] - this[q]) * k; this.at = this.at.map((v, i) => v + (this.goal.at[i] - v) * k);
    const ce = Math.cos(this.el), se = Math.sin(this.el), ca = Math.cos(this.az), sa = Math.sin(this.az);
    this.back = [ce * ca, ce * sa, se]; this.right = [-sa, ca, 0]; this.up = [-se * ca, -se * sa, ce]; this.W = W; this.H = H; this.f = Math.min(H, W * 1.15) / 2 / Math.tan(this.fov * Math.PI / 360);
  }
  // au -> [x, y, depth] in CSS pixels; null behind the camera
  to(p) {
    const d = [p[0] - this.at[0], p[1] - this.at[1], p[2] - this.at[2]], q = a => d[0] * a[0] + d[1] * a[1] + d[2] * a[2], z = this.far - q(this.back); if (z < .02) return null;
    return [this.W / 2 + this.shift[0] + q(this.right) * this.f / z, this.H / 2 + this.shift[1] - q(this.up) * this.f / z, z];
  }
  camera(cam) { // the same view for WebGL
    const { W, H } = this; cam.fov = 2 * Math.atan(H / 2 / this.f) * 180 / Math.PI; cam.aspect = W / H; cam.near = .01; cam.far = 60; cam.setViewOffset(W, H, -this.shift[0], -this.shift[1], W, H);
    cam.position.set(...this.at.map((v, i) => v + this.back[i] * this.far)); cam.up.set(...this.up); cam.lookAt(...this.at); cam.updateProjectionMatrix();
  }
}

export class GL {
  constructor(canvas) { this.canvas = canvas; this.r = null; }
  start() { if (this.r) return this.r; this.r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); this.r.setClearColor(0, 0); this.resize(); return this.r; }
  resize() { if (!this.r) return; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(innerWidth, innerHeight, false); }
  clear() { if (this.r) this.r.clear(); }
}

const names = ['mercury', 'venus', 'earth', 'mars', 'jupiter'], period = { mercury: 88, venus: 224.7, earth: 365.25, mars: 687, jupiter: 4332.6 };
export class Planets {
  constructor(eph, t) { this.eph = eph; this.lines = names.map(n => { const o = []; for (let i = 0; i <= 160; i++) o.push(this.where(n, t + (n === 'jupiter' ? i / 160 - .4 : i / 160) * period[n] * DAY)); return o; }); }
  where(n, t) { const s = this.eph.get('sun', t), p = this.eph.get(n, t); return [0, 1, 2].map(i => (p[i] - s[i]) / AU); }
  draw(ink, view, t, { label = true } = {}) {
    const sun = view.to([0, 0, 0]); if (sun) { ink.dot(sun[0], sun[1], 7); ink.ring(sun[0], sun[1], 11, ink.black, 1); }
    names.forEach((n, i) => {
      ink.x.globalAlpha = n === 'earth' ? .8 : .28; ink.line(this.lines[i].map(p => view.to(p)), ink.black, n === 'earth' ? 1.4 : 1); ink.x.globalAlpha = 1;
      const p = view.to(this.where(n, t)); if (!p) return; ink.dot(p[0], p[1], n === 'earth' ? 5.5 : n === 'jupiter' ? 6 : 3.5);
      if (label && n === 'earth') ink.text('Earth', p[0] + 12, p[1] - 12, { size: 15, bold: true });
    });
  }
}
