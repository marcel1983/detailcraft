/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dims-tool.js — moving, hiding and adding dimensions on a sheet (dim-adjust.js, kept in the model as state.dimEdits), the first of the sheet's tools
 * (sheet-tools.js): click one on the canvas, drag it (or the arrow keys, Shift for 5 mm) across its line, Delete hides it; the bar under the sheet puts it
 * back and shows the hidden ones again; the edits the model no longer matches are listed with all that is unattached (sheet-tools.js).
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { MAX_SHIFT, sigOf, spaceAt } from './dim-adjust.js';

export function dimsTool(host) {
  const { ctx, canvas, bar, sheet, commit, paint, sync } = host;
  const q = (n) => bar.querySelector('[data-dimbar-' + n + ']');
  const across = (g, d) => (g.dir === 'a' ? d[0] * g.n[0] + d[1] * g.n[1] : g.dir === 'h' ? d[1] : d[0]);   // how far a pointer's way takes a dimension across its line
  let pick = null, drag = null, adding = null;   // adding: null, or { first: snap | null } while a dimension is being added
  let space = null;   // the figure of the row's space clicked: a connection's parameters are matched to it
  const tool = {
    id: 'dims',
    hit(p) { const g = hit(p); return g ? { area: (g.box.x1 - g.box.x0 + 1) * (g.box.y1 - g.box.y0 + 1) } : null; },
    paint: () => marksOn(),
    down(p) {
      if (adding) { addAt(p); return false; }
      const g = hit(p);
      pick = g ? g.key : null;
      space = g ? spaceAt(g, g.dir === 'h' ? p[0] : p[1]) : null;   // { len, conns }
      drag = g ? { p, g } : null;
      return !!g;
    },
    move(p) { if (drag) { drag.d = across(drag.g, [p[0] - drag.p[0], p[1] - drag.p[1]]); paint(); } },
    up() { const d = drag; drag = null; if (d && Math.abs(d.d || 0) >= 0.5) move(d.g, d.d); },
    cancel() { drag = null; },
    again(p) { if (drag) drag.p = p; },
    key(e) {
      if (adding) { if (e.key !== 'Escape') return false; adding = null; host.take(null); say = ''; paint(); sync(); return true; }
      const g = current(); if (!g) return false;
      const step = e.shiftKey ? 5 : 1, keys = g.dir === 'a' ? Object.fromEntries(Object.entries({ ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }).map(([k, d]) => [k, step * Math.sign(Math.round(across(g, d) * 1e4))]).filter(([, d]) => d)) : g.dir === 'h' ? { ArrowUp: step, ArrowDown: -step } : { ArrowRight: step, ArrowLeft: -step };
      if (keys[e.key]) move(g, keys[e.key]);
      else if (e.key === 'Delete' || e.key === 'Backspace') q('hide').click();
      else if (e.key === 'Escape') { pick = null; paint(); sync(); } else return false;
      return true;
    },
    leave() { pick = null; space = null; drag = null; adding = null; say = ''; },
    changed() { drag = null; if (pick && !current()) pick = null; },
  };
  const groups = () => sheet()?.adjust?.groups || [];
  const hit = (p) => {
    let best = null, area = Infinity;
    for (const g of groups()) {
      if (g.hidden) continue;
      const b = g.box, m = 1.5;
      if (p[0] < b.x0 - m || p[0] > b.x1 + m || p[1] < b.y0 - m || p[1] > b.y1 + m) continue;
      const a = (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1);
      if (a < area) { area = a; best = g; }
    }
    return best;
  };
  const current = () => (pick ? groups().find((g) => g.key === pick) : null);
  function marksOn() {
    if (adding) { const sn = (sheet()?.adjust?.snaps || []).filter((s) => !adding.first || s.view === adding.first.view); return { dots: sn.map((s) => s.p), marks: adding.first ? [adding.first.p] : [] }; }
    const g = current(), by = drag?.d || 0;
    return g && !g.hidden ? { box: g.box, dx: drag?.g.dir === 'v' ? by : drag?.g.dir === 'a' ? by * g.n[0] : 0, dy: drag?.g.dir === 'h' ? by : drag?.g.dir === 'a' ? by * g.n[1] : 0 } : null;
  }
  const nearest = (p, view) => { let best = null, d = 3; for (const s of sheet()?.adjust?.snaps || []) { if (view && s.view !== view) continue; const e = Math.hypot(s.p[0] - p[0], s.p[1] - p[1]); if (e < d) { d = e; best = s; } } return best; };
  let say = '';   // a passing message in the bar while adding
  function panel() {
    const gs = groups(), g = current(), hidden = gs.filter((x) => x.hidden).length;
    host.say(adding ? say || tr(adding.first ? 'dwg.adj.add.second' : 'dwg.adj.add.first') : g ? tr('dwg.adj.sel', { label: g.label || '—' }) + (space ? ' ' + tr('dwg.adj.space', { mm: String(space.len) }) : '') + (g.shift ? ' ' + tr('dwg.adj.moved', { mm: String(g.shift) }) : '') : tr('dwg.adj.hint'));
    q('hide').disabled = !g || !!adding; q('reset').disabled = !g || !g.shift || !!adding;
    q('hide').textContent = tr(g?.add ? 'dwg.adj.remove' : 'dwg.adj.hide');
    q('add').textContent = tr(adding ? 'dwg.adj.add.cancel' : 'dwg.adj.add'); q('add').setAttribute('aria-pressed', adding ? 'true' : 'false');
    q('show').hidden = !hidden; q('show').textContent = tr('dwg.adj.show', { n: hidden });
    // the connections the selected dimension measures: one button each opens it, its matching parameters marked
    const cs = !adding && g && !g.hidden ? (space?.conns || g.conns || []).filter((c) => ctx.connName(c)).slice(0, 3) : [];
    const names = cs.map((c) => ctx.connName(c)), twice = (n) => names.filter((x) => x === n).length > 1;
    q('conns').hidden = !cs.length;
    q('conns').replaceChildren(...cs.map((c, i) => {
      const keys = ctx.connParams(c, space ? [space.len] : g.figs || []), name = names[i] + (twice(names[i]) ? ' (' + (names.slice(0, i + 1).filter((x) => x === names[i]).length) + ')' : '');
      const b = el('button', { type: 'button', className: 'btn-line btn-sm-dc' }, tr('dwg.adj.conn', { name }));
      b.title = keys.length ? tr('dwg.adj.conn.params', { list: keys.map((k) => ctx.paramLabel(k, c)).join(', ') }) : tr('dwg.adj.conn.title');
      b.addEventListener('click', () => { bar.closest('dialog')?.close(); ctx.openConn(c, keys); });
      return b;
    }));
  }
  const id = () => sheet()?.id, on = () => ({ sheet: id(), ...(sheet()?.own ? { own: sheet().own } : {}) });   // own: a dimension stays with its piece when the marks change
  const move = (g, by) => commit(tr('dwg.adj.undo.move'), (tx) => tx.setDimEdit({ ...on(), key: g.key, shift: Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, Math.round(((g.shift || 0) + by) * 2) / 2)), ...(g.add ? { add: g.add } : {}) }, g.edit));
  /** Adding a dimension: the first click picks a point of the steel, the second another in the same view; it runs the way they are farther apart. */
  function addAt(p) {
    const s = nearest(p, adding.first?.view);
    if (!s) { say = tr('dwg.adj.add.none'); sync(); return; }
    if (!adding.first) { adding.first = s; say = ''; paint(); sync(); return; }
    const a = adding.first, dir = Math.abs(s.p[0] - a.p[0]) >= Math.abs(s.p[1] - a.p[1]) ? 'h' : 'v', k = dir === 'h' ? 0 : 1;
    if (Math.abs(s.m[k] - a.m[k]) < 0.5) { say = tr('dwg.adj.add.zero'); sync(); return; }
    const [m1, m2] = [a.m, s.m].sort((x, y) => x[k] - y[k]), key = '+' + a.view + '|' + dir + '|' + sigOf(m1) + '|' + sigOf(m2);
    // it goes outside the view, on the side of the view the two points are nearer to
    const all = (sheet()?.adjust?.snaps || []).filter((x) => x.view === a.view).map((x) => x.p[1 - k]), mid = (Math.min(...all) + Math.max(...all)) / 2;
    const side = (a.p[1 - k] + s.p[1 - k]) / 2 >= mid ? 1 : -1, edge = side > 0 ? Math.max(...all) : Math.min(...all), near = side > 0 ? Math.max(a.p[1 - k], s.p[1 - k]) : Math.min(a.p[1 - k], s.p[1 - k]);
    const off = side * Math.min(MAX_SHIFT, Math.abs(edge - near) + 10);
    adding = null; host.take(null); say = ''; pick = key;
    commit(tr('dwg.adj.undo.add'), (tx) => tx.setDimEdit({ ...on(), key, add: { view: a.view, dir, a: m1, b: m2, off } }));
  }
  q('add').addEventListener('click', () => { adding = adding ? null : { first: null }; host.take(adding ? tool : null); say = ''; pick = null; paint(); sync(); canvas.focus(); });
  q('hide').addEventListener('click', () => { const g = current(); if (g) { pick = null; commit(tr(g.add ? 'dwg.adj.undo.remove' : 'dwg.adj.undo.hide'), (tx) => tx.setDimEdit(g.add ? { ...on(), key: g.key } : { ...on(), key: g.key, hide: true, shift: g.shift }, g.edit)); } });   // an added one is removed
  q('reset').addEventListener('click', () => { const g = current(); if (g) commit(tr('dwg.adj.undo.reset'), (tx) => tx.setDimEdit({ ...on(), key: g.key, ...(g.add ? { add: g.add } : {}) }, g.edit)); });
  q('show').addEventListener('click', () => { const keys = groups().filter((g) => g.hidden).map((g) => g.key); commit(tr('dwg.adj.undo.show'), (tx) => { for (const k of keys) { const g = groups().find((x) => x.key === k); tx.setDimEdit({ ...on(), key: k, shift: g?.shift }, g?.edit); } }); });
  /** What was moved, hidden or added here and measures nothing now (sheet-tools.js). */
  tool.lost = () => { const n = sheet()?.adjust?.lost?.length || 0; return n ? [{ title: tr('lost.dims'), n, words: tr('lost.dims.n', { n }), why: tr('dwg.adj.lost.title'), acts: [[tr('lost.remove'), () => commit(tr('dwg.adj.undo.lost'), (tx) => tx.clearDimEdits(id(), sheet()?.adjust?.lost || [], sheet()?.own || null))]] }] : []; };
  tool.panel = panel;
  return tool;
}
