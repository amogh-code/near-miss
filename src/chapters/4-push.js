// Push early: a push too small to feel, given enough years, moves the arrival by more than an Earth.
import { coast, story, day } from '../core.js';
import { AU, DAY, YEAR, R_EARTH } from '../engine/constants.js';
import { meetEarth } from '../engine/encounter.js';
import { dot, unit, clamp } from '../engine/vector.js';
import { globe } from '../ui/ink.js';
import { View, Planets } from '../ui/space.js';

export default { name: 'Push early', async enter({ ink, shell, next, alive, app, calm }) {
  shell.say('Push it. Gently.'); const [S, lines] = await Promise.all([story(), coast()]); if (!alive()) return {};
  shell.note('One centimetre a second is slower than a tortoise.');
  const { sens, eph, tImpact } = S, view = new View(), planets = new Planets(eph, tImpact - 6 * YEAR), cap = sens.aim.capture; view.set({ far: 5.2, el: 1.05, az: -1.9 }, true); view.set({ far: ink.H < 740 && ink.W > 700 ? 5.2 : 4.5, el: .85 });
  let years = 1, push = 0, tries = [], fly = null, landed = { x: 0, z: 0 }, dotAt = { x: 0, z: 0 }, checked = null;
  const T = () => tImpact - years * YEAR, state = t => { const s = sens.at(t), o = eph.get('sun', t); return { p: s.r.map((v, i) => (v - o[i]) / AU), dir: unit(s.v), s }; };
  const orbit = []; for (let k = 0; k <= 200; k++) orbit.push(state(tImpact - 3 * YEAR + k / 200 * 437 * DAY).p);
  const effect = (t, cms) => { const { s, dir } = state(t); return { x: cms * 1e-5 * dot(s.sx, dir), z: cms * 1e-5 * dot(s.sz, dir) }; };
  const law = []; for (let y = .3; y < 11.8; y += .04) law.push([y, cap / Math.abs(effect(tImpact - y * YEAR, 1).z)]);
  const need = y => law[clamp(Math.round((y - .3) / .04), 0, law.length - 1)][1];
  const fmt = v => Math.abs(v) < .05 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} cm/s`;
  const when = shell.ruler({ label: 'Years before impact', min: 0, max: 1, step: .001, value: 1 - (years - .3) / 11.2, show: v => (11.5 - v * 11.2).toFixed(1), input: v => { years = 11.5 - v * 11.2; fly = null; aim(); }, change: () => shoot() });
  const how = shell.ruler({ label: 'Push', min: -6, max: 6, step: .1, value: 0, show: fmt, input: v => { push = v; fly = null; aim(); }, change: () => shoot() });
  const aim = () => { landed = effect(T(), push); };
  const shoot = () => { if (Math.abs(push) < .05) return; aim(); fly = { t: T(), from: T(), done: false }; };
  const land = () => {
    fly.done = true; const t = T(), s = sens.exact(t), d = unit(s.slice(3)); for (let i = 0; i < 3; i++) s[3 + i] += push * 1e-5 * d[i]; const m = meetEarth(S.sim, s, t, [tImpact - 12 * DAY, tImpact + 12 * DAY])[0]; checked = m; // the full solar system, run again with your push in it
    const hit = m ? m.hit : false; tries.push({ years, push: Math.abs(push), hit }); if (tries.length > 14) tries.shift();
    if (hit) { shell.say(years < 3 ? 'Too late. Try earlier.' : 'Still hits.'); shell.note(`You moved the arrival by ${Math.round(Math.hypot(landed.x, landed.z)).toLocaleString()} km. Earth is wider.`); }
    else { shell.say(years > 6 ? 'A nudge, years early. Missed.' : 'Missed.'); shell.note(`It passes ${Math.round((m ? m.distance : 1e5) - R_EARTH).toLocaleString()} km up. Now try a smaller push, earlier.`); }
    const won = tries.some(a => !a.hit); shell.use(when, how, won ? maths() : null, won ? shell.button('What can push a rock?', next) : null);
  };
  const maths = () => shell.maths('Why early beats strong', () => { const y = years, e = effect(T(), 1).z; return `<p>Speed a rock up and it swings a bit wider. Its year gets longer, so it falls behind a little more on every lap.</p><p class="eq"><u>shift</u> ≈ 3 × <i>push</i> × <u>time</u></p><p>Your last push: ${Math.abs(push).toFixed(1)} cm/s, ${y.toFixed(1)} years early. The simulation says each 1 cm/s then moves the arrival ${Math.round(Math.abs(e)).toLocaleString()} km. You need ${Math.round(cap).toLocaleString()} km.</p><p class="eq">needed <i>push</i> = ${Math.round(cap).toLocaleString()} ÷ ${Math.round(Math.abs(e)).toLocaleString()}<br>= <i>${need(y).toFixed(1)} cm/s</i></p><p>The wobble in the curve is real. A push works best when the rock is closest to the Sun and moving fastest, so there is a good month to push every ${Math.round(437 / 30.4)} months.</p><small>After each try the page runs the whole solar system again from your push to 2038. ${checked ? `Full run: ${checked.hit ? 'hit' : 'closest approach ' + Math.round(checked.distance).toLocaleString() + ' km from Earth\'s centre'}.` : ''}</small>`; });
  shell.use(when, how); aim();
  const lay = () => { const { W, H } = ink, s = W < 700; return s ? { target: [W * .25, H * .575, W * .15], graph: [W * .54, H * .525, W * .4, H * .1], shift: [0, -H * .13] } : { target: [W - 210, 250, Math.min(120, H * .15)], graph: [W - 340, Math.min(H - 330, 440), 290, Math.max(90, Math.min(150, H - 620))], shift: [-W * .13, 40] }; };
  return {
    when, how, set(y, p) { when.set(1 - (y - .3) / 11.2); how.set(p); }, shoot,
    drag(x, y, dx, dy) { view.drag(dx, dy); }, wheel(f) { view.zoom(f); },
    frame(dt) {
      const L = lay(), { W, H } = ink; view.shift = L.shift; view.update(dt, W, H); let t = T();
      if (fly && !fly.done) { fly.t += dt * Math.max(.5, years) * YEAR / (calm ? .6 : 1.9); if (fly.t >= tImpact) { fly.t = tImpact; land(); } } if (fly) t = fly.t;
      planets.draw(ink, view, t); ink.line(orbit.map(p => view.to(p)), ink.red, 2); const st = state(Math.min(t, tImpact - 3 * DAY)), p = view.to(st.p);
      if (p) { const q = view.to(st.p.map((v, i) => v + st.dir[i] * .001)), a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (Math.abs(push) > .04 && !fly) { const l = 16 + Math.abs(push) * 15, s = Math.sign(push); ink.arrow(p[0] + 10 * s * Math.cos(a), p[1] + 10 * s * Math.sin(a), p[0] + s * l * Math.cos(a), p[1] + s * l * Math.sin(a), ink.blue, 4); } ink.dot(p[0], p[1], 6.5, ink.red); if (!fly) ink.mark(p[0], p[1], 20, { width: 2.5 }); }
      ink.text(day(t), W < 700 ? W / 2 : 36 + 0, W < 700 ? H * .235 : H - 110, { size: 15, align: W < 700 ? 'center' : 'left' });
      // the target: Earth as the rock sees it on arrival day
      const [tx, ty, tr] = L.target, k = tr * .62 / cap, goal = fly && !fly.done ? { x: landed.x * clamp((fly.t - fly.from) / (tImpact - fly.from), 0, 1), z: landed.z * clamp((fly.t - fly.from) / (tImpact - fly.from), 0, 1) } : landed; const e = 1 - Math.exp(-dt * 12); dotAt.x += (goal.x - dotAt.x) * e; dotAt.z += (goal.z - dotAt.z) * e;
      if (W < 700) ink.quiet(-40, H * .5, W + 80, H * .6);
      ink.line([[tx - tr * 1.5, ty], [tx + tr * 1.5, ty]], ink.black, 1); globe(ink, lines, tx, ty, R_EARTH * k, 30, -82); ink.ring(tx, ty, cap * k, ink.black, 1, [2, 4]);
      const dz = clamp(dotAt.z * k, -tr * 1.55, tr * 1.55), dx = clamp(dotAt.x * k, -tr, tr); ink.line([[tx, ty], [tx - dz, ty - dx]], ink.blue, 2); ink.dot(tx - dz, ty - dx, 6, ink.red); ink.text('Where it arrives', tx, ty + tr * .62 + 24, { align: 'center', size: 14 });
      // your tries draw the law
      const [gx, gy, gw, gh] = L.graph, X = y => gx + gw * (1 - y / 12), Y = c => gy + gh * (1 - clamp(c, 0, 8) / 8); ink.line([[gx, gy], [gx, gy + gh], [gx + gw, gy + gh]], ink.black, 1);
      if (tries.length > 2) { ink.x.globalAlpha = Math.min(1, (tries.length - 2) * .5); ink.line(law.filter(q => q[1] < 8.5).map(q => [X(q[0]), Y(q[1])]), ink.black, 1.3); ink.x.globalAlpha = 1; }
      for (const a of tries) { const px = X(a.years), py = Y(a.push); a.hit ? (ink.line([[px - 4, py - 4], [px + 4, py + 4]], ink.red, 2.4), ink.line([[px + 4, py - 4], [px - 4, py + 4]], ink.red, 2.4)) : ink.ring(px, py, 4.6, ink.blue, 2.4); }
      if (!fly) ink.ring(X(years), Y(Math.abs(push)), 8, ink.blue, 1, [2, 3]); ink.text('push', gx + 8, gy + 4, { size: 13 }); ink.text('12 years', gx, gy + gh + 15, { size: 13 }); ink.text('impact', gx + gw, gy + gh + 15, { size: 13, align: 'right' });
    },
  };
} };
