// Hit it: choose a day and a spacecraft, steer it in, and watch the splash push harder than the hit.
import { story, day, ROCK, round } from '../core.js';
import { AU, DAY, YEAR, R_EARTH } from '../engine/constants.js';
import { mission, flight, payload, shatter } from '../engine/deflect.js';
import { meetEarth } from '../engine/encounter.js';
import { clamp } from '../engine/vector.js';
import { THREE, View, Planets } from '../ui/space.js';
import { makeRock, makeSplash } from '../ui/rock.js';
const COLS = 120, ROWS = 80, LOW = 1.3, LIMIT = shatter(ROCK.size, ROCK.density);

export default { name: 'Hit it', async enter({ ink, gl, shell, next, alive, app, calm }) {
  shell.say('Pick a launch day.'); const S = await story(); if (!alive()) return {};
  const { eph, sens, t0, tImpact } = S, cap = sens.aim.capture, first = t0 + 250 * DAY, span = tImpact - 100 * DAY - first, view = new View(), planets = new Planets(eph, t0 + 4 * YEAR); view.set({ far: 5, el: 1.1, az: -1.9 }, true);
  let kg = 2000, stage = 'plan', pick = null, sel = null, path = null, m = null, t = 0, fly = 0, off = [0, 0], drift = [0, 0], splash = 2, rock, spray, scene, cam, seed = 1, result = null, field;
  const launch = u => first + u * span, days = v => 90 + v * 710, cells = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const t1 = launch((i + .5) / COLS), t2 = t1 + days((j + .5) / ROWS) * DAY; cells.push(t2 < tImpact - 40 * DAY ? mission(eph, sens, t1, t2, { mass: ROCK.mass, splash: 1 }) : null); }
  const judge = (c, kg, b) => { if (!c || c.kg < kg) return 'far'; if (.5 * kg * (c.speed * 1000) ** 2 / ROCK.mass > LIMIT) return 'break'; const k = b * kg / c.kg; return Math.hypot(sens.aim.x + c.x * k, sens.aim.z + c.z * k) > cap * 1.05 ? 'miss' : 'weak'; };
  const paint = () => { field = document.createElement('canvas'); field.width = COLS * 6; field.height = ROWS * 6; const x = field.getContext('2d'); cells.forEach((c, n) => { const i = n % COLS, j = ROWS - 1 - Math.floor(n / COLS), k = judge(c, kg, LOW); if (k === 'far') return; if (k === 'miss') { x.fillStyle = 'rgba(11,79,179,.82)'; x.fillRect(i * 6, j * 6, 6, 6); } else if (k === 'break') { x.strokeStyle = 'rgba(200,16,46,.85)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(i * 6, j * 6 + 6); x.lineTo(i * 6 + 6, j * 6); x.stroke(); } else { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(i * 6 + 2, j * 6 + 2, 2.2, 2.2); } }); };
  const cell = (i, j) => i >= 0 && j >= 0 && i < COLS && j < ROWS ? judge(cells[j * COLS + i], kg, LOW) : 'far';
  // Real launch windows are thin, so a near touch slides onto the closest one.
  const snap = () => { const i = Math.min(COLS - 1, Math.floor(sel[0] * COLS)), j = Math.min(ROWS - 1, Math.floor(sel[1] * ROWS)); if (cell(i, j) !== 'far') return; let b = null; for (let a = -6; a <= 6; a++) for (let c = -6; c <= 6; c++) { const k = cell(i + a, j + c); if (k === 'far') continue; const d = a * a + c * c + (k === 'miss' ? 0 : 6); if (!b || d < b[0]) b = [d, i + a, j + c]; } if (b) sel = [(b[1] + .5) / COLS, (b[2] + .5) / ROWS]; };
  const best = () => { let b = null; cells.forEach((c, n) => { if (judge(c, kg, LOW) !== 'miss') return; const z = Math.abs(c.z) * kg / c.kg, i = n % COLS, j = Math.floor(n / COLS); let near = 0; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) near += cell(i + p, j + q) === 'miss'; const v = z * (near + .2); if (!b || v > b.v) b = { v, i: (i + .5) / COLS, j: (j + .5) / ROWS }; }); return b; };
  const choose = () => { if (!sel) { const b = best(); sel = b ? [b.i, b.j] : [.3, .3]; } snap(); const t1 = launch(sel[0]), t2 = t1 + days(sel[1]) * DAY; m = t2 < tImpact - 40 * DAY ? mission(eph, sens, t1, t2, { mass: ROCK.mass, splash: 1 }) : null; path = m ? flight(eph, m).map(p => p.map(v => v / AU)) : null; pick = judge(m, kg, LOW); go.disabled = pick === 'far'; tell(); };
  const tell = () => shell.note({ far: m ? 'The rocket cannot lift that much on this day.' : 'It would arrive after the rock does.', weak: 'It gets there, but the push is too small.', break: 'Too hard. The rock would shatter into a swarm.', miss: 'Hard enough to miss Earth. Gentle enough to stay whole.' }[pick]);
  const mass = shell.ruler({ label: 'Spacecraft', min: 300, max: 12000, step: 50, value: kg, show: v => v.toLocaleString() + ' kg', input: v => { kg = v; paint(); choose(); } });
  const go = shell.button('Launch', () => { if (pick === 'far') return; stage = 'fly'; fly = 0; shell.use(); shell.say('On its way.'); shell.note(`${day(m.t1)} to ${day(m.t2)}`); });
  const plan = () => { stage = 'plan'; app.dark(false); gl.clear(); shell.say('Pick a launch day.'); view.set({ far: 5, el: 1.1, az: -1.9 }); shell.use(mass, go); paint(); choose(); };
  const approach = () => {
    stage = 'near'; t = 0; app.dark(true); seed++; splash = 1.4 + 1.9 * ((Math.sin(seed * 78.2 + kg) + 1) / 2); shell.say('Hold it in the ring.'); shell.note(`${round(m.speed * 3600, 2)} km an hour. Drag to steer.`); off = [(seed % 2 ? 1 : -1) * .75, .45]; drift = [-off[0] * .1, .1];
    const r = gl.start(); if (!scene) { scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, .001, 5000); rock = makeRock(); spray = makeSplash(); scene.add(rock.group, spray.pts); } spray.pts.visible = false; rock.uniforms.flash.value = 0; rock.group.rotation.set(.3, 0, 0);
  };
  const crash = () => {
    const missed = Math.hypot(...off) > 1.02; stage = 'after'; t = 0; const k = missed ? 0 : splash * kg / m.kg, dv = m.dv.map(v => v * k), broke = pick === 'break' && !missed;
    const s = sens.exact(m.t2); for (let i = 0; i < 3; i++) s[3 + i] += dv[i]; const e = meetEarth(S.sim, s, m.t2, [tImpact - 15 * DAY, tImpact + 15 * DAY])[0]; result = { missed, broke, e, dv: Math.hypot(...dv) * 1e5, hit: !e || e.hit };
    shell.say(missed ? 'You flew past it.' : 'Hit.'); shell.note(missed ? 'Most of the sky is not the rock.' : ''); shell.use();
    spray.pts.visible = !missed; const p = spot(); spray.pts.position.set(...p); rock.uniforms.spot.value.set(...p);
  };
  const spot = () => { const d = Math.min(.9, Math.hypot(...off)), a = Math.atan2(off[1], off[0]); return [-Math.cos(a) * d * .8, -Math.sin(a) * d * .7, Math.sqrt(Math.max(.05, 1 - d * d)) * .8]; };
  const report = () => {
    if (stage !== 'after') return; stage = 'done'; const r = result; shell.say(r.missed ? 'You flew past it.' : r.broke ? 'It broke apart.' : r.hit ? 'Hit. Not enough.' : `Earth missed by ${round(r.e.distance - R_EARTH, 2)} km.`);
    shell.note(r.missed ? 'Steer sooner next time.' : r.broke ? 'Now there are many rocks and no single path. Send less.' : `The splash pushed ${(splash - 1).toFixed(1)} times as hard as the hit itself.`);
    shell.use(r.missed ? null : maths(), shell.button('Plan another', plan, 'quiet'), !r.hit && !r.broke ? shell.button('And if we are too late?', next) : r.missed ? shell.button('Steer again', approach) : shell.button('And if we are too late?', next));
  };
  const maths = () => shell.maths('A small thing hits a big thing', () => `<p class="eq"><u>push</u> = β × <i>m</i> × <u>v</u> ÷ M</p><p>${kg.toLocaleString()} kg at ${m.speed.toFixed(1)} km/s into ${(ROCK.mass / 1e6).toFixed(0)} million kg:</p><p class="eq">= ${splash.toFixed(1)} × ${kg.toLocaleString()} × ${(m.speed * 1000).toFixed(0)} ÷ ${ROCK.mass.toLocaleString()}<br>= <u>${result.dv.toFixed(1)} cm/s</u></p><p>β is the splash. Rock thrown back out of the crater kicks like a rocket. NASA's DART hit the asteroid moon Dimorphos in 2022 and found β near 3.6. Nobody can know it for a new rock before hitting it, so the blue area on the plan only counts on ${LOW}.</p><p class="eq">damage = ½ <i>m</i> v² ÷ M<br>= ${(.5 * kg * (m.speed * 1000) ** 2 / ROCK.mass).toFixed(0)} J per kg</p><p>Above about ${LIMIT.toFixed(0)} J per kg a rock this size shatters.</p><small>Lift is NASA's published figure for an expended Falcon Heavy. Shattering limit from Benz and Asphaug, 1999. The real limit for a loose rock pile is uncertain by a factor of several.</small>`);
  plan();
  const box = () => { const { W, H } = ink; return W < 700 ? [52, H * .5, W - 72, H * .19] : [W - 440, Math.max(150, H * .2), 400, Math.min(330, H - 400)]; };
  const inBox = (x, y) => { const b = box(); return x > b[0] - 12 && x < b[0] + b[2] + 12 && y > b[1] - 12 && y < b[1] + b[3] + 12; }; let grabbing = false;
  const set = (x, y) => { const b = box(); sel = [clamp((x - b[0]) / b[2], 0, 1), clamp(1 - (y - b[1]) / b[3], 0, 1)]; choose(); };
  return {
    leave() { rock?.dispose(); spray?.dispose(); app.dark(false); }, mass, choose(a, b) { sel = [a, b]; choose(); }, launch: () => go.click(), get stage() { return stage; }, steer(x, y) { off[0] += x; off[1] += y; }, get off() { return off; }, best, field: () => box(),
    down(x, y) { if (stage === 'plan' && inBox(x, y)) { grabbing = true; set(x, y); } }, up() { grabbing = false; },
    drag(x, y, dx, dy) { if (stage === 'plan') grabbing ? set(x, y) : view.drag(dx, dy); else if (stage === 'near') { const k = 1.6 / Math.min(ink.W, ink.H); off[0] += dx * k * 1.6; off[1] -= dy * k * 1.6; } }, wheel(f) { if (stage === 'plan') view.zoom(f); },
    frame(dt) {
      const { W, H, x } = ink, small = W < 700; t += dt;
      if (stage === 'plan' || stage === 'fly') {
        if (stage === 'fly') { fly += dt / (calm ? 1.2 : 3.2); if (fly >= 1) return approach(); } view.shift = small ? [0, -H * .14] : [-W * .14, 30]; view.update(dt, W, H);
        const now = m ? m.t1 + (stage === 'fly' ? fly : 0) * (m.t2 - m.t1) : launch(sel[0]), helio = tt => { const a = sens.at(tt), o = eph.get('sun', tt); return a.r.map((v, i) => (v - o[i]) / AU); };
        planets.draw(ink, view, now); const orb = []; for (let i = 0; i <= 120; i++) orb.push(view.to(helio(now + i / 120 * 437 * DAY > tImpact - 5 * DAY ? now - (1 - i / 120) * 437 * DAY : now + i / 120 * 437 * DAY))); ink.line(orb, ink.red, 1.6); const r = view.to(helio(now)); if (r) ink.dot(r[0], r[1], 6, ink.red);
        if (path && pick !== 'far') { const q = path.map(p => view.to(p)), n = stage === 'fly' ? Math.ceil(fly * (q.length - 1)) : q.length; ink.line(q, ink.blue, 1.6, [2, 5]); ink.line(q.slice(0, n + (stage === 'fly' ? 1 : 0)), ink.blue, 3); const e = q[Math.min(n, q.length - 1)]; if (stage === 'fly' && e) ink.dot(e[0], e[1], 5, ink.blue); else if (e) ink.mark(q.at(-1)[0], q.at(-1)[1], 17, { width: 2.5 }); }
        if (stage === 'plan') {
          const b = box(); if (small) ink.quiet(-40, b[1] - 24, W + 80, H * .7); x.fillStyle = 'rgba(246,247,247,.9)'; x.fillRect(b[0], b[1], b[2], b[3]); x.drawImage(field, b[0], b[1], b[2], b[3]); ink.line([[b[0], b[1]], [b[0], b[1] + b[3]], [b[0] + b[2], b[1] + b[3]]], ink.black, 1.2);
          for (let y = 2027; y < 2039; y += small ? 3 : 2) { const u = ((y - 2000) * YEAR - first) / span; if (u > .01 && u < .98) ink.text(String(y), b[0] + u * b[2], b[1] + b[3] + 15, { size: 13, align: 'center' }); } for (const d of [200, 500, 800]) ink.text(d + (d === 800 && !small ? ' days' : ''), b[0] - 7, b[1] + b[3] * (1 - (d - 90) / 710), { size: 13, align: 'right' });
          const sx = b[0] + sel[0] * b[2], sy = b[1] + (1 - sel[1]) * b[3]; ink.line([[sx, b[1]], [sx, b[1] + b[3]]], ink.black, 1, [2, 4]); ink.line([[b[0], sy], [b[0] + b[2], sy]], ink.black, 1, [2, 4]); ink.dot(sx, sy, 9, '#fff'); ink.dot(sx, sy, 6.5, ink.black);
          ink.text('Launch', b[0] + b[2], b[1] + b[3] + 34, { size: 14, align: 'right' }); ink.text(small ? 'Days of flight' : 'Flight', b[0], b[1] - 16, { size: 14, align: 'left' });
          if (!small) { const k = b[0] + 70, q = b[1] + b[3] + 34; x.fillStyle = 'rgba(11,79,179,.82)'; x.fillRect(b[0], q - 6, 12, 12); ink.text('misses Earth', b[0] + 18, q, { size: 14 }); ink.line([[k + 60, q + 6], [k + 72, q - 6]], ink.red, 2); ink.text('shatters', k + 80, q, { size: 14 }); }
        }
        return;
      }
      if (!scene) return; const r = gl.r, a = W / H; cam.aspect = a; cam.fov = a < 1 ? 46 : 30; cam.clearViewOffset(); rock.group.rotation.y += dt * .02;
      if (stage === 'near') {
        const T = calm ? 4 : 9, left = Math.max(0, 1 - t / T), far = .75 + 60 * left ** 2.2; drift[0] += Math.sin(t * 1.7 + seed) * dt * .12; drift[1] += Math.cos(t * 1.3) * dt * .1; const w = .5 * left + .12; off[0] += drift[0] * dt * w * 1.7; off[1] += drift[1] * dt * w * 1.7;
        cam.position.set(-off[0] * Math.min(1, far / 3), -off[1] * Math.min(1, far / 3), 1.05 + far); const look = Math.min(3.2, 6 / Math.max(2, far)); cam.lookAt(-off[0] * (1 - .0) - off[0] * far * .08, -off[1] - off[1] * far * .08, 0); rock.uniforms.near.value = clamp(1.6 - far / 3, 0, 1); r.render(scene, cam);
        const c = Math.min(W, H) * .16; ink.ring(W / 2, H / 2, c, '#fff', 1.5); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ink.line([[W / 2 + p * c * .8, H / 2 + q * c * .8], [W / 2 + p * c * 1.2, H / 2 + q * c * 1.2]], '#fff', 1.5);
        ink.text(`${Math.max(0, Math.round(left * 60))} seconds`, W / 2, H / 2 + c + 30, { align: 'center', size: 18, bold: true }); if (left <= 0) crash();
      } else {
        const T = Math.min(1, t / 5), s = 1 - (1 - T) ** 2; const ang = result.missed ? 0 : 1.15 * s, R = 2 + 4.6 * s; cam.position.set(Math.sin(ang) * R, .5 * s, Math.cos(ang) * R); cam.lookAt(0, 0, .5 * s); rock.uniforms.near.value = .3; rock.uniforms.flash.value = result.missed ? 0 : 3 * Math.exp(-t * 2.2); spray.mat.uniforms.t.value = t * .3; spray.mat.uniforms.dpr.value = r.getPixelRatio(); r.render(scene, cam);
        if (!result.missed && t < .5) { x.fillStyle = `rgba(255,255,255,${Math.max(0, .95 - t * 2.4)})`; x.fillRect(0, 0, W, H); } if (stage === 'after' && t > (calm ? 1.5 : 4.2)) report();
      }
    },
  };
} };
