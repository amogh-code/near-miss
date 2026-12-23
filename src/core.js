// The shared story: one asteroid, one solar system, loaded once.
import { DAY, jdToT, dateFromT, AU, YEAR } from './engine/constants.js';
import { Ephemeris } from './engine/ephemeris.js';
import { NBody } from './engine/nbody.js';
import { Sensitivity } from './engine/deflect.js';
import { People } from './engine/people.js';

const once = f => { let p; return () => p || (p = f()); };
const get = async (u, how) => { const r = await fetch(u); if (!r.ok) throw new Error('Could not load ' + u); return r[how](); };
// NASA/JPL's exercise asteroid 2026 PDC27 (made up for practice): position and speed on 1 August 2026, au and au/day.
const PDC27 = [4.385032660758525E-01, -8.332565809196667E-01, -4.097394116615909E-02, 1.174396031210406E-02, 1.468264995613822E-02, -3.830985928999305E-03];
export const ROCK = { size: 83, density: 2218, mass: 6.64e8, speed: 17.97, angle: 56, heading: 349, name: '2026 PDC27' };

export const story = once(async () => {
  const eph = new Ephemeris(await get('data/ephem.bin', 'arrayBuffer')), sim = new NBody(eph);
  const te = jdToT(2461253.5), t0 = jdToT(2461219.5), tImpact = jdToT(2465614.7296841);
  const state0 = sim.run(PDC27.map((v, i) => i < 3 ? v * AU : v * AU / DAY), te, t0).states;
  const sens = new Sensitivity(sim, state0, t0, tImpact);
  return { eph, sim, t0, tImpact, state0, sens, YEAR };
});
export const people = once(async () => {
  const img = new Image(); img.src = 'data/people.png'; await img.decode();
  const c = document.createElement('canvas'); c.width = 3600; c.height = 1800; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, 3600, 1800).data, out = new Uint8Array(3600 * 1800); for (let i = 0; i < out.length; i++) out[i] = d[4 * i]; return new People(out);
});
export const cities = once(async () => (await get('data/cities.json', 'json')).map(([name, country, lat, lon, pop]) => ({ name, country, lat, lon, pop })));
export const coast = once(async () => (await get('data/coast.json', 'json')).map(l => { const o = new Float32Array(l.length); for (let i = 0; i < l.length; i++) o[i] = l[i] / 100; return o; }));
export const swarm = once(async () => new Uint16Array(await get('data/near-earth.bin', 'arrayBuffer')));
export const day = t => dateFromT(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const round = (n, k = 2) => { if (!n) return '0'; const p = 10 ** (Math.floor(Math.log10(Math.abs(n))) - k + 1); return (Math.round(n / p) * p).toLocaleString('en-US', { maximumFractionDigits: Math.max(0, k - 1 - Math.floor(Math.log10(Math.abs(n)))) }); };
