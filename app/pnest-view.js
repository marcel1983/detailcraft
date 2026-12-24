/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-view.js — one laid sheet on the screen: its pieces true to shape, dragged, turned and fixed by hand with what they run into shown while they move. Part of the Nesting tab (pnest-ui.js).
 *   mountSheetView(h) → { panel(nest, sheet, no) → [elements], pick(list), forget() }
 *   pathOf(loop) → the d of an SVG path, arcs as arcs
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { cutPlan, markOf, markSpot, bendLines } from './pnest-order.js';
import { holeLoop, turnLoop, boxOf } from './pnest-geo.js';
import { clashesOn, wrongIn, useOf, HARD } from './pnest-job.js';
import { checkSheet } from './pnest-check.js';
import { gapOf, edgeOf } from './pnest-run.js';
import { moveItems, fixItems, toSheet, takeOff } from './pnest-state.js';
import { sheetName, sizeOf, sourceOf, steelOf, piecesTable, mm, pc } from './pnest-list.js';

const NS = 'http://www.w3.org/2000/svg', r2 = (v) => Math.round(v * 100) / 100 + 0;
const svg = (tag, at = {}, ...kids) => { const q = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) if (v !== undefined && v !== null) q.setAttribute(k, v); q.append(...kids); return q; };
export function pathOf(loop) {
  let d = ''; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; if (!i) d += 'M' + r2(a[0]) + ' ' + r2(a[1]); const k = a[2] || 0; if (!k) { d += 'L' + r2(b[0]) + ' ' + r2(b[1]); return; } const c = Math.hypot(b[0] - a[0], b[1] - a[1]), r = r2(c * (1 + k * k) / (4 * Math.abs(k))); d += `A${r} ${r} 0 ${Math.abs(k) > 1 ? 1 : 0} ${k > 0 ? 1 : 0} ${r2(b[0])} ${r2(b[1])}`; }); return d + 'Z';
}
const FEW = 200;
export function mountSheetView(h) {
  const { ST, print, btn, field, input, select, table } = h; let on = new Set(), of = '', zoom = 1, all = false, plan = null, step = 10;
  const edit = (key, fn, vars = {}) => { const ok = h.edit(tr('pnest.undo.' + key, vars), (tx) => { fn(tx); return true; }); h.again(); return ok; };
  const say = (nest, f, sheet) => tr('pnest.fault.' + f.k, { a: markOf(nest.shapes[sheet.items[f.i].k]), b: f.j === undefined ? '' : markOf(nest.shapes[sheet.items[f.j].k]), d: mm(Math.max(0, f.d || 0)) });

  function picture(nest, s, bad, old) {
    const L = s.L, W = s.W, pad = Math.max(L, W) * 0.012, flip = svg('g', { transform: `translate(0 ${r2(W)}) scale(1 -1)` }), rim = s.out || [[0, 0], [L, 0], [L, W], [0, W]], tall = Math.max(L, W) / 75;
    const box = svg('svg', { class: 'dc-pnest-sheet', viewBox: [-pad, -pad, L + 2 * pad, W + 2 * pad].map(r2).join(' '), role: 'group', 'aria-label': tr('pnest.sheet.aria', { name: h.name(nest, s), n: s.items.length }), 'data-pn-sheet': s.id, style: zoom !== 1 ? `width:${zoom * 100}%;max-width:none` : null }); box.append(flip);
    flip.append(svg('path', { class: 'plate', 'fill-rule': 'evenodd', d: [rim, ...(s.open || [])].map(pathOf).join('') })); for (const r of s.left || []) flip.append(svg('path', { class: 'rest', d: pathOf(r.o) }, svg('title', {}, r.name)));
    const texts = svg('g', { class: 'txt', 'aria-hidden': 'true' }), groups = [], place = (q, dx = 0, dy = 0) => `translate(${r2(q.x + dx)} ${r2(q.y + dy)})` + (q.a ? ` rotate(${q.a})` : ''), color = (i) => { const f = bad.filter((b) => b.i === i || b.j === i); return (f.some((b) => HARD.includes(b.k)) ? ' bad' : f.length ? ' near' : '') + (old.has(i) ? ' old' : ''); };
    const label = (q, i, dx = 0, dy = 0) => { const sh = nest.shapes[q.k], text = markOf(sh), at = markSpot(sh, text, tall); if (!at) return null; const [p] = turnLoop([[at.x, at.y]], q.a || 0, q.x + dx, q.y + dy); let a = (at.a + (q.a || 0)) % 360; if (a > 90.01 && a <= 270.01) a = (a + 180) % 360; return svg('text', { x: r2(p[0]), y: r2(W - p[1]), 'font-size': r2(at.h * 1.15), 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: a ? `rotate(${r2(-a)} ${r2(p[0])} ${r2(W - p[1])})` : null }, text); };
    s.items.forEach((q, i) => {
      const sh = nest.shapes[q.k], g = svg('g', { class: 'it' + (on.has(i) ? ' on' : '') + (q.fix ? ' fix' : '') + color(i), transform: place(q), tabindex: s.cut ? null : '0', role: s.cut ? null : 'button', 'aria-pressed': s.cut ? null : String(on.has(i)), 'aria-label': tr('pnest.piece.aria', { mark: markOf(sh), x: mm(q.x), y: mm(q.y), a: mm(q.a || 0) }), 'data-pn-item': i });
      g.append(svg('path', { 'fill-rule': 'evenodd', d: [sh.o, ...(sh.i || []), ...(sh.h || []).map(holeLoop)].map(pathOf).join('') }), svg('title', {}, markOf(sh) + (q.fix ? ' – ' + tr('pnest.fixed') : ''))); for (const l of bendLines(sh)) g.append(svg('path', { class: 'bend', d: 'M' + l.map((p) => p.map(r2).join(' ')).join('L') })); groups.push(g); flip.append(g); const l = label(q, i); if (l) { l.dataset.of = i; texts.append(l); }
      if (s.cut) return;
      g.addEventListener('pointerdown', (e) => {
        if (e.button) return; e.preventDefault(); g.focus?.({ preventScroll: true }); if (e.shiftKey || e.ctrlKey || e.metaKey) { if (on.has(i)) on.delete(i); else on.add(i); h.again(); return; } if (!on.has(i)) { on = new Set([i]); groups.forEach((x, k) => x.classList.toggle('on', k === i)); }
        const m = box.getScreenCTM(), f = 1 / (m?.a || 1), x0 = e.clientX, y0 = e.clientY; let dx = 0, dy = 0, wait = 0; try { g.setPointerCapture(e.pointerId); } catch { /* the pointer is gone already */ }
        const test = () => { wait = 0; const items = s.items.map((x, k) => ({ ...x, a: x.a || 0, x: x.x + (on.has(k) ? dx : 0), y: x.y + (on.has(k) ? dy : 0), shape: nest.shapes[x.k] })), now = checkSheet(s, items, { gap: gapOf(nest.set), edge: edgeOf(nest.set) }); groups.forEach((x, k) => { const l1 = now.filter((b) => b.i === k || b.j === k), hard = l1.some((b) => HARD.includes(b.k)); x.classList.toggle('bad', hard); x.classList.toggle('near', !hard && l1.length > 0); }); };
        const move = (ev) => { dx = Math.round((ev.clientX - x0) * f); dy = -Math.round((ev.clientY - y0) * f); for (const k of on) { groups[k].setAttribute('transform', place(s.items[k], dx, dy)); texts.querySelector(`[data-of="${k}"]`)?.setAttribute('visibility', 'hidden'); } wait ||= requestAnimationFrame(test); };
        const off = (ok) => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', no); if (wait) cancelAnimationFrame(wait); if (ok && (dx || dy)) edit('move', (tx) => moveItems(tx, nest.id, s.id, [...on], { dx, dy })); else h.again(); }, up = () => off(true), no = () => off(false);
        g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', no);
      });
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (on.has(i)) on.delete(i); else { if (!e.shiftKey) on.clear(); on.add(i); } h.again(); return; } const w = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!w && e.key !== 'r' && e.key !== 'R') return; if (e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); if (!on.has(i)) on = new Set([i]);
        const k = e.shiftKey ? 1 : step; if (w) edit('move', (tx) => moveItems(tx, nest.id, s.id, [...on], { dx: w[0] * k, dy: w[1] * k })); else edit('turn', (tx) => moveItems(tx, nest.id, s.id, [...on], { a: 90 }));
      });
    });
    box.append(texts); box.addEventListener('pointerdown', (e) => { if (e.target.closest('.it') || !on.size) return; on.clear(); h.again(); }); return box;
  }

  function tools(nest, s) {
    const list = [...on], one = list.length === 1 ? s.items[list[0]] : null, none = !list.length, act = (key, fn) => () => edit(key, fn), b = one && boxOf(nest.shapes[one.k], one.a || 0), others = nest.sheets.map((q, i) => ({ q, i })).filter(({ q }) => q !== s && !q.cut && q.t === s.t && q.mat === s.mat), allFix = list.length > 0 && list.every((i) => s.items[i].fix);
    const num = (v, set, o) => input(v, (raw) => { const n = Number(String(raw).replace(',', '.')); if (raw === '' || !Number.isFinite(n) || Math.abs(n) > 1e5) { print(tr('pnest.err.number')); h.again(); return; } set(n); }, { size: 7, off: !one, ...o });
    const turn = input('', (raw) => { const a = Number(String(raw).replace(',', '.')); if (!Number.isFinite(a) || !a) return; edit('turn', (tx) => moveItems(tx, nest.id, s.id, list, { a })); }, { size: 5, off: none, hint: '15', data: { pnTurn: '' } });
    return el('div', { className: 'dc-prod-form', role: 'group', 'aria-label': tr('pnest.tools') }, el('p', { className: 'dc-prod-facts' }, none ? tr('pnest.pick.none') : tr('pnest.pick', { n: list.length, list: [...new Set(list.map((i) => markOf(nest.shapes[s.items[i].k])))].slice(0, 4).join(', ') })),
      field(tr('pnest.f.x'), num(b ? mm(one.x + b.x0) : '', (v) => edit('move', (tx) => moveItems(tx, nest.id, s.id, list, { dx: v - one.x - b.x0 })), { data: { pnX: '' } })), field(tr('pnest.f.y'), num(b ? mm(one.y + b.y0) : '', (v) => edit('move', (tx) => moveItems(tx, nest.id, s.id, list, { dy: v - one.y - b.y0 })), { data: { pnY: '' } })),
      btn(tr('pnest.turn90'), act('turn', (tx) => moveItems(tx, nest.id, s.id, list, { a: 90 })), { off: none, data: { pnTurn90: '' } }), field(tr('pnest.f.turn'), turn), btn(tr(allFix ? 'pnest.unfix' : 'pnest.fix'), act(allFix ? 'unfix' : 'fix', (tx) => fixItems(tx, nest.id, s.id, list, !allFix)), { off: none, data: { pnFix: '' }, title: tr('pnest.fix.hint') }),
      ...(others.length ? [field(tr('pnest.f.to'), select([['', '–'], ...others.map(({ q, i }) => [q.id, sheetName(nest, i)])], '', (v) => { if (v && edit('to', (tx) => toSheet(tx, nest.id, s.id, list, v))) { on.clear(); h.open(v); } }, { off: none, data: { pnTo: '' } }))] : []),
      btn(tr('pnest.off'), () => { if (edit('off', (tx) => takeOff(tx, nest.id, s.id, list))) { on.clear(); h.again(); } }, { off: none, data: { pnOff: '' }, title: tr('pnest.off.hint') }), btn(tr('pnest.show'), () => h.find(list.map((i) => ({ id: s.items[i].id }))), { off: none, data: { pnShow: '' } }), field(tr('pnest.f.step'), select([[1, '1'], [5, '5'], [10, '10'], [50, '50']], step, (v) => { step = Number(v); }, { data: { pnStep: '' } })));
  }

  function panel(nest, s, no) {
    const key = nest.id + '/' + s.id; if (of !== key) { of = key; on = new Set(); all = false; } on = new Set([...on].filter((i) => i < s.items.length)); const bad = clashesOn(nest, s), stale = wrongIn({ state: ST.model.state, built: ST.built, marks: ST.marks }, nest).by.get(s.id) || [], old = new Map(stale.map((w) => [w.i, w]));
    if (plan?.of !== s || plan.set !== nest.set) plan = { of: s, set: nest.set, p: cutPlan(nest, s) }; const P = plan.p, T = h.dims(() => piecesTable(nest, s, P)), more = (P.pieces.length > FEW && !all) ? FEW : P.pieces.length;
    const list = (items, cls) => el('ul', { className: 'dc-msgs' }, ...items.slice(0, 12).map((x) => el('li', { className: cls }, x)), ...(items.length > 12 ? [el('li', {}, tr('prod.more', { n: items.length - 12 }))] : []));
    return [el('section', { className: 'dc-prod-one', dataset: { pnOne: s.id } }, el('h3', { className: 'dc-prod-h' }, sheetName(nest, no) + ' – ' + steelOf(s) + ' – ' + sizeOf(s)), el('p', { className: 'dc-note' }, [sourceOf(s), tr('pnest.fact.use', { p: pc(useOf(nest, s)) }), tr('pnest.fact.cut', { l: (P.length / 1000).toFixed(1) + ' m' }), s.cut && tr('pnest.cut.on', { d: s.cut.d || '' }) + (s.cut.by ? ' ' + s.cut.by : '')].filter(Boolean).join(' · ')),
      ...(bad.length ? [list(bad.map((f) => say(nest, f, s)), bad.some((f) => HARD.includes(f.k)) ? 'is-hard' : '')] : []), ...(stale.length ? [el('p', { className: 'is-hard', dataset: { pnStale: '' } }, tr('pnest.sheet.old')), list([...new Set(stale.map((w) => tr('pnest.old.' + w.k, { m: w.m, now: String(w.now) })))], 'is-hard')] : []),
      ...(P.noMark.length && nest.set.text ? [el('p', { className: 'dc-note' }, tr('pnest.nomark', { list: [...new Set(P.noMark.map((i) => markOf(nest.shapes[s.items[i].k])))].slice(0, 8).join(', ') }))] : []), ...(P.noLead ? [el('p', { className: 'dc-note' }, tr('pnest.nolead', { n: P.noLead }))] : []),
      s.cut ? el('p', { className: 'dc-note' }, tr('pnest.cut.locked')) : tools(nest, s), el('div', { className: 'dc-prod-form' }, field(tr('pnest.f.zoom'), select([[0.5, '50 %'], [1, '100 %'], [2, '200 %'], [4, '400 %']], zoom, (v) => { zoom = Number(v); h.again(); }, { data: { pnZoom: '' } })), el('p', { className: 'dc-note' }, tr('pnest.legend'))), el('div', { className: 'dc-prod-scroll' }, picture(nest, s, bad, old)),
      table(T.rows[0].map((q, k) => (T.numeric.includes(k) ? { n: q } : q)), P.pieces.slice(0, more).map((i, n) => el('tr', { className: on.has(i) ? 'is-on' : '' }, ...T.rows[n + 1].map((v, k) => (k === 1 ? el('td', {}, btn(v, () => { on = new Set([i]); h.again(); }, { link: true })) : el('td', { className: T.numeric.includes(k) ? 'n' : '' }, String(v)))))), { data: { pnPieces: '' } }), ...(more < P.pieces.length ? [btn(tr('prod.more.show', { n: P.pieces.length }), () => { all = true; h.again(); }, { link: true })] : []))];
  }
  return { panel, forget() { on.clear(); of = ''; plan = null; } };
}
