/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-open-ui.js — the window that says what is in a 3D model before it is shown beside the steel: its pieces by type, its size, its unit, which way is up, where it goes, whether the file is
 * kept in the model, and what will not be shown. A file that does not say its unit waits until it is chosen.
 *
 *   openModelDialog(ctx, bytes, name, { was }) → Promise<{ rec, after, flat } | null>     rec: for rmod-state.js without its id; after: 'one' | 'two' | 'three' | '': the points to click next
 *     ctx: { ST, root, restoreFocus, load(bytes) → flat, words(e) }      was: the record of the model this is a newer revision of
 *   noteText(n) → the sentence of a note       sizeOf(flat, k, up) → its size in words       kindText(flat)
 */
import { el } from './ui-util.js';
import { t as tr, has } from './i18n.js';
import { refMark, packFile, MAX_KEPT, MAX_KEPT_ALL, FAR } from './ref-rec.js';
import { UNITS, sameBase, place3, turnedZ } from './rmod-rec.js';
import { keptSize } from './ref-state.js';

let serial = 0;
export const noteText = (n) => { const k = 'rm.note.' + n.key; return tr(has(k) ? k : 'rm.note.other', { n: n.n, what: n.name || '?' }); };
const m = (v) => (Math.abs(v) >= 1000 ? tr('bg.size.m', { n: (v / 1000).toFixed(Math.abs(v) >= 1e5 ? 0 : 2) }) : tr('bg.size.mm', { n: v.toFixed(1) }));
export function sizeOf(f, k, up) { const d = [0, 1, 2].map((a) => (f.main[a + 3] - f.main[a]) * k), [x, y, z] = up === 'y' ? [d[0], d[2], d[1]] : d; return tr('rm.size', { x: m(x), y: m(y), z: m(z) }); }
export const kindText = (f) => (f.kind === 'ifc' ? f.version : f.kind === 'step' ? 'STEP ' + f.version : f.kind.toUpperCase()).trim();
/** The ends of the file in mm with z up: [x0, y0, z0, x1, y1, z1]. */
const ends = (f, k, up) => { const a = f.main.map((v) => v * k); return up === 'y' ? [a[0], -a[5], a[1], a[3], -a[2], a[4]] : a; };
const crossing = (p, q) => { const k = p.d[0] * q.d[1] - p.d[1] * q.d[0]; if (Math.abs(k) < 0.01) return null; const s = ((q.p[0] - p.p[0]) * q.d[1] - (q.p[1] - p.p[1]) * q.d[0]) / k; return [p.p[0] + p.d[0] * s, p.p[1] + p.d[1] * s]; };

export function openModelDialog(ctx, bytes, name, { was = null } = {}) {
  return new Promise((done) => {
    const { ST, root } = ctx, st = ST.model.state, mark = refMark(bytes); let flat = null, over = false, result = null, k = 0, up = was?.up || 'z', where = 'own', keep = was ? (was.hash ? 'in' : 'link') : 'in', gx = st.grids.x[0]?.label || '', gy = st.grids.y[0]?.label || '', lev = st.levels[0]?.name || '', ax = -1, ay = -1;
    const form = el('div', { className: 'dc-bg-form' }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { rmMsg: '' } }), go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', disabled: true, dataset: { rmPlace: '' } }, tr(was ? 'rm.open.replace' : 'rm.open.place'));
    const dlg = el('dialog', { className: 'dc-dialog dc-rm-dlg', 'aria-labelledby': 'dc-rm-h', dataset: { rmDialog: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-rm-h' }, tr(was ? 'rm.open.title.newer' : 'rm.open.title', { name })), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('app.ask.cancel'), onclick: () => dlg.close() }, '\u00d7')),
      el('div', { className: 'dc-rm-body dlg-body-cc' }, form), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => dlg.close() }, tr('app.ask.cancel')), go)));
    const say = (s, bad = false) => { msg.textContent = s; msg.classList.toggle('is-bad', bad); };
    const row = (label, n) => { n.id ||= 'dc-rm-o' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n.id }, label), el('div', {}, n)); };
    const pick = (opts, v, f, data) => { const s = el('select', { className: 'dc-select', dataset: data }, ...opts.map(([a, b]) => el('option', { value: String(a) }, b))); s.value = String(v); s.addEventListener('change', () => { f(s.value); draw(); }); return s; };
    function draw() {
      const f = flat, out = []; if (!f) return; const n = new Uint32Array(f.groups.type.length); for (const i of f.of.type) n[i]++;
      out.push(el('p', { className: 'dc-note', dataset: { rmWhat: '' } }, tr('rm.what', { kind: kindText(f), n: f.n, t: f.tris })));
      const types = f.groups.type.map((w, i) => [w || tr('rm.nothing'), n[i]]).sort((a, b) => b[1] - a[1]); if (types.length > 1 || f.groups.type[0]) out.push(el('p', { className: 'dc-note', dataset: { rmTypes: '' } }, types.slice(0, 12).map(([w, c]) => w + ' ' + c).join(' · ') + (types.length > 12 ? ' …' : '')));
      if (f.unitMm) out.push(row(tr('rm.open.unit.said', { u: f.unitName ? tr('bg.unit.' + f.unitName) : '?' }), pick(UNITS_OF(f), k, (v) => { k = Number(v); }, { rmUnit: '' }))); else out.push(row(tr('rm.open.unit'), pick([...(k ? [] : [[0, tr('bg.unit.choose')]]), ...UNITS.map(([u, v]) => [v, tr('bg.unit.' + u)])], k, (v) => { k = Number(v); }, { rmUnit: '' })));
      out.push(row(tr('rm.open.up'), pick([['z', tr('rm.up.z')], ['y', tr('rm.up.y')]], up, (v) => { up = v; }, { rmUp: '' })));
      out.push(el('p', { className: 'dc-bg-size', dataset: { rmSize: '' } }, k ? sizeOf(f, k, up) : tr('rm.open.size.none')));
      if (was) out.push(el('p', { className: 'dc-note' }, tr('rm.open.same')));
      else {
        out.push(row(tr('rm.open.where'), pick([['own', tr('rm.at.own')], ['zero', tr('rm.at.zero')], ['middle', tr('rm.at.middle')], ...(f.axes.length > 1 ? [['axes', tr('rm.at.axes')]] : []), ['one', tr('rm.at.one')], ['two', tr('rm.at.two')], ['three', tr('rm.at.three')]], where, (v) => { where = v; }, { rmWhere: '' })));
        const ours = (g, v, f, key) => row(tr(key), pick(st.grids[g].map((q) => [q.label, q.label]), v, f, { ['rmG' + g]: '' })), gridX = (key) => ours('x', gx, (v) => { gx = v; }, key), gridY = (key) => ours('y', gy, (v) => { gy = v; }, key);
        if (where === 'axes') { if (ax < 0) { ax = 0; ay = Math.max(0, f.axes.findIndex((a) => crossing(f.axes[0], a))); } const L = f.axes.map((a, i) => [i, a.name + (a.grid ? ' (' + a.grid + ')' : '')]); out.push(row(tr('rm.open.ax'), pick(L, ax, (v) => { ax = Number(v); }, { rmAx: '' })), gridX('rm.open.gx.on'), row(tr('rm.open.ay'), pick(L, ay, (v) => { ay = Number(v); }, { rmAy: '' })), gridY('rm.open.gy.on')); }
        if (where === 'zero' || where === 'middle') out.push(gridX('rm.open.gx'), gridY('rm.open.gy'), row(tr(where === 'middle' ? 'rm.open.level.low' : 'rm.open.level'), pick(st.levels.map((l) => [l.name, l.name]), lev, (v) => { lev = v; }, { rmLevel: '' })));
        if (['one', 'two', 'three'].includes(where)) out.push(el('p', { className: 'dc-note' }, tr('rm.open.points')));
        const e = k && ends(f, k, up); if (e && where === 'own' && Math.max(...e.map(Math.abs)) > 5e5) out.push(el('p', { className: 'dc-bg-warn', dataset: { rmFar: '' } }, tr('rm.open.far', { d: m(Math.max(...[0, 1, 2].map((a) => Math.min(Math.abs(e[a]), Math.abs(e[a + 3]))))) })));
      }
      out.push(row(tr('bg.open.keep'), pick([['in', tr('bg.keep.in')], ['link', tr('bg.keep.link')]], keep, (v) => { keep = v; }, { rmKeep: '' })), el('p', { className: 'dc-note' }, tr(keep === 'in' ? 'bg.keep.in.note' : 'bg.keep.link.note', { mb: Math.max(0.1, bytes.length / 1e6).toFixed(1) })));
      const open = f.closed.reduce((a, v) => a + (v ? 0 : 1), 0), notes = [...f.notes.map(noteText), ...(open ? [tr('rm.note.open', { n: open })] : [])];
      if (notes.length) out.push(el('p', { className: 'dc-sub' }, tr('rm.open.notes')), el('ul', { className: 'dc-bg-notes', dataset: { rmNotes: '' } }, ...notes.slice(0, 15).map((x) => el('li', {}, x)), ...(notes.length > 15 ? [el('li', {}, '…')] : [])));
      const act = document.activeElement?.dataset, had = act && Object.keys(act).find((q) => q.startsWith('rm')); form.replaceChildren(...out); if (had) form.querySelector(`[data-${had.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}]`)?.focus();
      go.disabled = !(k > 0);
    }
    const UNITS_OF = (f) => { const own = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 }[f.unitName] || 1; return UNITS.map(([u, v]) => [v / own, tr('bg.unit.' + u) + (v === own ? ' ' + tr('rm.as-said') : '')]); };
    function spot() {
      const f = flat, b = f.main.slice(0, 3).map((v, i) => (v + f.main[i + 3]) / 2), base = { b, up, k, q: [0, 0, 0, 1], p: [0, 0, 0] }, own = place3({ ...base, b: [0, 0, 0] }).at(b), X = st.grids.x.find((g) => g.label === gx)?.at || 0, Y = st.grids.y.find((g) => g.label === gy)?.at || 0, Z = st.levels.find((l) => l.name === lev)?.z || 0;
      if (where === 'zero') return { ...base, p: [own[0] + X, own[1] + Y, own[2] + Z] }; if (where === 'middle') { const e = ends(f, k, up); return { ...base, p: [X, Y, Z + (e[5] - e[2]) / 2] }; }
      if (where === 'axes') { const A = f.axes[ax], B = f.axes[ay], c = crossing(A, B); if (!c) { say(tr('rm.err.axes'), true); return null; } let a = Math.atan2(A.d[1], A.d[0]) * 180 / Math.PI - 90; a = ((a + 90) % 180 + 180) % 180 - 90; const at = [c[0] * k, c[1] * k, 0], r = turnedZ({ ...base, p: own }, at, -a); return { ...base, ...r, p: [r.p[0] + X - at[0], r.p[1] + Y - at[1], r.p[2]] }; }   // its line A along our numbered line
      if (['one', 'two', 'three'].includes(where)) { const e = ends(f, k, up), far = Math.max(0, ...st.grids.x.map((g) => g.at), ...ctx.ST.built.parts.flatMap((p) => [p.start, p.end].filter(Boolean).map((q) => q[0]))); return { ...base, p: [far + 2500 + (e[3] - e[0]) / 2, Y, Z + (e[5] - e[2]) / 2] }; }   // beside the steel first: inside it, its points could not be clicked
      return { ...base, p: own };
    }
    go.addEventListener('click', async () => {
      const f = flat; if (!f || !(k > 0)) return; go.disabled = true; let at = null;
      if (!was) { at = spot(); if (!at) { go.disabled = false; return; } if (Math.max(...at.p.map(Math.abs)) > 0.9 * FAR) { say(tr('rm.err.far'), true); go.disabled = false; return; } }
      let hash = ''; if (keep === 'in') { say(tr('rm.packing')); const packed = await packFile(bytes), M = ST.model; say(''); if (packed.length > MAX_KEPT || keptSize(M) + packed.length > MAX_KEPT_ALL) { say(tr('rm.err.keep', { mb: Math.round((packed.length > MAX_KEPT ? MAX_KEPT : MAX_KEPT_ALL) * 0.75 / 1e6) }), true); go.disabled = false; return; } if (over) return; hash = M.refFiles.put(packed); }
      const base = { name, kind: f.kind, mark, hash, k, up };
      if (was) { const { id, ...r } = was; result = { rec: { ...r, ...base, b: sameBase(was, { k, up }), was: { name: was.name, mark: was.mark, hash: was.hash, k: was.k, up: was.up } }, after: '', flat: f }; } else result = { rec: { ...base, ...at, opacity: 1 }, after: ['one', 'two', 'three'].includes(where) ? where : '', flat: f };
      dlg.close();
    });
    dlg.addEventListener('close', () => { over = true; dlg.remove(); ctx.restoreFocus(); done(result); });
    ST.lastFocus = document.activeElement; root.append(dlg); dlg.showModal(); say(tr('rm.reading'));
    ctx.load(bytes).then((f) => { if (over) return; flat = f; k = was && !f.unitMm ? was.k : f.unitMm ? (was && was.kind === f.kind ? was.k : 1) : 0; if (f.kind === 'obj' && !was) up = 'y'; const e = ends(f, k || 1, up); if (!was && f.unitMm && Math.max(...e.map(Math.abs)) > 5e6) where = 'middle'; say(''); draw(); }, (e) => { if (!over) say(ctx.words(e), true); });
  });
}
