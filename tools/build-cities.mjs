// data/cities.json: every city above 150,000 people (GeoNames, CC BY 4.0). Usage: node build-cities.mjs <node_modules>
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(process.argv[2] + '/x.js');
const all = require('all-the-cities').filter(c => c.population > 150000).sort((a, b) => b.population - a.population);
const names = new Intl.DisplayNames('en', { type: 'region' }), kept = [];
for (const c of all) { const [lon, lat] = c.loc.coordinates; if (kept.some(k => Math.hypot(k[2] - lat, (k[3] - lon) * Math.cos(lat / 57.3)) < .22)) continue; kept.push([c.name, names.of(c.country), +lat.toFixed(3), +lon.toFixed(3), c.population]); }
fs.writeFileSync('data/cities.json', JSON.stringify(kept)); console.log(kept.length, 'cities');
const t = require('topojson-client'), w = require('world-atlas/land-50m.json'), g = t.mesh(w), lines = [];
for (const l of g.coordinates) { const o = []; for (const [x, y] of l) o.push(Math.round(x * 100), Math.round(y * 100)); lines.push(o); }
fs.writeFileSync('data/coast.json', JSON.stringify(lines));
