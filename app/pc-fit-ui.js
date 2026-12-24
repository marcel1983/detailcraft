/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-fit-ui.js — a place picked on a scan: a plane, an upright face or a round bar through its points, how well they lie on it, and what is made of it: a work plane, a grid line, a line of the scan to
 * snap to, the floor to level it by, the box to look only at it.
 *
 *   mountFit(K) → { panel(r) → node, at(r, p), forget() }        K: pc-ui.js
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { gather, fitPlane, fitCylinder } from './pc-fit.js';
import { limitOf } from './pc-geo.js';
import { makePlane, onPlane } from './work-plane.js';
import { MAX_LINES } from './pc-rec.js';
import { turnedOn } from './rmod-rec.js';

const R = [50, 100, 200, 300, 500, 1000, 2000, 5000], KINDS = ['level', 'upright', 'free', 'round'], f1 = (v) => (Math.round(v * 10) / 10 + 0).toFixed(1), f2 = (v) => (Math.round(v * 100) / 100 + 0).toFixed(2);
/** A plane through o, its first way level: to the right for who looks at its face. */
const planeOn = (o, n) => makePlane(o, Math.hypot(n[0], n[1]) < 1e-6 ? [1, 0, 0] : [-n[1], n[0], 0], n);
export function mountFit(K) {
  const { ST, btn, row, ctx } = K; let kind = 'upright', radius = 300, near = 10, found = null;
  const layer = () => K.layer, stale = () => found && JSON.stringify([found.r.k, found.r.p, found.r.q, found.r.up]) !== JSON.stringify([K.rec(found.r.id)?.k, K.rec(found.r.id)?.p, K.rec(found.r.id)?.q, K.rec(found.r.id)?.up]);
  function run(r, p) {
    const C = K.geoOf(r); if (!C) return; const g = gather(C, p, radius, limitOf(r, layer().where().P)), v = ST.view, eye = v.camera.position.toArray().map((x, i) => x * 1000 - p[i]), f = kind === 'round' ? fitCylinder(g.pts, { near }) : fitPlane(g.pts, { kind, near, eye }), w = (q) => q.map((x, i) => x + p[i]);
    found = { r, p, kind, radius, near, all: g.all, ...(f.why ? { why: f.why } : kind === 'round' ? { ...f, a: w(f.a), b: w(f.b) } : { ...f, c: w(f.c) }) };
    if (f.why) { layer().show(null); K.tell(tr('pc.fit.no.' + f.why, { r: radius })); return; } const used = []; for (let i = 0; i < f.off.length; i++) if (f.off[i] === f.off[i]) used.push(g.pts[3 * i], g.pts[3 * i + 1], g.pts[3 * i + 2]);
    if (kind === 'round') layer().show({ pts: used, at: p, line: [found.a, found.b] }); else { const P = planeOn(found.c, found.n); layer().show({ pts: used, at: p, plane: { o: onPlane(P, p), u: P.u, n: P.n, r: radius * 0.8 } }); } K.tell(words());
  }
  function words() { const f = found, how = tr('pc.fit.how', { rms: f1(f.rms), p95: f1(f.p95), used: f.used, all: f.all }); if (f.kind === 'round') { const L = Math.hypot(...f.b.map((v, i) => v - f.a[i])), s = Math.asin(Math.min(1, Math.abs(f.b[2] - f.a[2]) / (L || 1))) * 180 / Math.PI; return tr('pc.fit.round', { d: f1(f.d), l: f1(L), arc: Math.round(f.arc), slope: f2(s) }) + ' ' + how; } if (f.kind === 'level') return tr('pc.fit.level', { z: f1(f.c[2]) }) + ' ' + how; if (f.slope < 45) return tr('pc.fit.sloped', { slope: f2(f.slope), z: f1(f.p[2]) }) + ' ' + how; const a = (Math.atan2(f.n[1], f.n[0]) * 180 / Math.PI + 360) % 360; return tr(f.slope > 89.99 ? 'pc.fit.upright' : 'pc.fit.free', { slope: f2(f.slope), plumb: f2(90 - f.slope), turn: f2(a) }) + ' ' + how; }
  const plane = () => planeOn(onPlane({ o: found.c, n: found.n }, found.p), found.n);
  /** Along which first grid an upright plane runs, within half a degree: 'x' (it is at one x) or 'y', and where. */
  function gridOf() { const n = found.kind !== 'round' && found.n; if (!n || Math.abs(n[2]) > 0.02) return null; for (const [a, ax] of ['x', 'y'].entries()) if (Math.abs(n[a]) > Math.cos(0.5 * Math.PI / 180)) return { ax, at: Math.round((found.n[0] * found.c[0] + found.n[1] * found.c[1] - found.n[1 - a] * found.p[1 - a]) / n[a]) }; return null; }
  function acts(r) {
    const out = [], name = el('input', { type: 'text', className: 'dc-input', maxLength: 60, value: tr(found.kind === 'round' ? 'pc.fit.name.line' : 'pc.fit.name.plane', { name: K.name(r) }).slice(0, 60), 'aria-label': tr('pc.fit.name'), dataset: { pcFitName: '' } }), nm = () => name.value.trim() || K.name(r); out.push(name);
    if (found.kind !== 'round') {
      out.push(btn(tr('pc.fit.do.use'), () => ctx.planesUi.set({ P: plane(), name: nm() }), { data: { pcFitUse: '' } }), btn(tr('pc.fit.do.keep'), () => { const P = plane(), id = ctx.edit(tr('wp.undo.keep'), (tx) => tx.putPlane({ name: nm(), o: P.o, u: P.u, n: P.n })); if (id) { ctx.planesUi.set(id); K.print(tr('wp.kept', { name: nm() })); } }, { data: { pcFitKeep: '' } }));
      const g = gridOf(); if (g) out.push(btn(tr('pc.fit.do.grid', { at: g.at, ax: g.ax.toUpperCase() }), () => { const G = ST.model.state.grids, label = nm().slice(0, 8), next = { x: [...G.x], y: [...G.y] }; if ([...G.x, ...G.y].some((q) => q.label === label)) { K.print(tr('pc.fit.grid.twice', { label })); return; } next[g.ax] = [...next[g.ax], { label, at: g.at }].sort((a, b) => a.at - b.at); if (ctx.edit(tr('app.undo.grids'), (tx) => { tx.setGrids(next); return true; })) K.print(tr('pc.fit.grid.done', { label, at: g.at })); }, { data: { pcFitGrid: '' } }));
      if (found.kind === 'level' || (found.kind === 'free' && found.slope < 20)) out.push(btn(tr('pc.fit.do.level'), () => level(r), { off: !!r.locked, title: tr('pc.fit.do.level.title'), data: { pcFitLevel: '' } }));
    } else out.push(btn(tr('pc.fit.do.line'), () => { if ((r.lines || []).length >= MAX_LINES) { K.print(tr('pc.line.max', { max: MAX_LINES })); return; } if (K.change('pc.undo.line', r, { lines: [...(r.lines || []), { name: nm(), a: found.a, b: found.b, d: found.d }] })) K.print(tr('pc.line.done', { name: nm() })); }, { data: { pcFitLine: '' } }));
    out.push(btn(tr('pc.fit.do.box'), () => { const e = found.kind === 'round' ? [found.a, found.b] : [found.p], m = found.kind === 'round' ? found.d : found.radius, lo = [0, 1, 2].map((a) => Math.min(...e.map((p) => p[a])) - m), hi = [0, 1, 2].map((a) => Math.max(...e.map((p) => p[a])) + m); K.change('pc.undo.limit', r, { box: [...lo, ...hi].map(Math.round), boxOff: undefined }); }, { data: { pcFitBox: '' } })); return out;
  }
  /** Turns the whole scan so that the floor is level, and leaves the picked point where it is, or at the height typed. */
  function level(r) { const f = found; const n = f.kind === 'level' || f.slope < 1e-4 ? null : f.n; if (!n) { K.print(tr('pc.level.is')); return; } const t = turnedOn(r, f.p, [n[1] / Math.hypot(n[0], n[1]), -n[0] / Math.hypot(n[0], n[1]), 0], f.slope); if (K.change('pc.undo.level', r, t)) { found = null; layer().show(null); K.tell(tr('pc.level.done', { slope: f2(f.slope) })); } }
  function panel(r) {
    if (found && (found.r.id !== r.id || stale())) { if (found.r.id === r.id) { found = null; layer()?.show(null); } } const mine = found?.r.id === r.id && !found.why;
    return el('details', { className: 'dc-bg-more', open: (ST.pcOpen ||= {}).fit !== false, ontoggle: (e) => { ST.pcOpen.fit = e.target.open; }, dataset: { pcFold: 'fit' } }, el('summary', {}, tr('pc.fit')), el('div', { className: 'dc-bg-grid' }, el('div', {}, row(tr('pc.fit.kind'), K.sel(KINDS.map((k) => [k, tr('pc.fit.kind.' + k)]), kind, (v) => { kind = v; K.again(); }, { pcFitKind: '' })), row(tr('pc.fit.radius'), K.sel(R.map((v) => [v, tr('bg.size.mm', { n: v })]), radius, (v) => { radius = Number(v); if (found?.r.id === r.id) run(r, found.p); }, { pcFitRadius: '' })), row(tr('pc.fit.near'), K.sel([2, 5, 10, 20, 50].map((v) => [v, tr('bg.size.mm', { n: v })]), near, (v) => { near = Number(v); if (found?.r.id === r.id) run(r, found.p); }, { pcFitNear: '' })), btn(tr('pc.fit.pick'), () => K.begin('fit', r.id), { main: true, off: !layer(), data: { pcFit: '' } })),
      el('div', {}, el('p', { className: 'dc-note' }, tr('pc.fit.note')), ...(mine ? [el('p', { className: 'dc-bg-size', dataset: { pcFitTold: '' } }, words()), ...(found.kind === 'round' && found.arc < 90 ? [el('p', { className: 'dc-bg-warn' }, tr('pc.fit.arc'))] : []), el('div', { className: 'dc-bg-acts' }, ...acts(r))] : []))), ...lines(r));
  }
  function lines(r) { const L = r.lines || []; if (!L.length) return []; return [el('p', { className: 'dc-sub' }, tr('pc.lines', { n: L.length })), el('ul', { className: 'dc-bg-notes' }, ...L.map((l) => el('li', { dataset: { pcLine: l.id } }, `${l.name || l.id} \u00b7 ` + tr('pc.line.is', { l: f1(Math.hypot(...l.b.map((v, i) => v - l.a[i]))) }) + (l.d ? ' \u00b7 \u2300 ' + f1(l.d) : '') + ' ', btn(tr('bg.delete'), () => K.change('pc.undo.line-off', r, { lines: L.filter((x) => x.id !== l.id) }), { link: true })))), el('p', { className: 'dc-note' }, tr('pc.lines.note'))]; }
  return { panel, at: run, forget: () => { found = null; } };
}
