// Is it coming here? Each night of watching shrinks the cloud of possible arrivals. Earth can stay inside it for a long time.
import { coast, story, day } from '../core.js';
import { watch, random } from '../engine/track.js';
import { globe } from '../ui/ink.js';
import { DAY } from '../engine/constants.js';

const NIGHTS = [2, 4, 7, 10, 14, 20, 28, 40, 55, 75, 100, 140, 190, 250], STOP = 10;
// 2024 YR4, a real one: published chance of hitting Earth in 2032, by days since discovery (27 December 2024).
export const YR4 = [[3, .096], [10, .14], [26, .52], [31, 1.2], [53, 3.1], [55, .27], [58, .004]];
const pct = p => p >= .995 ? '100%' : p >= .1 ? Math.round(p * 100) + '%' : p >= .01 ? (p * 100).toFixed(1) + '%' : p >= 1e-4 ? (p * 100).toFixed(2) + '%' : p > 1e-6 ? 'under 0.01%' : '0%';

export default { name: 'Will it hit?', async enter({ ink, shell, next, alive, opts }) {
  shell.say('Keep watching it.'); const [S, lines] = await Promise.all([story(), coast()]); if (!alive()) return {};
  const truths = [[0, 7], [30000, 3], [60000, 5], [-25000, 2], [21000, 12]]; let round = opts.round ?? Math.floor(Math.random() * truths.length), W8, clones, at = 0, goal = 0, bet = null, over = false, asked = false, slider, t = 0;
  const begin = () => {
    const [truth, seed] = truths[round % truths.length]; W8 = watch(S.sim, S.sens, S.state0, S.t0, NIGHTS, { truth, seed }); const r = random(seed + 90); clones = Array.from({ length: 520 }, () => [r.normal(), r.normal(), r.normal()]);
    at = goal = 0; bet = null; over = asked = false; shell.say('Keep watching it.'); shell.note('Each red dot is a place it could arrive, 12 years from now.');
    slider = shell.ruler({ label: 'Nights watched', min: 0, max: NIGHTS.length - 1, step: .02, value: 0, show: v => String(Math.round(night(v))), input: v => { if (!asked && v > STOP) { v = STOP; slider.set(v, true); ask(); } else if (asked && !bet) { v = STOP; slider.set(v, true); } goal = v; if (bet && v > NIGHTS.length - 1.05) finish(); } });
    shell.use(slider);
  };
  const night = v => { const i = Math.min(NIGHTS.length - 2, Math.floor(v)); return NIGHTS[i] + (NIGHTS[i + 1] - NIGHTS[i]) * (v - i); };
  const ask = () => { asked = true; shell.say('So. Will it hit?'); shell.note('Nobody knows yet. Take a guess.'); const pick = b => { bet = b; shell.say('Watch a little longer.'); shell.note(b === 'hit' ? 'You said it hits.' : 'You said it misses.'); shell.use(slider); }; shell.use(shell.button('It hits', () => pick('hit'), 'quiet'), shell.button('It misses', () => pick('miss'), 'quiet')); };
  const finish = () => { if (over) return; over = true; const hits = W8.at(-1).odds > .5, right = (bet === 'hit') === hits; shell.say(hits ? 'It hits.' : 'It misses.'); shell.note(`${right ? 'You called it.' : 'You guessed the other way.'} Odds climb first because Earth stays inside while the cloud shrinks around it.`); shell.use(maths(), shell.button('Watch another', () => { round++; begin(); }, 'quiet'), shell.button('Why is it so close?', next)); };
  const maths = () => shell.maths('How do you get a chance of impact?', () => { const w = W8[STOP]; return `<p>Every orbit that fits the photos is allowed. Fire hundreds of them at 2038 and see where they arrive.</p><p class="eq"><u>chance</u> = share of the cloud that lands on Earth</p><p>On night ${w.night} the cloud was ${Math.round(w.sd * 2 / 12756)} Earths wide and the chance was ${pct(w.odds)}.</p><p class="eq"><u>chance</u> ≈ Earth's width ÷ <i>cloud's width</i></p><p>Halve the cloud with Earth still inside and the chance doubles. Then, one night, Earth falls outside and it drops to nothing. The real asteroid 2024 YR4 did exactly this: 3.1% on 18 February 2025, 0.004% five days later.</p><small>Your cloud comes from fitting an orbit to ${w.night} nights of simulated telescope measurements, accurate to 0.2 arcseconds. The line of dots is drawn thicker than it is, so you can see it. Earth's target is a little wider than Earth because gravity pulls near misses in.</small>`; });
  begin();
  const look = v => { const i = Math.min(W8.length - 2, Math.floor(v)), f = v - i, a = W8[i], b = W8[i + 1], sd = Math.exp(Math.log(a.sd) * (1 - f) + Math.log(b.sd) * f), wide = Math.exp(Math.log(a.wide) * (1 - f) + Math.log(b.wide) * f), k = (sd - b.sd) / (a.sd - b.sd || 1); return { sd, wide, mean: b.mean + (a.mean - b.mean) * k, slope: a.slope + (b.slope - a.slope) * f, odds: Math.exp(Math.log(a.odds + 1e-9) * (1 - f) + Math.log(b.odds + 1e-9) * f) }; };
  return {
    get ruler() { return slider; }, slide(v) { slider.set(v); }, bet: ask, get asked() { return asked; }, get over() { return over; }, get max() { return NIGHTS.length - 1; }, STOP,
    frame(dt) {
      t += dt; at += (goal - at) * (1 - Math.exp(-dt * 7)); const L = look(at), { W, H, x } = ink, small = W < 700, cap = S.sens.aim.capture;
      const span = Math.max(cap * 2.4, Math.min(L.sd * 2.6, 6e8), Math.abs(L.mean) * 1.25 + L.sd), px = Math.min(W, H * 1.5) * .46 / span, cx = W * .5, cy = H * (small ? .47 : .53), R = 6378 * px;
      // Earth's own track, with its week marked
      ink.line([[0, cy], [W, cy]], ink.black, 1); const speed = 29.8 * px, unit = [3600, 6 * 3600, DAY, 7 * DAY].find(u => u * speed > 46) || 30 * DAY; x.globalAlpha = .45; for (let k = 1; k * unit * speed < W; k++) for (const s of [-1, 1]) ink.line([[cx + s * k * unit * speed, cy - 5], [cx + s * k * unit * speed, cy + 5]], ink.black, 1); x.globalAlpha = 1;
      globe(ink, lines, cx, cy, Math.max(2.5, R), 20, t * 6 - 60);
      ink.ring(cx, cy, Math.max(4, cap * px), ink.black, 1, [2, 4]);
      const tall = Math.min(1, (H * .23) / Math.max(1, (L.wide + Math.abs(L.slope) * L.sd) * px * 2.2)); let inside = 0;
      for (const c of clones) { const z = L.mean + c[0] * L.sd, y = (L.slope * c[0] * L.sd + c[1] * L.wide), X = cx - z * px, Y = cy - y * px * tall + c[2] * 7, hit = Math.abs(z) < cap; inside += hit; if (X < -5 || X > W + 5) continue; ink.dot(X, Y, hit ? 3.6 : 2.2, ink.red); }
      if (R < 9) { ink.text('Earth', cx, cy + 26, { align: 'center', bold: true }); }
      const big = small ? 46 : 84; ink.text(pct(over ? W8.at(-1).odds : L.odds), small ? W / 2 : W - 36, small ? H * .27 : H * .27, { size: big, bold: true, align: small ? 'center' : 'right', color: ink.red }); ink.text('chance it hits', small ? W / 2 : W - 36, (small ? H * .27 : H * .27) + big * .68, { align: small ? 'center' : 'right' });
      if (!small || over) graph(small ? 58 : W - 336, small ? H * .6 : H - 330, small ? W - 82 : 300, small ? 90 : 130);
    },
  };
  function graph(gx, gy, gw, gh) {
    const X = n => gx + gw * Math.log(n / 2) / Math.log(125), Y = p => gy + gh * -Math.log10(Math.max(1e-4, Math.min(1, p))) / 4;
    ink.line([[gx, gy], [gx, gy + gh], [gx + gw, gy + gh]], ink.black, 1); for (const p of [1, .01]) ink.text(p === 1 ? '100%' : '1%', gx - 8, Y(p), { size: 13, align: 'right' });
    if (over) { ink.line(YR4.map(d => [X(Math.max(2, d[0])), Y(d[1] / 100)]), ink.black, 1.2, [2, 4]); for (const d of YR4) ink.ring(X(Math.max(2, d[0])), Y(d[1] / 100), 2.6, ink.black, 1.2); ink.text('2024 YR4, a real one', X(31), Y(.045) - 22, { size: 13, align: 'center' }); }
    const pts = []; for (let v = 0; v <= at; v += .25) pts.push([X(night(v)), Y(look(v).odds)]); ink.line(pts, ink.red, 2.5); const e = pts.at(-1); if (e) ink.dot(e[0], e[1], 4, ink.red);
    ink.text('Nights watched', gx + gw, gy + gh + 15, { size: 13, align: 'right' });
  }
} };
