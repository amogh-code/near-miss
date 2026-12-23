// Where the Sun, Moon and planets are, from JPL's DE440, refitted by tools/build-ephemeris.py.
import { DAY, jdToT } from './constants.js';

export const ORDER = ['sun', 'mercury', 'venus', 'earth', 'moon', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'ceres', 'pallas', 'vesta'];

export class Ephemeris {
  constructor(buffer) {
    const headLength = new DataView(buffer).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headLength)));
    const bytes = new Uint8Array(buffer, 4 + headLength);
    this.t0 = jdToT(head.t0);
    this.t1 = jdToT(head.t1);
    this.table = ORDER.map(name => unpack(head.bodies[name], bytes));
    this.temp = new Float64Array(3);
  }

  // Position in km from the solar system's centre of mass, written into out[at..at+2].
  position(index, t, out, at = 0) {
    this.raw(index, t, out, at);
    if (index === 4) {                              // the Moon is stored as seen from Earth
      this.raw(3, t, this.temp, 0);
      out[at] += this.temp[0]; out[at + 1] += this.temp[1]; out[at + 2] += this.temp[2];
    }
    return out;
  }

  raw(index, t, out, at) {
    const b = this.table[index], x = (t - this.t0) / b.span;
    const seg = Math.max(0, Math.min(b.count - 1, Math.floor(x)));
    const u = 2 * (x - seg) - 1, n = b.terms, c = b.coeff;
    for (let axis = 0, p = seg * n * 3; axis < 3; axis++, p += n) {
      let b1 = 0, b2 = 0;                           // Clenshaw summation
      for (let k = n - 1; k > 0; k--) { const s = 2 * u * b1 - b2 + c[p + k]; b2 = b1; b1 = s; }
      out[at + axis] = u * b1 - b2 + c[p];
    }
  }

  all(t, out) {
    for (let i = 0; i < ORDER.length; i++) if (i !== 4) this.raw(i, t, out, 3 * i);
    this.raw(4, t, out, 12);
    out[12] += out[9]; out[13] += out[10]; out[14] += out[11];
    return out;
  }

  get(name, t) { return Array.from(this.position(ORDER.indexOf(name), t, new Float64Array(3))); }

  velocity(name, t) {
    const h = 200, a = this.get(name, t - h), b = this.get(name, t + h), c = this.get(name, t - 2 * h), d = this.get(name, t + 2 * h);
    return [0, 1, 2].map(i => (8 * (b[i] - a[i]) - (d[i] - c[i])) / (12 * h));
  }

  state(name, t) { return [...this.get(name, t), ...this.velocity(name, t)]; }
}

function unpack(b, bytes) {
  const terms = b.degree + 1, coeff = new Float64Array(b.count * terms * 3);
  let p = b.offset;
  for (let axis = 0; axis < 3; axis++) for (let k = 0; k < terms; k++) {
    const w = b.width[axis][k], sign = 2 ** (8 * w - 1), wrap = 2 ** (8 * w);
    for (let s = 0; s < b.count; s++, p += w) {
      let v = 0;
      for (let i = w - 1; i >= 0; i--) v = v * 256 + bytes[p + i];
      coeff[(s * 3 + axis) * terms + k] = (v >= sign ? v - wrap : v) * b.unit;
    }
  }
  return { span: b.days * DAY, count: b.count, terms, coeff };
}
