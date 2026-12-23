// Seven minutes: an impact is an appointment. Earth moves its own width in seven minutes.
import { coast, story } from '../core.js';
import { GM, R_EARTH } from '../engine/constants.js';
import { globe } from '../ui/ink.js';
import { clamp } from '../engine/vector.js';
const VE = 29.4, VR = 14.157;

export default { name: 'Seven minutes', async enter({ ink, shell, next, alive, calm }) {
  shell.say('Pull the rock back.'); const [S, lines] = await Promise.all([story(), coast()]); if (!alive()) return {};
  shell.note('It is on course to hit. Make it a few minutes late.');
  // Units: km, seconds. Earth runs along x; the rock comes down across its path. The pull of gravity is real.
  const T = 14 * 60, dt0 = 2; let late = 0, held = false, run = null, clock = -T, tries = [], bounce = 0;
  const path = lateness => { // rock relative to Earth
    let x = -VE * lateness * 60, y = VR * (T + 1500 + lateness * 60), vx = 0, vy = -VR, best = 1e9, hit = false; const far = GM.earth, pts = []; { const r = Math.hypot(x, y); vy = -Math.sqrt(VR * VR + 2 * far / r); }
    for (let t = -T - 1500; t < T * 2; t += dt0) { const acc = () => { const r2 = x * x + y * y, k = -far / (r2 * Math.sqrt(r2)); return [k * x, k * y]; }; let a = acc(); vx += a[0] * dt0 / 2; vy += a[1] * dt0 / 2; x += vx * dt0; y += vy * dt0; a = acc(); vx += a[0] * dt0 / 2; vy += a[1] * dt0 / 2; const d = Math.hypot(x, y); if (d < best) best = d; if (t >= -T) pts.push([t, x + VE * t, y]); if (d < R_EARTH) { hit = true; break; } } return { pts, best, hit };
  };
  let P = path(0);
  const slider = shell.ruler({ label: 'How late', min: 0, max: 10, step: .1, value: 0, show: v => v.toFixed(1) + ' min', input: v => { late = v; P = path(late); run = null; clock = -T; }, change: () => go() });
  const go = () => { run = { t: 0 }; clock = -T; };
  const settle = () => {
    run = null; const hit = P.hit; bounce = 1; tries = tries.filter(a => Math.abs(a.late - late) > .15); tries.push({ late, hit });
    if (hit) { shell.say(late < .2 ? 'Right on time. It hits.' : `${late.toFixed(1)} minutes late. Still hits.`); shell.note(late < .2 ? 'Drag the rock back along its line.' : 'A bit more.'); }
    else { shell.say(late > 7.2 ? `${late.toFixed(1)} minutes late. Earth is gone.` : `A near miss.`); shell.note(late > 6 ? 'Earth moves its own width every seven minutes. Try cutting it closer.' : `It passes ${Math.round((P.best - R_EARTH) / 100) * 100} km above the ground.`); }
    shell.use(slider, tries.some(a => !a.hit) ? maths() : null, tries.some(a => !a.hit) ? shell.button('How do you delay a rock?', next) : null);
  };
  const maths = () => shell.maths('Why seven minutes?', () => `<p class="eq"><u>time</u> = Earth's width ÷ <i>Earth's speed</i><br>= 12,756 km ÷ 29.8 km/s<br>= 428 s = <u>7 minutes</u></p><p>This rock was aimed at the middle, so being half an Earth late should do: 3.6 minutes. But Earth also pulls it in, so the target is wider than Earth.</p><p class="eq">target = R × √(1 + v<sub>esc</sub>² ÷ v²)<br>= 6,378 × √(1 + 11.2² ÷ 14.2²)<br>= ${Math.round(S.sens.aim.capture).toLocaleString()} km</p><p>${Math.round(S.sens.aim.capture).toLocaleString()} km ÷ 29.1 km/s = <u>${(S.sens.aim.capture / 29.1 / 60).toFixed(1)} minutes</u>. Any later and it misses. After twelve years of flying, that is all it takes.</p>`);
  shell.use(slider); const geo = () => { const { W, H } = ink, s = W < 700, k = Math.min(W * .67 / (VE * 60 * 24.5), H * .56 / (VR * 60 * 24)); return { k, cx: W * .67, cy: H * (s ? .6 : .67) }; };
  const at = t => { const p = P.pts, i = clamp((t + T) / dt0, 0, p.length - 1), a = p[Math.floor(i)], b = p[Math.min(p.length - 1, Math.floor(i) + 1)], f = i % 1; return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  const px = (g, p) => [g.cx + p[0] * g.k, g.cy - p[1] * g.k]; const start = () => [-VE * (T + 0) - VE * late * 60 * 0, VR * T];
  setTimeout(() => { if (alive() && !tries.length && !held) go(); }, 700);
  return {
    slider, set(v) { slider.set(v); }, go,
    down(x, y) { const g = geo(), r = px(g, at(-T)); if (Math.hypot(x - r[0], y - r[1]) < 90) { held = true; run = null; clock = -T; } },
    drag(x, y, dx, dy) { if (!held) return; const g = geo(); const v = clamp(late - (dx * .82 - dy * .4) / g.k / (VE * 60), 0, 10); slider.set(v); }, up() { if (held) { held = false; go(); } },
    frame(dt) {
      const g = geo(), { x, W } = ink, R = R_EARTH * g.k; bounce *= Math.exp(-dt * 3);
      if (run) { clock += dt * (calm ? 260 : 190); const end = P.hit ? P.pts.at(-1)[0] : 9 * 60 + late * 30; if (clock >= end) { clock = end; settle(); } }
      // Earth's road, a tick each minute, a longer one each Earth-width
      ink.line([[0, g.cy], [W, g.cy]], ink.black, 1); for (let m = -14; m <= 14; m++) { const X = g.cx + m * 60 * VE * g.k, big = m % 7 === 0; ink.line([[X, g.cy + (big ? -9 : -4)], [X, g.cy + (big ? 9 : 4)]], ink.black, 1); }
      ink.ring(g.cx, g.cy, R, ink.black, 1, [3, 5]);
      // the rock's line, before and after the bend
      ink.line(P.pts.filter((_, i) => i % 3 === 0).map(p => px(g, [p[1], p[2]])), ink.red, 1.4, [1, 6]); const E = [clock * VE, 0], e = px(g, E); globe(ink, lines, e[0], e[1], R, 15, 75);
      const q = at(clock), r = px(g, q), A = px(g, at(-T)); if (late > .05 && !run) { const o = px(g, [-VE * T, VR * T]); ink.ring(o[0], o[1], 6, ink.red, 1.5, [2, 3]); ink.arrow(o[0], o[1] - 22, A[0], A[1] - 22, ink.blue, 3); }
      const past = P.pts.filter((p, i) => p[0] <= clock && i % 2 === 0).map(p => px(g, [p[1], p[2]])); ink.line(past, ink.red, 2.5);
      if (P.hit && clock >= P.pts.at(-1)[0] - 1) { const b = 1 - bounce; for (let i = 0; i < 9; i++) { const a = i * .7 + .4, d = 12 + 30 * b; ink.line([[r[0] + 9 * Math.cos(a), r[1] + 9 * Math.sin(a)], [r[0] + d * Math.cos(a), r[1] + d * Math.sin(a)]], ink.red, 3); } } else { ink.dot(r[0], r[1], 7, ink.red); if (!run && clock <= -T + 1) ink.mark(r[0], r[1], 24, { width: 2.5 }); }
      const by = g.cy - R - (W < 700 ? 18 : 26), half = 3.6 * 60 * VE * g.k; ink.line([[g.cx - half, by - 5], [g.cx - half, by + 5], null, [g.cx - half, by], [g.cx - 34, by], null, [g.cx + 34, by], [g.cx + half, by], null, [g.cx + half, by - 5], [g.cx + half, by + 5]], ink.black, 1); ink.text('7 min', g.cx, by, { align: 'center', size: 15, bold: true });
      // your tries
      if (tries.length) { const sm = W < 700, w = sm ? W - 60 : 300, X0 = sm ? 30 : W - w - 44, Y0 = sm ? 230 : 150; ink.line([[X0, Y0], [X0 + w, Y0]], ink.black, 1); for (const a of tries) { const X = X0 + a.late / 10 * w; a.hit ? (ink.line([[X - 5, Y0 - 5], [X + 5, Y0 + 5]], ink.red, 2.5), ink.line([[X + 5, Y0 - 5], [X - 5, Y0 + 5]], ink.red, 2.5)) : ink.ring(X, Y0, 5.5, ink.blue, 2.5); } ink.text('0', X0, Y0 + 20, { size: 13, align: 'center' }); ink.text('10 min late', X0 + w, Y0 + 20, { size: 13, align: 'right' }); }
    },
  };
} };
