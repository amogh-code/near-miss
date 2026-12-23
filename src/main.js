import { Ink } from './ui/ink.js';
import { GL } from './ui/space.js';
import { Shell } from './ui/shell.js';
import find from './chapters/1-find.js';
import odds from './chapters/2-odds.js';
import late from './chapters/3-late.js';
import push from './chapters/4-push.js';
import hit from './chapters/5-hit.js';
import city from './chapters/6-city.js';
import command from './chapters/7-command.js';
import check from './chapters/8-check.js';
import { Demo } from './demo.js';

const chapters = [find, odds, late, push, hit, city, command, check];
const ink = new Ink(document.querySelector('#ink')), gl = new GL(document.querySelector('#gl')), shell = new Shell();
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = { ink, gl, shell, calm, chapter: null, index: -1, pointer: null, dark(on) { document.documentElement.classList.toggle('dark', on); if (ink.dark !== on) for (const ms of [30, 700]) setTimeout(() => window.Amogh?.refresh?.(), ms); ink.dark = on; } };
let token = 0;

app.go = async (i, opts = {}) => {
  const mine = ++token; app.chapter?.leave?.(); app.chapter = null; app.dark(false); shell.reset(); gl.clear(); ink.clear(); shell.mark(i); app.index = i;
  history.replaceState(null, '', '#' + (i + 1));
  try { const c = await chapters[i].enter({ ...app, app, opts, next: () => app.go(i + 1), alive: () => mine === token }); if (mine === token) { app.chapter = c; c.resize?.(); } else c.leave?.(); }
  catch (e) { if (mine !== token) return; console.error(e); shell.say('That did not load.'); shell.note('Check your connection, then try again.'); shell.use(shell.button('Try again', () => app.go(i))); }
};
shell.nav(chapters, i => { app.demo.stop(); app.go(i); });
app.demo = new Demo(app);

const at = e => [e.clientX, e.clientY];
ink.canvas.addEventListener('pointerdown', e => { ink.canvas.setPointerCapture(e.pointerId); app.pointer = at(e); app.chapter?.down?.(...at(e)); });
ink.canvas.addEventListener('pointermove', e => { const p = at(e); if (app.pointer) { app.chapter?.drag?.(...p, p[0] - app.pointer[0], p[1] - app.pointer[1]); app.pointer = p; } else app.chapter?.hover?.(...p); });
const up = e => { if (app.pointer) { app.pointer = null; app.chapter?.up?.(...at(e)); } };
ink.canvas.addEventListener('pointerup', up); ink.canvas.addEventListener('pointercancel', up);
ink.canvas.addEventListener('wheel', e => { e.preventDefault(); app.chapter?.wheel?.(Math.exp(e.deltaY * .0012)); }, { passive: false });
addEventListener('resize', () => { ink.resize(); gl.resize(); app.chapter?.resize?.(); });
addEventListener('hashchange', () => { const i = +location.hash.slice(1) - 1; if (i >= 0 && i < chapters.length && i !== app.index) app.go(i); });

let last = 0; app.time = 0;
app.tick = dt => { app.time += dt; if (app.chapter) { ink.clear(); app.chapter.frame(dt, app.time); } app.demo.draw(dt); };
const loop = now => { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (!app.frozen) app.tick(dt); requestAnimationFrame(loop); };
window.nearMiss = app;
app.go(Math.max(0, Math.min(chapters.length - 1, (+location.hash.slice(1) || 1) - 1)));
requestAnimationFrame(loop);
