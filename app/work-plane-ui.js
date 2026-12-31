/* SPDX-License-Identifier: Apache-2.0 */
/**
 * work-plane-ui.js — the work plane in the page: the list in the view bar (off, a level, a line, a plane of the model, three points, a face of the
 * steel), the named planes in the left panel, and picking points for something other than a tool (three points, the zero of a grid).
 * mountWorkPlanes(ctx) is called once by start().
 *
 *   ST.workPlane = { key, P, name } | null    the one in use: this window's own. key: of planeAt, or 'own' for one without a name in the model
 *   refresh()                  after the model changed: the one in use follows its level or line, and is put off when that is gone
 *   set(key | { P, name } | null), look()
 *   lines(own) → [{ group, items: [[value, label]] }]   the elevations there are, as the list of the view bar has them: a lettered line of the first grid by
 *       its label, any other by '#' and its key; '#own' is the plane in use when it has no name
 *   elevationOf(value) → { grid, plane, depth, own, setDepth(tx, v) } | null
 *   pick(n, say, done), toolStarted(tool), click(node), options()     the tools 'wpick' and 'wface'
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { planeAt, throughPoints, facePlane, makePlane, about, level as isLevel, upright } from './work-plane.js';
import { straightLines, gridsOf } from './grids.js';
import { elevDepthOf } from './elevdepth.js';
import { add, mul, near } from './geom.js';

const show = (v) => String(Math.round(v * 100) / 100 + 0);

export function mountWorkPlanes(ctx) {
  const { ST, ui, print, edit } = ctx, s = () => ST.model.state;
  let picking = null, before = 'select';

  // ---- names ----
  const lineName = (l) => tr('app.view.grid', { label: l.say });
  function nameOf(key) {
    if (/^z:/.test(key)) return s().levels[Number(key.slice(2))]?.name || '';
    if (/^p\d+$/.test(key)) return s().workPlanes?.find((p) => p.id === key)?.name || '';
    const P = planeAt(s(), key); return P?.line ? lineName(P.line) : '';
  }
  /** What a person sees of a plane: level, plumb with its direction, or its slope. */
  function words(P) { const a = about(P); return isLevel(P) ? tr('wp.is.level', { z: show(P.o[2]) }) : upright(P) ? tr('wp.is.plumb', { turn: show(a.turn) }) : tr('wp.is.slope', { slope: show(a.slope) }); }
  function groups() {
    const all = straightLines(s()), of = (f, key) => all.filter(f).map((l) => [key(l), lineName(l)]), out = [];
    const put = (label, items) => { if (items.length) out.push({ group: label, items }); };
    put(tr('wp.g.lettered'), of((l) => !l.grid && l.axis === 'y', (l) => l.key)); put(tr('wp.g.numbered'), of((l) => !l.grid && l.axis === 'x', (l) => l.key));
    for (const G of gridsOf(s())) if (!G.main) put(tr('wp.g.grid', { name: G.name }), of((l) => l.grid === G.id, (l) => l.key));
    put(tr('wp.g.named'), (s().workPlanes || []).map((p) => [p.id, p.name]));
    return out;
  }
  const valueOf = (key) => (/^y:/.test(key) && key[2] !== '#' ? key.slice(2) : '#' + key), keyOf = (v) => (String(v).startsWith('#') ? v.slice(1) : 'y:' + v);
  const own = () => (ST.workPlane?.key === 'own' ? ST.workPlane : null);
  function lines() { const g = groups().map((q) => ({ ...q, items: q.items.map(([k, l]) => [valueOf(k), l]) })); if (own()) g.push({ group: tr('wp.title'), items: [['#own', own().name]] }); return g; }
  function elevationOf(value) {
    const key = keyOf(value), st = s();
    if (key === 'own') return own() ? { grid: null, plane: own().P, own: null, depth: ownDepth ?? elevDepthOf(st, null), setDepth: null } : null;
    const P = planeAt(st, key); if (!P) return null;
    const l = P.line, main = l && !l.grid && l.axis === 'y', rec = l ? null : st.workPlanes.find((p) => p.id === key);
    return { grid: main ? st.grids.y.find((g) => g.label === l.label) : null, plane: P, own: P.depth || null, depth: elevDepthOf(st, { depth: P.depth }),
      setDepth: (tx, v) => { if (l) tx.setGridDepth(l.axis, l.label, v, l.grid); else tx.putPlane({ ...rec, depth: checked(v) }, key); } };
  }
  const checked = (v) => { if (v !== null && !(v >= 50 && v <= 100000)) throw new Error(tr('model.err.elevdepth', { min: 50, max: 100000 })); return v ?? undefined; };
  let ownDepth = null;

  // ---- the one in use ----
  function set(what) {
    if (!what) { if (!ST.workPlane) return; ST.workPlane = null; print(tr('wp.off')); }
    else if (typeof what === 'string') { const P = planeAt(s(), what); if (!P) return; ST.workPlane = { key: what, P, name: nameOf(what) }; }
    else ST.workPlane = { key: 'own', P: what.P, name: what.name };
    apply(); ctx.syncViews(); renderPlanes(); ctx.renderProps();
    if (ST.workPlane) print(tr('wp.on', { name: ST.workPlane.name, is: words(ST.workPlane.P) }));
  }
  function apply() { if (ST.view) { ST.view.workPlane = ST.workPlane ? { ...ST.workPlane.P, name: ST.workPlane.name } : null; ST.view.drawOverlay(); } renderBar(); }
  function refresh() {
    const W = ST.workPlane;
    if (W && W.key !== 'own') { const P = planeAt(s(), W.key); if (P) ST.workPlane = { key: W.key, P, name: nameOf(W.key) }; else { ST.workPlane = null; print(tr('wp.gone', { name: W.name })); } }
    apply(); if (!ui.planes.contains(ui.planes.ownerDocument.activeElement)) renderPlanes();
  }
  function look() {
    const W = ST.workPlane; if (!W) return;
    if (/^z:/.test(W.key)) { ui.vlevel.value = nameOf(W.key); ctx.setView('plan'); return; }
    ui.vgrid.value = valueOf(W.key); ctx.setView('elevation');
  }
  function renderBar() {
    const W = ST.workPlane, sel = ui.wplane, opt = ([v, l]) => el('option', { value: v }, l), grp = (label, items) => el('optgroup', { label }, ...items.map(opt));
    sel.replaceChildren(opt(['', tr('wp.none')]), ...(own() ? [opt(['own', W.name])] : []), grp(tr('wp.g.levels'), s().levels.map((l, i) => ['z:' + i, l.name])), ...groups().map((g) => grp(g.group, g.items)),
      grp(tr('wp.g.new'), [['!points', tr('wp.new.points')], ['!face', tr('wp.new.face')]]));
    sel.value = W ? W.key : ''; ui.wplaneBox.classList.toggle('is-on', !!W); ui.wplaneLook.hidden = !W;
    sel.title = W ? tr('wp.on.title', { name: W.name, is: words(W.P) }) : tr('wp.title.off');
  }
  ui.wplane.addEventListener('change', () => { const v = ui.wplane.value; if (v === '!points') { ui.wplane.value = ST.workPlane?.key || ''; threePoints(); } else if (v === '!face') { ui.wplane.value = ST.workPlane?.key || ''; pickFace(); } else set(v === 'own' ? own() : v || null); });
  ui.wplaneLook.addEventListener('click', look);

  // ---- picking ----
  function pick(n, say, done) { const back = ST.tool === 'wpick' || ST.tool === 'wface' ? before : ST.tool; if (!ST.view) { print(tr('wp.noview')); return; } ctx.setTool('wpick'); picking = { n, say, done, pts: [] }; before = back; ctx.renderProps(); print(say(0)); }
  const finish = () => { picking = null; ctx.setTool(['move', 'split', 'paste', 'wallcut', 'walltrim'].includes(before) ? 'select' : before); };   // those have lost what they were working on
  function click(node) {
    if (!picking) return;
    const p = [...node.p]; if (picking.pts.some((q) => near(q, p))) { print(tr('wp.same')); return; }
    picking.pts.push(p);
    if (picking.pts.length < picking.n) { ST.view.rubberFrom = p; ST.view.drawOverlay(); print(picking.say(picking.pts.length)); ctx.renderProps(); return; }
    const { done, pts } = picking; if (done(pts) === false) { picking.pts.pop(); return; }
  }
  function threePoints() {
    pick(3, (i) => tr('wp.points.' + (i + 1)), (pts) => { const P = throughPoints(...pts); if (!P) { print(tr('wp.points.line')); return false; } finish(); set({ P, name: tr('wp.own.points') }); return true; });
  }
  const pickPoint = (say, done) => pick(1, () => say, (pts) => { finish(); done(pts[0]); return true; });
  function pickFace() { if (!ST.view) { print(tr('wp.noview')); return; } const back = ST.tool === 'wpick' || ST.tool === 'wface' ? before : ST.tool; ctx.setTool('wface'); before = back; print(tr('wp.face.how')); }
  function faceClick(hit) {
    const r = hit?.ref, B = ST.built; if (!r || !hit.point) { print(tr('wp.face.none')); return; }
    const parts = r.kind === 'member' ? [B.byId.get(r.id)] : r.kind === 'conn' ? B.parts.filter((p) => p.conn === r.id) : r.kind === 'stair' ? B.parts.filter((p) => p.stair === r.id) : [], got = parts.filter(Boolean).map((p) => ({ p, F: facePlane(p, hit.point) })), good = got.filter((g) => !g.F.why).sort((a, b) => a.F.d - b.F.d)[0];
    if (!good) { print(tr(got.some((g) => g.F.why === 'bent') ? 'wp.face.bent' : 'wp.face.none')); return; }
    const { d, round, ...P } = good.F; void d; finish(); set({ P, name: tr('wp.own.face', { mark: ST.marks.partMark.get(good.p.id) || '' }) }); if (round) print(tr('wp.face.round'));
  }
  function toolStarted(t) { if (t !== 'wpick') picking = null; if (t === 'wface' && ST.view) ST.view.partPick = { click: faceClick, move() {} }; }
  const options = () => [el('p', { className: 'dc-note' }, ST.tool === 'wface' ? tr('wp.face.how') : picking ? picking.say(picking.pts.length) : ''), el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: finish }, tr('app.ask.cancel')))];

  // ---- the left panel ----
  function renderPlanes() {
    const list = s().workPlanes || [], W = ST.workPlane, btn = (label, onclick, data = {}, off = false) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick, disabled: off, dataset: data }, label), out = [];
    out.push(el('p', { className: 'dc-note', dataset: { wpNow: '' } }, W ? tr('wp.now', { name: W.name, is: words(W.P) }) : tr('wp.now.none')));
    out.push(el('div', { className: 'dc-actions' }, btn(tr('wp.new.points'), threePoints, { wpPoints: '' }), btn(tr('wp.new.face'), pickFace, { wpFace: '' }), ...(W ? [btn(tr('wp.look'), look, { wpLook: '' }), btn(tr('wp.none'), () => set(null), { wpOff: '' })] : [])));
    if (W) {
      const by = el('input', { type: 'text', className: 'dc-input', id: 'dc-wp-by', inputMode: 'decimal', autocomplete: 'off', value: '' }), name = el('input', { type: 'text', className: 'dc-input', id: 'dc-wp-name', maxLength: 40, autocomplete: 'off', value: '' });
      const f1 = el('form', { className: 'dc-ptform', dataset: { wpBy: '' } }, el('label', { for: 'dc-wp-by' }, tr('wp.by')), by, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('wp.by.go')));
      f1.addEventListener('submit', (e) => { e.preventDefault(); const r = ctx.readNum(by.value); if (!r.ok || !r.value || Math.abs(r.value) > 1e6) { print(tr('wp.by.bad')); return; } const P = W.P; set({ P: { ...makePlane(add(P.o, mul(P.n, r.value)), P.u, P.n) }, name: tr('wp.own.by', { name: W.name.slice(0, 30), d: (r.value > 0 ? '+' : '−') + show(Math.abs(r.value)) }) }); });
      const f2 = el('form', { className: 'dc-ptform', dataset: { wpKeep: '' } }, el('label', { for: 'dc-wp-name' }, tr('wp.keep.name')), name, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('wp.keep.go')));
      f2.addEventListener('submit', (e) => { e.preventDefault(); const { o, u, n } = W.P, id = edit(tr('wp.undo.keep'), (tx) => tx.putPlane({ name: name.value, o, u, n })); if (id) { name.blur(); set(id); print(tr('wp.kept', { name: nameOf(id) })); } });
      out.push(f1, f2);
    }
    if (list.length) out.push(el('ul', { className: 'dc-list dc-planes', dataset: { wpList: '' } }, ...list.map((p) => {
      const P = planeAt(s(), p.id), on = W?.key === p.id, box = el('input', { type: 'checkbox', checked: !!p.sheet, onchange: (e) => { edit(tr('wp.undo.sheet'), (tx) => tx.putPlane({ ...p, sheet: e.target.checked }, p.id)); renderPlanes(); } });
      return el('li', {}, el('button', { type: 'button', className: 'dc-linkbtn', 'aria-pressed': String(on), title: words(P), onclick: () => set(on ? null : p.id) }, p.name), el('span', { className: 'dc-row' }, el('label', { className: 'dc-tick', title: tr('wp.sheet.title') }, box, ' ' + tr('wp.sheet')),
        el('button', { type: 'button', className: 'shell-x', title: tr('wp.remove', { name: p.name }), 'aria-label': tr('wp.remove', { name: p.name }), onclick: () => { edit(tr('wp.undo.remove'), (tx) => tx.dropPlane(p.id)); renderPlanes(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
    })));
    ui.planes.replaceChildren(...out);
  }

  return { set, refresh, look, lines, elevationOf, valueOf, keyOf, pickPoint, toolStarted, click, options, groups, setOwnDepth: (v) => { ownDepth = checked(v) ?? null; }, reset: () => { ST.workPlane = null; ownDepth = null; } };
}
