// Take command: one city, one plan, two hundred possible futures.
import { people, cities, coast, story, ROCK, round } from '../core.js';
import { strike } from '../engine/entry.js';
import { ballMass, shatter } from '../engine/deflect.js';
import { random } from '../engine/track.js';
import { DAY, YEAR, AU } from '../engine/constants.js';
import { dot, unit, clamp } from '../engine/vector.js';
import { Ground } from '../ui/map.js';
import { cityPicker } from './6-city.js';
const N = 200, READY = 3;

export default { name: 'Take command', async enter({ ink, shell, next, alive, app, calm }) {
  shell.say('Save this city.'); const [P, all, lines, S] = await Promise.all([people(), cities(), coast(), story()]); if (!alive()) return {};
  const { sens, tImpact } = S, cap = sens.aim.capture, G = new Ground(P, all, lines); let city = all.find(c => /Bengaluru|Bangalore/.test(c.name)) || all[0], size = 120, years = 8, rockets = 0, away = 0, runs = [], shown = 0, nothing = 0, stamp = '', layer = null, scale = 0, typical;
  // how far 1 cm/s along the track moves the arrival, taking the best month within a year of the first chance
  const lever = lead => { let b = 0; for (let k = 0; k < 14; k++) { const y = lead - k / 14 * Math.min(1.2, lead * .5); if (y < .1) break; const s = sens.at(tImpact - y * YEAR); b = Math.max(b, Math.abs(dot(s.sz, unit(s.v))) * 1e-5); } return b; };
  const table = Array.from({ length: 16 }, (_, i) => { const q = strike({ size: 30 * 1.19 ** i, density: ROCK.density, speed: ROCK.speed, angle: ROCK.angle }); return { size: 30 * 1.19 ** i, rings: q.rings }; }); let hurtBy = [];
  const survey = () => { const far = P.within(city.lat, city.lon, [1])[0]; hurtBy = table.map(q => ({ ...q, inside: P.within(city.lat, city.lon, [...q.rings.map(r => r.km)]) })); return far; };
  const hurt = (s, safe) => { const i = clamp(Math.log(s / 30) / Math.log(1.19), 0, table.length - 1.001), a = hurtBy[Math.floor(i)], b = hurtBy[Math.floor(i) + 1], f = i % 1; let sum = 0; for (let k = 0; k < 4; k++) { const n = q => (q.inside[k] - (q.inside[k + 1] || 0)) * q.rings[k].share, km = a.rings[k].km * (1 - f) + b.rings[k].km * f, inner = k < 3 ? a.rings[k + 1].km * (1 - f) + b.rings[k + 1].km * f : 0; const clear = km <= 0 ? 0 : clamp((safe * safe - inner * inner) / Math.max(1, km * km - inner * inner), 0, 1); sum += (n(a) * (1 - f) + n(b) * f) * (1 - .9 * clear); } return sum; };
  const work = () => {
    const rnd = random(77), lead = years - READY, move = lead > .15 ? lever(lead) : 0; runs = []; nothing = 0;
    for (let i = 0; i < N; i++) { const s = size * Math.exp(.22 * rnd.normal()), M = ballMass(s, ROCK.density * Math.exp(.15 * rnd.normal())), limit = shatter(size, ROCK.density), U = 10; let dv = 0; for (let r = 0; r < 6; r++) { const ok = rnd() < .9, beta = 1.2 + 2 * rnd(), kg = Math.min(6000, .7 * limit * 2 * ballMass(size, ROCK.density) / (U * 1000) ** 2); if (r < rockets && ok) dv += beta * kg * U * 1e5 / M; }
      const aim = (rnd() - .5) * cap, miss = dv * move > cap - aim; const n = hurt(s, away); nothing += hurt(s, 0) / N; runs.push({ miss, n: miss ? 0 : n, s }); }
    typical = strike({ size, density: ROCK.density, speed: ROCK.speed, angle: ROCK.angle }); shown = 0; talk();
  };
  const talk = () => { const save = runs.filter(r => r.miss).length, mean = runs.reduce((s, r) => s + r.n, 0) / N; const pc = Math.round(save / N * 100); shell.say(!rockets && !away ? `Save ${city.name}.` : years <= READY && rockets ? 'Too late to build a rocket.' : pc >= 99 ? `${city.name} is safe.` : mean < nothing * .1 ? 'Most people live.' : pc > 50 ? 'Better. Still a gamble.' : 'Not enough yet.'); shell.note(!rockets && !away ? 'Each circle is one way it could go. Blue ones miss Earth.' : years <= READY && rockets ? `A rocket needs ${READY} years. Move people instead.` : `${pc} in 100 futures miss Earth.`); };
  const picker = cityPicker(all, `${city.name}, ${city.country}`, c => { city = c; survey(); work(); });
  const R = { warn: shell.ruler({ label: 'Warning', min: 1, max: 11.5, step: .5, value: years, red: true, show: v => v + (v === 1 ? ' year' : ' years'), input: v => { years = v; work(); } }), size: shell.ruler({ label: 'Asteroid', min: 40, max: 300, step: 5, value: size, red: true, show: v => 'about ' + v + ' m', input: v => { size = v; work(); } }), rockets: shell.ruler({ label: 'Rockets', min: 0, max: 6, step: 1, value: 0, show: v => String(v), input: v => { rockets = v; work(); } }), away: shell.ruler({ label: 'Move people out to', min: 0, max: 150, step: 5, value: 0, show: v => v + ' km', input: v => { away = v; work(); } }) };
  const maths = shell.maths('Why two hundred?', () => `<p>You never know the exact size, how big the splash will be, or whether the rocket works. So the page rolls the dice two hundred times and counts.</p><p class="eq"><u>risk</u> = sum of (chance × <i>people hurt</i>)</p><p>Do nothing: ${round(nothing, 2)} people on average. Your plan: ${round(runs.reduce((s, r) => s + r.n, 0) / N, 2)}.</p><p>With ${years} years of warning and ${READY} years to build and fly, each 1 cm/s of push moves the arrival ${years > READY ? Math.round(lever(years - READY)).toLocaleString() : 0} km. It takes ${Math.round(cap).toLocaleString()} km to clear Earth.</p><small>Assumed: size known to about 22%, each rocket works 9 times in 10, splash factor 1.2 to 3.2, 9 in 10 people leave when asked, and rockets are kept small enough not to shatter the rock. A weak push would really slide the impact to another place on Earth; here it stays on your city.</small>`);
  shell.use(picker, R.warn, R.size, R.rockets, R.away, maths, shell.button('Check the numbers', next)); shell.tools.classList.add('board'); survey(); work(); G.place(city.lat, city.lon, 1, 0, 0);
  return {
    R, picker, leave() { shell.tools.classList.remove('board'); }, set(o) { for (const k in o) R[k].set(o[k]); }, city(n) { const c = all.find(c => c.name === n); if (c) { city = c; picker.show(`${c.name}, ${c.country}`); survey(); work(); } }, get safe() { return runs.filter(r => r.miss).length / N; },
    frame(dt) {
      const { W, H, x } = ink, small = W < 700, box = small ? [0, 150, W, H * .25] : [0, 0, W * .56, H], cx = small ? W / 2 : W * .29, cy = small ? 150 + H * .125 : H * .46; shown = Math.min(N, shown + dt * (calm ? 2000 : 320));
      const far = Math.max(45, typical.rings[0].km), goal = (small ? H * .11 : Math.min(W * .2, H * .27)) / far; scale = scale ? scale + (goal - scale) * (1 - Math.exp(-dt * 7)) : goal; G.place(city.lat, city.lon, scale, cx, cy);
      const key = [city.name, scale.toFixed(3), away, size, W, H].join(); if (key !== stamp) { stamp = key; layer ||= document.createElement('canvas'); layer.width = W * ink.dpr; layer.height = H * ink.dpr; const lx = layer.getContext('2d'); lx.setTransform(ink.dpr, 0, 0, ink.dpr, 0, 0); const save = ink.x, T = typical.rings; ink.x = lx; G.draw(ink, { box, color: (d, r) => { if (d < away && r() < .9) return 'rgba(0,0,0,0)'; for (let k = 3; k >= 0; k--) if (d < T[k].km) return r() < T[k].share ? ink.red : ink.black; return ink.black; } }); ink.x = save; }
      x.drawImage(layer, 0, 0, W, H); x.save(); x.beginPath(); x.rect(...box); x.clip(); ink.mark(cx, cy, typical.rings[0].km * scale, { width: 3, seed: 5 }); typical.rings.slice(1).forEach(r => r.km > 1 && ink.ring(cx, cy, r.km * scale, ink.red, 1.5)); if (away) ink.ring(cx, cy, away * scale, ink.blue, 3, [9, 7]); x.restore();
      if (!small) ink.line([[W * .56, 40], [W * .56, H - 190]], ink.black, 1);
      // two hundred futures
      const cols = small ? 25 : 20, gx = small ? 24 : W * .6, gw = small ? W - 48 : Math.min(W * .4 - 40, (H - 420) * 2), step = gw / cols, gy = small ? H * .25 + 222 : 192, big = Math.max(...hurtBy.at(-1).inside.slice(0, 1).map(v => v * .35), 1);
      runs.slice(0, shown).forEach((r, i) => { const px = gx + (i % cols + .5) * step, py = gy + (Math.floor(i / cols) + .5) * step; if (r.miss) ink.ring(px, py, step * .3, ink.blue, 2); else { ink.ring(px, py, step * .3, ink.red, 1); ink.dot(px, py, step * clamp(.06 + .4 * Math.sqrt(r.n / big), .06, .42), ink.red); } });
      const mean = runs.reduce((s, r) => s + r.n, 0) / N, ty = small ? gy - 24 : 118; ink.text(round(mean, 2), gx, ty, { size: small ? 28 : 52, bold: true, color: ink.red }); const w = (x.font = `700 ${small ? 28 : 52}px B612`, x.measureText(round(mean, 2)).width); small ? ink.text('people hurt, on average', gx + w + 12, ty + 3, { size: 13 }) : ink.text(`people hurt, on average. Do nothing: ${round(nothing, 2)}`, gx, ty + 42, { size: 15 });
    },
  };
} };
