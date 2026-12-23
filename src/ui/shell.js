// The words and controls around the picture. One sentence at a time.
const $ = q => document.querySelector(q);
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
export class Shell {
  constructor() { this.tools = $('#tools'); this.extra = $('#extra'); this.panel = $('#maths'); this.steps = $('#steps'); addEventListener('keydown', e => { if (e.key === 'Escape') this.panel.hidden = true; }); }
  say(s) { const h = $('#say'); if (h.textContent !== s) { h.textContent = s; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) h.animate([{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' }); } }
  note(s = '') { const n = $('#note'); if (n.textContent !== s) n.textContent = s; }
  reset() { this.tools.replaceChildren(); this.extra.replaceChildren(); this.panel.hidden = true; this.note(); }
  use(...els) { this.tools.replaceChildren(...els.filter(Boolean)); }
  button(label, onclick, kind = '') { return el('button', { className: 'act ' + kind, onclick, 'data-touch': '' }, label); }
  ruler({ label, min, max, step = 'any', value, show, input, change, red }) {
    const b = el('b'), i = el('input', { type: 'range', min, max, step, value }), w = el('label', { className: 'ruler' + (red ? ' red' : '') }, el('span', {}, label, b), i);
    i.setAttribute('aria-label', label); i.value = value; const put = () => { const s = show(+i.value); b.textContent = s; i.setAttribute('aria-valuetext', s); }; put();
    i.addEventListener('input', () => { put(); input && input(+i.value); }); i.addEventListener('change', () => change && change(+i.value));
    w.get = () => +i.value; w.set = (v, quiet) => { i.value = v; put(); if (!quiet && input) input(+i.value); }; w.input = i; return w;
  }
  // maths: { title, body() } with live numbers, opened only when asked for
  maths(title, body) { const b = this.button('Show the maths', () => { this.openMaths(title, body); }, 'text'); return b; }
  openMaths(title, body) { this.panel.replaceChildren(el('button', { className: 'shut', ariaLabel: 'Close', onclick: () => { this.panel.hidden = true; } }, '×'), el('h2', {}, title)); const d = el('div'); d.innerHTML = body(); this.panel.append(d); this.panel.hidden = false; this.panel.querySelector('.shut').focus({ preventScroll: true }); }
  nav(chapters, go) { this.steps.replaceChildren(...chapters.map((c, i) => { const b = el('button', { onclick: () => go(i), ariaLabel: `${i + 1}. ${c.name}` }, el('span', {}, c.name)); return b; })); }
  mark(i) { [...this.steps.children].forEach((b, k) => { b.toggleAttribute('aria-current', k === i); b.classList.toggle('done', k < i); }); }
}
