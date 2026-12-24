/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-ui.js — the window where a member's curve is typed (curve-form.js), and what the properties panel says of it.
 *
 *   curveNote(m, part, material) → [text]      a rolled member's figures for the panel, and what to ask the bender
 *   openCurve(ctx, ids)                        the window, for one member or several (each gets the same figures over its own line)
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { commitBoxes } from './num-box.js';
import { getProfile } from './profiles.js';
import { isGenTag } from './gen-kinds.js';
import { rollData } from './curve.js';
import { lineOf, stations, at } from './curve-line.js';
import { lineOfMember } from './curve-shape.js';
import { formOf, typed, solve, bender } from './curve-form.js';

const n1 = (v) => String(Math.round(v * 10) / 10), n2 = (v) => String(Math.round(v * 100) / 100);
const why = (r) => tr('curve.err.' + r.error, r.fills?.why ? { ...r.fills, why: tr('curve.err.' + r.fills.why) } : r.fills);

function askLine(L, profile, material) {
  const w = bender(L, profile, material); if (!w) return [];
  return [tr('curve.ask', { r: n1(w.R), ratio: n1(w.ratio), strain: n2(w.strain * 100), alpha: n1(w.alpha) }) + ' ' + tr(w.known ? 'curve.ask.fy' : 'curve.ask.fy-assumed', { fy: String(Math.round(w.fy)) })];
}
const helixLines = (R, bend, turn, H, twist, right) => [tr('curve.said.helix', { r: n1(R), turn: n1(Math.abs(turn)), h: n1(H), way: tr(turn > 0 ? 'curve.way.ccw' : 'curve.way.cw') }), tr('curve.said.bend', { r: n1(bend), twist: n2(Math.abs(twist)), hand: tr(right ? 'curve.hand.right' : 'curve.hand.left') }), tr('curve.said.confirm')];

export function curveNote(m, part) {
  const r = part && rollData(part); if (!r) return [];
  const L = lineOf(m.curve, lineOfMember(m).F.len), ask = askLine(L, part.profile, m.material);
  if (!m.curve.kind) return [tr('app.curve.data', { r: r.R, dev: r.dev }), ...ask];
  if (r.helix) return [...helixLines(r.helix.R, r.runs[0].R, m.curve.turn, m.curve.H, r.helix.twist, r.helix.right), tr('curve.said.dev', { dev: n1(part.length) }), ...ask];
  return [tr('curve.said.runs', { list: r.runs.map((q) => (q.R ? tr('curve.said.run-arc', { r: n1(q.R), a: n1(q.angle * 180 / Math.PI) }) : tr('curve.said.run-line', { l: n1(q.b - q.a) }))).join(' + ') }), tr('curve.said.dev', { dev: n1(part.length) }), ...ask];
}

const SVG = 'http://www.w3.org/2000/svg';
/** The line seen the way it shows most, with its ends: not to scale with anything. */
function picture(L) {
  const s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 320 130'); s.setAttribute('class', 'dc-curve-pic'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', tr('curve.pic'));
  if (!L) return s;
  const pts = stations(L, 0, L.dev, { err: L.dev / 2000 }).map((q) => at(L, q).p), box = [0, 1, 2].map((k) => { const v = pts.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }), size = box.map(([a, b]) => b - a);
  const y = size[1] >= size[2] ? 1 : 2, k = Math.min(296 / (size[0] || 1), 106 / (size[y] || 1)), P = (p) => [160 + (p[0] - (box[0][0] + box[0][1]) / 2) * k, 65 - (p[y] - (box[y][0] + box[y][1]) / 2) * k];
  const line = document.createElementNS(SVG, 'polyline'); line.setAttribute('points', pts.map((p) => P(p).map((v) => v.toFixed(1)).join()).join(' ')); line.setAttribute('fill', 'none'); line.setAttribute('stroke', 'currentColor'); line.setAttribute('stroke-width', '2.5'); s.append(line);
  pts.length && [pts[0], pts[pts.length - 1]].forEach((p, i) => { const c = document.createElementNS(SVG, 'circle'), [x, z] = P(p); c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', z.toFixed(1)); c.setAttribute('r', '4'); c.setAttribute('fill', i ? 'none' : 'currentColor'); c.setAttribute('stroke', 'currentColor'); s.append(c); });
  return s;
}

export function openCurve(ctx, ids) {
  const { ST, print, edit, field, numIn, selectIn, root } = ctx, list = ids.map((id) => ST.model.member(id)).filter((m) => m && m.type !== 'plate' && !m.outline); if (!list.length) return null;
  const first = list.find((m) => m.curve) || list[0]; let form = formOf(first), focus = null;
  const body = el('div', { className: 'dc-curve' }), profileOf = (m) => getProfile(m.profile, ST.model.state.profiles), partOf = (m) => ST.built.byId.get(m.id);
  const set = (f) => { form = f; focus = document.activeElement?.id || null; draw(); };
  const patch = (o) => set({ ...form, ...o }), put = (group, o) => patch({ [group]: { ...form[group], ...o } });
  // sending the form gives every box its own figure again: one that is as it was is not typed
  const num = (id, v, on, o = {}) => numIn(Number.isFinite(v) ? v : NaN, (w) => { if (Number.isFinite(w) ? Math.abs(w - v) >= 6e-4 || !Number.isFinite(v) : Number.isFinite(v)) on(w); }, { id: 'dc-curve-' + id, empty: true, ...o });
  const axes = [['weak', tr('app.curve.weak')], ['strong', tr('app.curve.strong')]], sideOpts = (axis) => [['1', tr('curve.side.' + axis + '.plus')], ['-1', tr('curve.side.' + axis + '.minus')]];
  const sel = (id, opts, v, on) => selectIn(opts, String(v), on, { id: 'dc-curve-' + id });
  const figures = (group, keys) => keys.flatMap((k) => { const g = form[group], i = num(group + '-' + k, g[k], (v) => set(typed(form, group, k, v))); i.classList.toggle('is-worked', !(k === 'R' && group === 'helix') && !g.by.includes(k)); return field(tr('curve.f.' + k), i); });
  const check = (id, label, on, fn) => { const c = el('input', { type: 'checkbox', className: 'dc-check', id: 'dc-curve-' + id, checked: on }); c.addEventListener('change', () => fn(c.checked)); return field(label, c); };
  const btn = (label, onclick, data, off = false) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: off, dataset: data, onclick }, label);

  const KINDS = {
    straight: () => [],
    arc: () => { const g = form.arc; return [el('p', { className: 'span dc-note' }, tr('curve.arc.two')), ...figures('arc', ['R', 'chord', 'rise', 'a', 'dev']), ...field(tr('app.f.curve-axis'), sel('axis', axes, g.axis, (v) => put('arc', { axis: v }))), ...field(tr('curve.f.side'), sel('side', sideOpts(g.axis), g.side, (v) => put('arc', { side: Number(v) }))),
      ...check('follow', tr('curve.f.follow'), g.follow, (v) => put('arc', { follow: v })), el('p', { className: 'span dc-note' }, tr(g.follow ? 'curve.follow.on' : 'curve.follow.off'))]; },
    runs: () => {
      const R = form.runs, change = (i, o) => patch({ runs: R.map((r, k) => (k === i ? o : r)) }), rows = R.map((r, i) => el('div', { className: 'dc-curve-run', role: 'group', 'aria-label': tr('curve.run', { n: i + 1 }), dataset: { run: String(i) } },
        el('span', { className: 'dc-muted' }, String(i + 1)),
        sel('run-kind-' + i, [['line', tr('curve.run.line')], ['bend', tr('curve.run.bend')]], r.L !== undefined ? 'line' : 'bend', (v) => change(i, v === 'line' ? { L: 1000 } : { R: 3000, by: 'a', v: 45, axis: 'weak', side: 1 })),
        ...(r.L !== undefined ? [el('label', { htmlFor: 'dc-curve-run-l-' + i }, tr('curve.f.L')), num('run-l-' + i, r.L, (v) => change(i, { L: v }))]
          : [el('label', { htmlFor: 'dc-curve-run-r-' + i }, tr('curve.f.R')), num('run-r-' + i, r.R, (v) => change(i, { ...r, R: v })), named(sel('run-by-' + i, ['a', 'dev', 'chord', 'rise'].map((k) => [k, tr('curve.f.' + k)]), r.by, (v) => { const f = typedRun(r); change(i, { ...r, by: v, v: f ? Math.round(f[v] * 1000) / 1000 : r.v }); }), tr('curve.run.by')), named(num('run-v-' + i, r.v, (v) => change(i, { ...r, v })), tr('curve.f.' + r.by)),
            named(sel('run-axis-' + i, axes, r.axis, (v) => change(i, { ...r, axis: v })), tr('app.f.curve-axis')), named(sel('run-side-' + i, sideOpts(r.axis), r.side, (v) => change(i, { ...r, side: Number(v) })), tr('curve.f.side'))]),
        el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('curve.run.remove', { n: i + 1 }), title: tr('curve.run.remove', { n: i + 1 }), disabled: R.length < 2, onclick: () => patch({ runs: R.filter((_, k) => k !== i), keep: 'start' }) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))));
      const bend = R.find((r) => r.R) || { R: 3000, by: 'a', v: 45, axis: 'weak', side: 1 };
      return [el('p', { className: 'span dc-note' }, tr('curve.runs.note')), el('div', { className: 'span dc-row start' }, btn(tr('curve.preset.arc'), () => patch({ runs: [{ L: 1000 }, bend, { L: 1000 }], keep: 'start' }), { curvePreset: 'arc' }), btn(tr('curve.preset.s'), () => patch({ runs: [{ L: 1000 }, bend, { L: 500 }, { ...bend, side: -bend.side }, { L: 1000 }], keep: 'start' }), { curvePreset: 's' })),
        el('div', { className: 'span dc-curve-runs' }, rows), el('div', { className: 'span dc-row start' }, btn(tr('curve.run.add-line'), () => patch({ runs: [...R, { L: 1000 }] }), { curveAdd: 'line' }), btn(tr('curve.run.add-bend'), () => patch({ runs: [...R, { ...bend }] }), { curveAdd: 'bend' })),
        ...field(tr('curve.f.keep'), sel('keep', [['start', tr('curve.keep.start')], ...R.flatMap((r, i) => (r.L !== undefined ? [[String(i), tr('curve.keep.both', { n: i + 1 })]] : []))], form.keep, (v) => patch({ keep: v })))];
    },
    helix: () => { const g = form.helix, toes = ['C', 'LC'].includes(profileOf(first).kind), over = { up: 'down', down: 'up' }; return [el('p', { className: 'span dc-note' }, tr('curve.helix.two')), ...figures('helix', ['R', 'turn', 'H', 'climb', 'pitch']), ...field(tr('curve.f.way'), sel('way', [['1', tr('curve.way.ccw')], ['-1', tr('curve.way.cw')]], g.way, (v) => put('helix', { way: Number(v), ...(toes && over[g.sec] ? { sec: over[g.sec] } : {}) }))), ...check('down', tr('curve.f.down'), g.down, (v) => put('helix', { down: v })),
      ...field(tr('curve.f.section'), sel('section', [...(toes ? [[g.way > 0 ? 'down' : 'up', tr('curve.section.toes.out')], [g.way > 0 ? 'up' : 'down', tr('curve.section.toes.in')]] : [['up', tr('curve.section.up')], ['down', tr('curve.section.down')]]), ['top', tr('curve.section.top')], ['bottom', tr('curve.section.bottom')]], g.sec, (v) => put('helix', { sec: v }))), el('p', { className: 'span dc-note' }, tr('curve.helix.note'))]; },
  };
  const named = (x, label) => { x.setAttribute('aria-label', label); x.title = label; return x; };
  const typedRun = (r) => { const f = typed({ arc: { R: r.R, by: ['R'] } }, 'arc', r.by, r.v).arc; return Number.isFinite(f.dev) ? f : null; };
  const all = () => list.map((m) => ({ m, r: solve(form, m, { profile: profileOf(m), part: partOf(m) }) }));
  const say = el('div', { className: 'dc-curve-say', role: 'status' });

  function told() {
    const rs = all(), one = rs.find((q) => q.m === first), bad = rs.filter((q) => q.r.error), r = one.r;
    if (r.error) { say.replaceChildren(el('p', { className: 'dc-curve-bad', dataset: { curveError: r.error } }, why(r))); return; }
    const lines = [], L = r.L;
    if (L) {
      lines.push(tr('curve.said.dev', { dev: n1(L.dev) }) + ' ' + tr('curve.said.chord', { c: n1(L.chord) }));
      if (L.kind === 'helix') { const g = L.segs[0], c = r.patch.curve; lines.push(...helixLines(c.R, 1 / g.k, c.turn, c.H, g.tau * L.dev * 180 / Math.PI, c.turn * c.H >= 0)); }
      if (r.moved > 0.05) lines.push(tr('curve.said.moved', { d: n1(r.moved), at: r.patch.end.map(n1).join(', ') }));
      if (r.shifted) lines.push(tr('curve.said.shifted'));
    }
    const ask = askLine(L, profileOf(first), first.material);
    say.replaceChildren(...lines.map((s) => el('p', { className: 'dc-note' }, s)), ...ask.map((s) => el('p', { className: 'dc-curve-ask', dataset: { curveAsk: '' } }, s)), ...(bad.length ? [el('p', { className: 'dc-curve-bad' }, tr('curve.many.bad', { n: bad.length, of: list.length, why: why(bad[0].r) }))] : []), picture(L));
  }
  function draw() {
    body.replaceChildren(...(list.length > 1 ? [el('p', { className: 'dc-note' }, tr('curve.many', { n: list.length, name: ST.marks.partMark.get(first.id) || first.name || first.id }))] : []),
      el('div', { className: 'dc-props' }, ...field(tr('curve.f.kind'), sel('kind', ['straight', 'arc', 'runs', 'helix'].map((k) => [k, tr('curve.kind.' + k)]), form.kind, (v) => patch({ kind: v }))), ...KINDS[form.kind](),
        ...(form.kind === 'straight' || (form.kind === 'arc' && !form.arc.follow) ? [] : field(tr('curve.f.cut'), sel('cut', ['', 'start', 'end', 'both'].map((k) => [k, tr('curve.cut.' + (k || 'none'))]), form.cut, (v) => patch({ cut: v }))))), say);
    told(); if (focus) document.getElementById(focus)?.focus();
  }
  const d = openDialog(root, { title: tr('curve.title'), wide: true, body: [body], buttons: [[null, tr('note.cancel')], [apply, tr('curve.apply'), true]] });
  d.dlg.id = 'dc-curve-dlg';
  function apply() {
    if (!commitBoxes(body)) return;
    const rs = all(), bad = rs.find((q) => q.r.error); if (bad) { d.tell(why(bad.r)); return; }
    const gens = list.filter((m) => m.gen && !isGenTag(m.gen)); if (gens.length && !window.confirm(tr('plant.detach.ask'))) return;
    let failed = null;
    const ok = edit(tr('app.undo.curve'), (tx) => { for (const { m, r } of rs) { if (gens.includes(m)) tx.detachMember(m.id); try { tx.updateMember(m.id, r.patch); } catch (e) { failed = e.message; throw e; } } });
    if (ok === null || failed) { d.tell(failed || ''); return; }
    print(tr('curve.done', { n: list.length })); d.close(true);
  }
  draw();
  return d;
}
