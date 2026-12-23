// Plays the whole story by itself in about two minutes. Any touch hands it back.
export class Demo {
  constructor(app) { this.app = app; this.on = false; this.waits = []; this.hand = null; addEventListener('pointerdown', () => this.on && this.stop(true), true); addEventListener('keydown', () => this.on && this.stop(true), true); }
  stop(yours) { if (!this.on) return; this.on = false; this.waits = []; this.hand = null; if (yours) this.app.shell.note('Your turn.'); }
  wait(s) { return new Promise((ok, no) => this.waits.push({ left: s, ok, no })); }
  // moves a value over some seconds, with a soft start and stop
  async slide(a, b, s, f) { for (let t = 0; t < s; t += .05) { const u = t / s, e = u * u * (3 - 2 * u); f(a + (b - a) * e); await this.wait(.05); } f(b); }
  async to(x, y, s = .8) { const h = this.hand ||= { x: innerWidth * .6, y: innerHeight * .75, press: 0 }, a = h.x, b = h.y; h.idle = 0; await this.slide(0, 1, s, u => { h.idle = 0; h.x = a + (x - a) * u; h.y = b + (y - b) * u; }); }
  async over(label) { const e = [...document.querySelectorAll('#tools button')].find(b => b.textContent === label) || document.querySelector('#tools button.act:last-child'); if (!e) return null; const r = e.getBoundingClientRect(); await this.to(r.x + r.width / 2, r.y + r.height / 2, .7); this.hand.press = 1; await this.wait(.25); return e; }
  async press(label) { const e = await this.over(label); e?.click(); await this.wait(.15); }
  async thumb(r) { const b = r.input.getBoundingClientRect(), u = (r.get() - r.input.min) / (r.input.max - r.input.min); await this.to(b.x + 8 + u * (b.width - 16), b.y + b.height / 2, .6); this.hand.press = 1; }
  async drag(r, v, s) { await this.thumb(r); const b = r.input.getBoundingClientRect(); await this.slide(r.get(), v, s, q => { r.set(q); const u = (q - r.input.min) / (r.input.max - r.input.min); this.hand.x = b.x + 8 + u * (b.width - 16); this.hand.press = 1; this.hand.idle = 0; }); }
  async ready(i, opts) { await this.app.go(i, opts); await this.wait(.6); return this.app.chapter; }
  async start() {
    this.stop(); await new Promise(r => setTimeout(r, 60)); this.on = true;
    try {
      let c = await this.ready(0); await this.wait(2.6); const [x, y] = c.where(); await this.to(x, y, 1.2); this.hand.press = 1; await this.wait(.2); c.win(); await this.wait(3); c.all(); await this.wait(8);
      c = await this.ready(1, { round: 1 }); await this.wait(1.2); await this.drag(c.ruler, c.STOP + .1, 8); await this.wait(1.6); await this.press('It hits'); await this.wait(.6); await this.drag(c.ruler, c.max, 3.4); await this.wait(5);
      c = await this.ready(2); await this.wait(6.2); await this.drag(c.slider, 5.2, 1.6); c.go(); await this.wait(9.5);
      c = await this.ready(3); await this.wait(1); for (const [y, p] of [[1, 2.4], [5, 2.4], [10.5, .8]]) { await this.drag(c.when, 1 - (y - .3) / 11.2, .9); await this.drag(c.how, p, .7); c.shoot(); await this.wait(4.2); }
      c = await this.ready(4); await this.wait(2.4); await this.press('Launch'); while (c.stage !== 'near') await this.wait(.2); this.hand = null; while (c.stage === 'near') { const o = c.off; c.steer(-o[0] * .06, -o[1] * .06); await this.wait(.05); } await this.wait(8.5);
      c = await this.ready(5); await this.wait(1.6); await this.drag(c.ruler, 200, 2.2); await this.drag(c.ruler, 83, 1.4); await this.wait(.6); c.stand(); await this.wait(2.2); await this.press('Get behind the wall'); this.hand = null; await this.wait(12);
      c = await this.ready(6); await this.wait(2.4); await this.drag(c.R.rockets, 1, .6); await this.wait(1.6); await this.drag(c.R.rockets, 3, .8); await this.wait(4);
      await this.ready(7); await this.wait(1); this.stop(); this.app.shell.note('Now try it with your own hands.');
    } catch (e) { if (this.on) { console.error(e); this.stop(); } }
  }
  draw(dt) {
    for (const w of [...this.waits]) if ((w.left -= dt) <= 0) { this.waits.splice(this.waits.indexOf(w), 1); w.ok(); }
    const h = this.hand; if (!this.on || !h) return; h.press *= Math.exp(-dt * 5); h.idle = (h.idle || 0) + dt; if (h.idle > 1.6) return; const { ink } = this.app, r = 17 - 6 * h.press; ink.dot(h.x, h.y, r, ink.dark ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.16)'); ink.ring(h.x, h.y, r, ink.black, 2.5);
  }
}
