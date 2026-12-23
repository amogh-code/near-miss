// Find it: four photographs of the same sky, one minute apart. Stars stay. Asteroids move.
import { random } from '../engine/track.js';
import { swarm, story } from '../core.js';
import { THREE, View, Planets } from '../ui/space.js';

const LEVELS = [{ bright: 1, step: 20, stars: 420, rays: 0, seed: 11 }, { bright: .62, step: 13, stars: 700, rays: 3, seed: 29 }, { bright: .42, step: 10, stars: 1000, rays: 7, streak: true, seed: 58 }];

function photograph(W, H, dpr, level) {
  const rnd = random(level.seed), small = W < 700, stars = [], area = Math.sqrt(W * H / 1.1e6);
  for (let i = 0; i < level.stars * Math.max(.5, area); i++) stars.push([rnd() * W, rnd() * H, Math.min(7, .55 * (1 - rnd()) ** -.42)]);
  const a = rnd() * 6.28, rock = { x: W * (small ? .5 : .5 + .16 * rnd()), y: H * (.5 + .1 * rnd()), dx: Math.cos(a) * level.step, dy: Math.sin(a) * level.step * .7 };
  for (const s of stars) if (Math.hypot(s[0] - rock.x, s[1] - rock.y) < 40) s[0] = (s[0] + 90) % W;
  const galaxies = Array.from({ length: 5 }, () => [rnd() * W, rnd() * H, 5 + rnd() * 10, rnd() * 3, .3 + rnd() * .5]);
  const shots = [], decoys = [];
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const x = c.getContext('2d'); x.scale(dpr, dpr);
    const blob = (px, py, r, dark) => { const g = x.createRadialGradient(px, py, 0, px, py, r * 2.1); g.addColorStop(0, `rgba(0,0,0,${dark})`); g.addColorStop(.38, `rgba(0,0,0,${dark * .85})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r * 2.1, 0, 7); x.fill(); };
    const see = .92 + .16 * rnd(), jx = (rnd() - .5) * .7, jy = (rnd() - .5) * .7;
    x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < W * H / 420; i++) x.fillRect(rnd() * W, rnd() * H, 1, 1);
    for (const g of galaxies) { x.save(); x.translate(g[0] + jx, g[1] + jy); x.rotate(g[3]); x.scale(1, g[4]); blob(0, 0, g[2], .38); blob(0, 0, g[2] * .3, .6); x.restore(); }
    for (const s of stars) blob(s[0] + jx, s[1] + jy, Math.max(.8, s[2] * see), Math.min(1, .35 + s[2] * .4));
    blob(rock.x + rock.dx * (k - 1.5) + jx, rock.y + rock.dy * (k - 1.5) + jy, 2.9 * (.6 + .4 * level.bright) * see, .35 + .6 * level.bright);
    for (let i = 0; i < level.rays; i++) if (i % 4 === k) { const px = W * (.12 + .76 * rnd()), py = H * (.3 + .5 * rnd()); decoys.push([px, py]); x.fillStyle = '#000'; x.fillRect(px, py, 2, 5); x.fillRect(px + 2, py + 3, 2, 2); }
    if (level.streak && k === 2) { x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-10, H * .72); x.lineTo(W + 10, H * .36); x.stroke(); }
    shots.push(c);
  }
  return { shots, rock, decoys, stars };
}

export default { name: 'Find it', async enter({ ink, gl, shell, next, alive, calm, app, opts }) {
  let n = 0, plate = null, found = 0, t = 0, wrong = null, stage = 'plate', field = null, view = null, planets = null, days = 0, S = null;
  const make = () => { plate = photograph(ink.W, ink.H, ink.dpr, LEVELS[n]); };
  const lines = ['Tap the dot that moves.', 'Again. This one is fainter.', 'Now with junk in the picture.'];
  const start = k => { n = k; found = 0; t = 0; wrong = null; make(); shell.say(lines[k]); shell.note(k ? '' : 'Four photos of one patch of sky, a minute apart.'); shell.use(k ? shell.button('Skip', all, 'text') : shell.button('Play it for me', () => app.demo.start(), 'quiet')); };
  const maths = () => shell.maths('How fast is a moving dot?', () => `<p>The dot slid 22 arcseconds in four minutes. That is the width of a coin seen from 200 metres.</p><p class="eq"><i>speed</i> = angle × <u>distance</u><br>= 5.6″ per minute × 33 million km<br>= <i>15 km each second</i></p><p>But the photo cannot tell you the distance. A slow rock nearby and a fast rock far away leave the same trail. That is why one night is never enough.</p>`);
  const win = () => { found = 1e-3; shell.say(['Stars stay. Asteroids move.', 'You found a faint one.', 'You see like a survey telescope.'][n]); shell.note(n === 2 ? 'One-photo specks are cosmic rays. The line is a satellite.' : ''); shell.use(maths(), n < 2 ? shell.button('Harder', () => start(n + 1), 'quiet') : null, shell.button('See all of them', all)); };
  async function all() {
    shell.use(); const [data, s] = await Promise.all([swarm(), story()]); if (!alive()) return; stage = 'all'; S = s; t = 0;
    view = new View(); view.set({ far: 1.2, el: 1.35, az: -1 }, true); view.set({ far: 5.4, el: .62 }); planets = new Planets(s.eph, s.t0); field = makeField(gl, data);
    shell.say('43,310 found this way so far.'); shell.note('Every speck is a real asteroid that comes near Earth. Drag to look around.');
    shell.use(shell.button('Is one coming here?', next));
  }
  make(); start(0); if (opts.stage === 'all') all();
  return {
    resize() { if (stage === 'plate') make(); }, leave() { field?.dispose(); },
    where: () => [plate.rock.x, plate.rock.y], win, all, start,
    down(x, y) {
      if (stage !== 'plate' || found) return;
      if (Math.hypot(x - plate.rock.x, y - plate.rock.y) < Math.max(34, LEVELS[n].step * 2.2)) return win();
      const ray = plate.decoys.some(d => Math.hypot(d[0] - x, d[1] - y) < 26); wrong = { x, y, t: 1.6 };
      shell.note(ray ? 'Only in one photo. That is a cosmic ray.' : 'That one stays put. It is a star.');
    },
    drag(x, y, dx, dy) { view?.drag(dx, dy); }, wheel(f) { view?.zoom(f); },
    frame(dt) {
      t += dt; const { x, W, H } = ink;
      if (stage === 'plate') {
        const k = calm ? Math.floor(t / 1.1) % 4 : Math.floor(t / .42) % 4;
        x.drawImage(plate.shots[k], 0, 0, W, H);
        ink.text(`Photo ${k + 1} of 4`, W - (W < 700 ? 20 : 36), W < 700 ? H - 24 : 104, { align: 'right', size: 15 });
        if (found) { found = Math.min(1, found + dt * 2); x.globalAlpha = .9; for (let i = 0; i < 4; i++) ink.dot(plate.rock.x + plate.rock.dx * (i - 1.5), plate.rock.y + plate.rock.dy * (i - 1.5), 3.4, ink.red); x.globalAlpha = 1; ink.mark(plate.rock.x, plate.rock.y, 30 + LEVELS[n].step * 1.5, { part: found, width: 3.5 }); }
        else if (t > 12 && n === 0) ink.ring(plate.rock.x, plate.rock.y, 110 + 12 * Math.sin(t * 3), ink.red, 1.5, [3, 7]);
        if (wrong && (wrong.t -= dt) > 0) { x.globalAlpha = Math.min(1, wrong.t); ink.line([[wrong.x - 9, wrong.y - 9], [wrong.x + 9, wrong.y + 9]], ink.black, 2); ink.line([[wrong.x + 9, wrong.y - 9], [wrong.x - 9, wrong.y + 9]], ink.black, 2); x.globalAlpha = 1; }
      } else { days += dt * (calm ? 2 : 14); if (!app.pointer) view.goal.az += dt * .03; view.shift = [0, W < 700 ? 30 : 40]; view.update(dt, W, H); field.draw(view, days); ink.quiet(-60, -60, W < 700 ? W + 120 : 660, W < 700 ? 250 : 260); planets.draw(ink, view, S.t0 + days * 86400); }
    },
  };
} };

// All known near-Earth asteroids, each solved for its own place on its own orbit by the graphics chip.
export function makeField(gl, data, { fade = 1 } = {}) {
  const r = gl.start(), g = new THREE.BufferGeometry();
  // file: all a, then all e, i, node, peri, M, H, as 16-bit numbers
  const m = data.length / 7; const a = new Float32Array(m * 4), b = new Float32Array(m * 3);
  for (let i = 0; i < m; i++) { const q = k => data[k * m + i] / 65535; a.set([q(0) * 6, q(1), q(2) * Math.PI, q(6) * 27 + 8], 4 * i); b.set([q(3) * 2 * Math.PI, q(4) * 2 * Math.PI, q(5) * 2 * Math.PI], 3 * i); }
  g.setAttribute('position', new THREE.BufferAttribute(b, 3)); g.setAttribute('orbit', new THREE.BufferAttribute(a, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { days: { value: 0 }, dpr: { value: 1 }, fade: { value: fade } }, vertexShader: `
    attribute vec4 orbit; uniform float days, dpr; varying float v;
    void main() { float a = orbit.x, e = orbit.y, M = mod(position.z + days * .01720209895 / (a * sqrt(a)), 6.2831853), E = M + e * sin(M) * (1. + e * cos(M));
      for (int k = 0; k < 6; k++) E -= (E - e * sin(E) - M) / (1. - e * cos(E));
      vec2 p = vec2(a * (cos(E) - e), a * sqrt(1. - e * e) * sin(E)); float cw = cos(position.y), sw = sin(position.y), co = cos(position.x), so = sin(position.x), ci = cos(orbit.z), si = sin(orbit.z);
      vec2 q = vec2(p.x * cw - p.y * sw, p.x * sw + p.y * cw); vec3 w = vec3(q.x * co - q.y * ci * so, q.x * so + q.y * ci * co, q.y * si);
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); float big = clamp((25. - orbit.w) / 9., 0., 1.); gl_PointSize = dpr * (1.1 + 2.6 * big * big) * clamp(4. / gl_Position.w, .7, 2.5); v = .34 + .5 * big; }`,
    fragmentShader: `uniform float fade; varying float v; void main() { vec2 c = gl_PointCoord - .5; if (dot(c, c) > .25) discard; gl_FragColor = vec4(0., 0., 0., v * fade); }` });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; const scene = new THREE.Scene(); scene.add(pts); const cam = new THREE.PerspectiveCamera();
  return { mat, draw(view, days) { view.camera(cam); mat.uniforms.days.value = days; mat.uniforms.dpr.value = r.getPixelRatio(); r.render(scene, cam); }, dispose() { g.dispose(); mat.dispose(); r.clear(); } };
}
