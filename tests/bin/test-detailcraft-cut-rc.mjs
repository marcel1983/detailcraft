#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cut-rc.mjs — Cut takes concrete away too (clipboard-ui.js cutSelection, clipboard.js): after it everything that the copy holds is gone in one undo step, and pasted in place the model has the same
 * content again, record by record: concrete with its openings, sloped tops, corbels, dapped ends and the bars on it, loose bars, bars read from a file, generic walls, phases, named groups. What the copy
 * could not hold stays; what is refused takes nothing. Back in its own model a piece is the same piece: its id, its place in the lists, and what it was tied to. Invented examples only.
 *   node bin/test-detailcraft-cut-rc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 900), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
globalThis.document ||= { addEventListener() {} };
const box = new Map(); globalThis.localStorage = { getItem: (k) => (box.has(k) ? box.get(k) : null), setItem: (k, v) => { box.set(k, String(v)); }, removeItem: (k) => { box.delete(k); } };
const Md = await load('model.js'), Cl = await load('clipboard.js'), Gr = await load('groups.js'), Rd = await load('rc-detail.js'), Lv = await load('live.js'), Rs = await load('reserve.js'), Rt = await load('central-rights.js'), { mountClipboard } = await load('clipboard-ui.js'), { CORBEL_DEFAULTS } = await load('corbel.js'), Da = await load('dapped.js'), DAP = Da.cleanDapped(Da.dappedDefaults('si'));

const copy = (x) => JSON.parse(JSON.stringify(x)), BAR = (o) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, ...o });
/** One of everything a copy can hold, with what goes with it. */
function site() {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }), id = {};
  m.change('made', (tx) => {
    id.a = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); id.s = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] });
    id.f = tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); id.j = tx.addConnection({ type: 'baseplate', column: id.a, extra: { footing: id.f } }); id.e = tx.addConnection({ type: 'endplate', beam: id.s, end: 'start', column: id.a });
    id.b = tx.addRc({ kind: 'beam', name: 'V-1', a: [12000, 0, 3000], b: [18000, 0, 3000], w: 300, h: 600, phase: 2 }); id.c = tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 5000, z0: 0, z1: 3000, w: 500, d: 400 });
    id.w = tx.addRc({ kind: 'wall', name: 'M-1', a: [0, 9000], b: [6000, 9000], z0: 0, tops: [2600, 3400], open: [{ at: 800, sill: 900, w: 1000, h: 1000 }], phase: 3 });
    id.l = tx.addRc({ kind: 'slab', name: 'L-1', x: 12000, y: 12000, z: 3000, outline: [[-3000, -3000], [3000, -3000], [3000, 0], [0, 0], [0, 3000], [-3000, 3000]], open: [{ x: -1500, y: 1500, w: 600, h: 500 }] });
    tx.s.dappedEnds = [{ ...DAP, id: 'de1', name: 'D1' }, { ...DAP, id: 'de2', name: 'On no beam' }]; tx.placeDetail('dap', 'de1', { el: id.b, end: 'end' });
    tx.s.corbels = [{ ...CORBEL_DEFAULTS, id: 'cb1', name: 'K1' }, { ...CORBEL_DEFAULTS, id: 'cb2', name: 'On no column' }]; tx.placeDetail('corbel', 'cb1', { el: id.c, face: 1, z: 2400 });
    id.h = tx.addPlaced(BAR({ frame: { o: [12500, 0, 3000], x: [1, 0, 0], y: [0, 1, 0] }, host: id.b, phase: 2 }));
    id.g = tx.addPlaced(BAR({ frame: { o: [500, 9000, 500], x: [1, 0, 0], y: [0, 0, 1] }, host: id.w, set: { path: [[500, 9000, 500], [500, 9000, 2000]], rule: { kind: 'max', s: 200 }, startOff: 0, endOff: 0, side: 1 } }));
    id.k = tx.addPlaced(BAR({ frame: { o: [20000, 0, 0], x: [0, 0, 1], y: [0, 1, 0] }, phase: 4 }));
    [id.x, id.y] = tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[12000, 0, 3000], [14000, 0, 3000]], host: { guid: 'g', cls: 'IfcBeam', name: 'V-1' } }, { bar: '#5', db: 15.875, rc: 60, mark: 'P2', pts: [[0, 0, 0], [2000, 0, 0], [2000, 500, 0]], phase: 2 }]);
    id.v = tx.addGeneric({ type: 'masonry', name: 'Old', a: [0, 15000], b: [6000, 15000], z0: 0, z1: 3000, t: 200, open: [{ kind: 'door', at: 2000, sill: 0, w: 900, h: 2100 }], phase: 2 });
    id.p = tx.addPicture({ name: 'p', hash: m.pictureSrcs.put('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), px: [1, 1], mmPerPx: 1, x: 0, y: 0, z: 0, opacity: 1 });
  });
  return { m, id };
}
const KIND = { a: 'member', s: 'member', f: 'footing', j: 'conn', e: 'conn', b: 'rc', c: 'rc', w: 'rc', l: 'rc', h: 'rchand', g: 'rchand', k: 'rchand', x: 'rcbar', y: 'rcbar', v: 'gwall', p: 'picture' }, refs = (id, keys) => [...keys].map((k) => ({ kind: KIND[k], id: id[k] }));
const ALL = 'asfjebcwlhgkxyv';
/** The page round the clipboard: what detailcraft.js gives it, with the same words for a refusal. */
function page(m) {
  const P = { said: [], sel: [], model: m, settings: { conns: true, offset: [6000, 0, 0] }, clip: null, clipRaw: null, tool: 'select' };
  const there = (r) => (r.kind === 'conn' ? m.connection(r.id) : r.kind === 'picture' ? m.picture(r.id) : Gr.kindsOf(m.state).get(r.id) === r.kind);
  const ctx = { ui: {}, mm: String, print: (s) => P.said.push(s), renderBar() {}, setTool() {}, selected: () => P.sel, setSelection: (r) => { P.sel = r.filter(there); }, edit(l, f) { try { return m.change(l, f) ?? true; } catch (e) { P.said.push(e.message); return null; } },
    deleteRefs(list, label, whole) { const r = ctx.edit(label, (tx) => Cl.removeRefs(tx, list, whole)); ctx.setSelection([]); return r; },
    get model() { return P.model; }, get settings() { return P.settings; }, get tool() { return P.tool; }, get clip() { return P.clip; }, set clip(v) { P.clip = v; }, get clipRaw() { return P.clipRaw; }, set clipRaw(v) { P.clipRaw = v; } };
  return Object.assign(P, mountClipboard(ctx), { ctx, cut: (l) => { P.sel = l; P.cutSelection(); return P.said.at(-1); }, back: () => { P.startPaste(true); return P.said.at(-1); }, at: (d) => { P.pasteClipAt(P.currentClip(true), d, 'offset', { x: d[0], y: d[1], z: d[2] }); return P.said.at(-1); } });
}
/** The content of a model without its ids: every record as text, with the content of its host instead of the host's id, and the groups by what is in them. */
function content(s) {
  const text = new Map(), sorted = (o) => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o), out = {};
  const put = (k, list, more = (x) => x) => { out[k] = (list || []).map((x) => { const { id, ...rest } = x, w = JSON.stringify(sorted(more(rest))); text.set(id, k + w); return w; }).sort(); }, on = (h) => (typeof h === 'string' ? text.get(h) || 'gone' : h?.el ? { ...h, el: text.get(h.el) || 'gone' } : h);
  put('members', s.members); put('footings', s.footings); put('stairs', s.stairs); put('rc', s.rc?.elements); const by = (x) => ({ ...x, ...(x.host ? { host: on(x.host) } : {}) });
  put('hand', s.rc?.placed, by); put('loose', s.rc?.loose); put('dapped', s.dappedEnds, by); put('corbels', s.corbels, by); put('generic', s.genericWalls); put('pictures', s.pictures);
  put('connections', s.connections, (c) => JSON.parse(JSON.stringify(c), (k, v) => (typeof v === 'string' && text.has(v) ? text.get(v) : v)));
  out.groups = (s.groups || []).map((g) => g.name + ': ' + g.of.map(({ p }) => text.get(p) || 'gone').sort().join()).sort(); out.settings = s.rc?.settings; out.phases = [...(s.phases || [])];
  return out;
}
/** All of the model but the counter of the ids, whatever the order of the fields. */
const whole = (s) => { const { seq, ...o } = copy(s); return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); };
const same = (m, was, why) => { const now = content(m.state); for (const k of Object.keys(was)) eq(now[k], was[k], why + ': ' + k); };
const n = (s) => [s.members.length, s.connections.length, s.footings.length, s.rc?.elements.length || 0, s.rc?.placed?.length || 0, s.rc?.loose.length || 0, s.genericWalls?.length || 0, s.dappedEnds?.length || 0, s.corbels?.length || 0];

await part('everything', () => {
  const { m, id } = site(), P = page(m), was = content(m.state), bars = JSON.stringify(Rd.rcBuild(m.state).items.map((i) => i.res.groups.map((g) => [g.role, g.bar, g.count, g.length]))), raw = JSON.stringify(m.state), k = m.undoStack.length;
  const line = P.cut(refs(id, ALL + 'p')); eq(m.undoStack.length, k + 1, 'one undo step'); eq(m.undoStack.at(-1).label, t('app.undo.cut'), 'called Cut');
  eq(n(m.state), [0, 0, 0, 0, 0, 0, 0, 1, 1], 'all of it is gone; the calculations on no beam and no column stay'); eq([m.state.dappedEnds[0].name, m.state.corbels[0].name], ['On no beam', 'On no column'], 'and are those');
  eq(P.sel, refs(id, 'p'), 'the picture stays, selected'); ok(line.endsWith(t('app.cut.stayed', { n: 1 })), 'and is told', line); for (const w of [t('app.count.rc', { n: 4 }), t('app.count.hand', { n: 3 }), t('app.count.rcbars', { n: 2 }), t('app.count.gwall', { n: 1 })]) ok(line.includes(w), 'the line says ' + w, line);
  const said = P.back(); same(m, was, 'pasted in place'); eq(whole(m.state), whole(JSON.parse(raw)), 'to the last id, in the same order'); ok(!said.includes(t('app.paste.over', { n: 1 })), 'it stands on nothing', said); eq(JSON.stringify(Rd.rcBuild(m.state).items.map((i) => i.res.groups.map((g) => [g.role, g.bar, g.count, g.length]))), bars, 'with the same bars');
  const f = new Md.Model(); eq(f.load(m.toJSON()).warnings, [], 'and the file opens without a word'); m.undo(); m.undo(); eq(JSON.stringify(m.state), raw, 'two undos: as it was'); m.redo(); eq(n(m.state)[3], 0, 'and Redo cuts again');
});

await part('each kind alone', () => {
  for (const keys of ['b', 'c', 'w', 'l', 'h', 'g', 'k', 'x', 'y', 'v', 'f', 'as', 'asf', 'bcwl', 'hx', 'wv']) {
    const { m, id } = site(), P = page(m), was = content(m.state), all = whole(m.state), n0 = n(m.state), line = P.cut(refs(id, keys)); eq(P.sel, [], keys + ': nothing stays selected');
    for (const r of refs(id, keys)) ok(!Gr.kindsOf(m.state).has(r.id), keys + ': gone'); ok(!(m.state.rc?.placed || []).some((b) => b.host && !m.state.rc.elements.some((e) => e.id === b.host)), keys + ': no bar is left without its element'); ok(line.startsWith(t('app.cut.done', { what: '' }).split('.')[0].trim()), keys + ': told', line);
    if (keys === 'f') { ok(line.includes(t('app.cut.plates', { n: 1 })), 'a footing cut from under a base plate is told', line); }
    if (keys === 'x') eq(n0[5] - n(m.state)[5], 1, 'one bar of a file, not the other');
    P.back(); same(m, was, keys + ' pasted in place'); if (keys !== 'as') eq(whole(m.state), all, keys + ': the same pieces, in the same order');
  }
});

await part('bars that go with their element', () => {
  const { m, id } = site(), P = page(m), line = P.cut(refs(id, 'b')); ok(!m.state.rc.placed.some((b) => b.id === id.h), 'the bar on the beam goes with it, though not selected'); ok(line.includes(t('app.count.hand', { n: 1 })), 'and is counted', line);
  ok(m.state.rc.loose.some((b) => b.id === id.x), 'the bar that a file named for it stays'); ok(line.includes(t('xf.note.loose-left', { n: 1, name: 'V-1' })), 'and is told', line);
  P.at([0, 40000, 500]); const e = m.state.rc.elements.find((x) => x.id === id.b), h = m.state.rc.placed.find((x) => x.id === id.h), d = m.state.dappedEnds.find((x) => x.host); eq([e.a[1], h.host === e.id, h.frame.o, d.host.el === e.id, e.phase, h.phase], [40000, true, [12500, 40000, 3500], true, 2, 2], 'pasted elsewhere: the bar and the dapped end are on it there');
});

await part('a bar without its element', () => {
  const { m, id } = site(), P = page(m); P.cut(refs(id, 'h')); P.at([0, 3000, 0]); eq(m.state.rc.placed.find((b) => b.id === id.h).host, undefined, 'pasted elsewhere it is on no element'); P.back(); eq(m.state.rc.placed.at(-1).host, undefined, 'and one more in place is a copy');
  m.undo(); m.undo(); P.back(); eq(m.state.rc.placed.find((b) => b.id === id.h).host, id.b, 'back in place it is on its element'); m.undo(); m.undo(); P.back(); eq(m.state.rc.placed.at(-1).host, undefined, 'with the cut undone it is a copy beside its original');
  const o = site(), Q = page(o.m); P.cut(refs(id, 'h')); Q.back(); eq(o.m.state.rc.placed.at(-1).host, undefined, 'and in another model it is on none, though an element there has the same number');
});

await part('bars read from a file', () => {
  const { m, id } = site(), P = page(m); P.cut(refs(id, 'xy')); const f = page(new Md.Model({ ...Md.emptyState('Other'), uid: 'fedcba9876543210' })); f.back(); eq(f.model.state.rc.loose[0].host?.name, 'V-1', 'cut here and pasted in another window it still says its element');
  P.at([0, 100, 0]); eq(m.state.rc.loose[0].host, { guid: 'g', cls: 'IfcBeam', name: 'V-1' }, 'moved by cut and paste too'); P.at([0, 200, 0]); eq(m.state.rc.loose.at(-2).host, undefined, 'the next one is a copy, and a copy is not that bar');
});

await part('groups', () => {
  const { m, id } = site(), P = page(m); m.change('g', (tx) => Gr.createGroup(tx, refs(id, 'asfbhwgxvk'), 'Frame')); m.change('g', (tx) => Gr.createGroup(tx, refs(id, 'clyx'), 'Rest')); m.change('g', (tx) => Gr.addToGroup(tx, m.state.groups[0].id, refs(id, 'x')));
  const was = content(m.state); P.cut(refs(id, 'asfbwxvk')); eq(m.state.groups.map((g) => g.name), ['Rest'], 'cut whole, the group is gone'); P.back(); same(m, was, 'pasted in place, with its name'); P.at([0, 50000, 0]); eq(m.state.groups.map((g) => g.name).sort(), ['Frame', 'Frame 2', 'Rest'], 'the second one has a new name');
  m.undo(); m.undo(); m.undo(); P.cut(refs(id, 'cl')); const rest = m.state.groups.find((g) => g.name === 'Rest'); eq(rest.of, [{ p: id.y }], 'cut in part: what stays is still the group, as after Delete'); P.back(); eq(m.state.groups.map((g) => [g.name, g.of.length]).sort(), [['Frame', 10], ['Rest', 1]], 'and what comes back is in none, as a copy of a part');
});

await part('the settings of the bars', () => {
  const { m, id } = site(), P = page(m), other = m.state.rc.settings.fy === 420 ? 500 : 420; m.state = { ...copy(m.state), rc: { ...copy(m.state.rc), settings: { ...copy(m.state.rc.settings), fy: other } } }; ok(!m.state.rc.touched, 'a file that says them itself');
  const was = content(m.state); P.cut(refs(id, ALL)); eq(m.state.rc?.settings.fy, other, 'they stay with the project when the last concrete is cut'); P.back(); same(m, was, 'so the bars are the same');
});

await part('what the copy could not hold stays', () => {
  const { m, id } = site(), P = page(m); m.state = (() => { const s = copy(m.state); s.rc.elements[2].w = 'x'; s.rc.elements[2].t = -5; s.rc.loose[1].db = 500; return s; })();
  const line = P.cut(refs(id, 'bcwyk')); eq(m.state.rc.elements.map((e) => e.id), [id.w, id.l], 'the wall that the copy lost is still there'); ok(m.state.rc.placed.some((b) => b.id === id.g), 'with the bars on it'); ok(m.state.rc.loose.some((b) => b.id === id.y), 'and the bar that is no bar'); ok(!m.state.rc.placed.some((b) => b.id === id.k), 'the rest is cut');
  eq(P.sel, refs(id, 'wy'), 'both stay selected'); ok(line.includes(t('app.cut.unheld', { n: 2 })) && !line.includes(t('app.cut.stayed', { n: 2 })), 'and it says so', line); P.back(); eq(n(m.state)[3], 4, 'the others come back once');
  const k = m.undoStack.length; eq(P.cut(refs(id, 'w')), t('app.cut.unheld', { n: 1 }), 'that one alone: nothing is cut'); eq(m.undoStack.length, k, 'and there is no step');
  const { m: q, id: i } = site(), R = page(q); q.state = (() => { const s = copy(q.state); s.corbels[0].host.face = 9; return s; })(); R.cut(refs(i, 'c')); ok(q.state.rc.elements.some((e) => e.id === i.c), 'a column stays with a corbel that the copy could not hold');
  const { m: z, id: j } = site(), S = page(z); z.state = (() => { const s = copy(z.state); s.corbels = Array.from({ length: 51 }, (_, g) => ({ ...s.corbels[0], id: 'cb' + (g + 1) })); return s; })(); const w = S.cut(refs(j, 'c')); ok(z.state.corbels.length === 51 && z.state.rc.elements.length === 4, 'over a limit nothing is cut'); eq(w, t('app.copy.bad', { error: t('clip.err.too-many', { what: 'corbels' }) }), 'and it says why');
});

await part('refused', () => {
  const { m, id } = site(), P = page(m); m.change('lock', (tx) => tx.setLocked([id.s], true)); const raw = JSON.stringify(m.state), k = m.undoStack.length, line = P.cut(refs(id, 'sbw')); eq([JSON.stringify(m.state) === raw, m.undoStack.length], [true, k], 'one locked beam: nothing at all is cut'); eq(line, t('model.err.locked', { n: 2 }), 'and it says why'); eq(P.sel, refs(id, 'sbw'), 'all still selected'); ok(!P.clip.cut, 'the clipboard has a copy, not a cut');
  P.back(); eq(n(m.state)[3], 6, 'which pastes as a copy');
  // a window that only looks on (live.js): the edit is refused before it is made
  const v = site(), V = page(v.m), live = Lv.createLive(() => v.m); live.bind({ on() {}, role: 'viewer', undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); eq([V.cut(refs(v.id, 'bw')), n(v.m.state)[3]], [t('live.refused.role'), 4], 'who may only look cuts nothing, and is told');
});

await part('ties to what stays', () => {
  const { m, id } = site(); m.change('more', (tx) => { id.q = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [3000, 0, 4000], end: [3000, 0, 4200] }); tx.setAttach([id.q], id.s, 6); }); const P = page(m); let line = P.cut([{ kind: 'member', id: id.q }]); ok(line.includes(t('app.cut.joints', { n: 1 })), 'a plate cut off its beam: the weld is told', line);
  m.undo(); line = P.cut([{ kind: 'member', id: id.q }, ...refs(id, 's')]); ok(!line.includes(t('app.cut.joints', { n: 1 })), 'cut with its beam it keeps it', line); ok(line.includes(t('app.copy.left-out', { n: 1 })), 'the end plate to the column that stays is told, as before', line);
  m.undo(); line = P.cut(refs(id, 'j')); eq(line, t('app.copy.conn-only'), 'a connection alone is not cut'); ok(m.connection(id.j), 'and stays'); line = P.cut(refs(id, 'jw')); ok(m.connection(id.j) && !m.state.rc.elements.some((e) => e.id === id.w), 'with a wall: the wall goes, the connection stays'); eq(P.sel, refs(id, 'j'), 'selected'); ok(line.includes(t('app.cut.stayed', { n: 1 })), 'and told', line);
});

await part('two windows, and a shop server', () => {
  const S = site(), { id } = S; S.m.change('g', (tx) => Gr.createGroup(tx, refs(id, 'bwh'), 'Frame')); const open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; }, A = open(), B = open(), sent = [[], []];
  const L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (x) => sent[i].push(x), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const plain = (x) => { const { seq, ...o } = copy(x); return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); }, P = page(A), was = content(A.state), raw = plain(B.state);
  P.cut(refs(id, ALL)); const [cut] = sent[0].splice(0); eq(L[1].validate(cut.ops), null, 'the other window lets the cut in'); L[1].apply(copy(cut.ops), 'remote'); eq(plain(B.state), plain(A.state), 'and has the same'); L[1].apply(copy(cut.inverse), 'remote'); eq(plain(B.state), raw, 'and can put it back'); L[1].apply(copy(cut.ops), 'remote');
  P.back(); const [paste] = sent[0].splice(0); eq(L[1].validate(paste.ops), null, 'the paste too'); L[1].apply(copy(paste.ops), 'remote'); eq(plain(B.state), plain(A.state), 'both have the same'); same(B, was, 'there');
  // what the server asks of the same steps
  const held = new Rs.Held([{ id: 'rs-1', u: 'ana', by: 'Ana', from: 0, until: 1e13, note: '', ids: ['rc/elements/#' + id.c], with: [], asked: [] }]), why = (keys) => { const m = open(), before = copy(m.state), Q = page(m); Q.cut(refs(id, keys)); return [Rs.heldWhy(held, 'ben', Lv.stepsBetween(before, m.state), before, m.state, 1000)?.code || null, Rt.limitWhy({ rights: ['detail'], phases: [2], kinds: ['concrete', 'members'] }, Lv.stepsBetween(before, m.state), before, m.state)?.code || null]; };
  eq([why('bc')[0], why('b')[0]], ['reserved', null], 'a column that somebody reserved is not cut, with its corbel; a beam beside it is'); eq([why('b')[1], why('w')[1]], [null, 'phase'], 'who has phase 2 cuts a beam of it with its bar and dapped end, and not a wall of phase 3');
  P.cut(refs(id, '')); const el = A.state.rc.elements.find((e) => e.name === 'V-1'), pre = JSON.stringify(A.state); P.cut([{ kind: 'rc', id: el.id }]); const [no] = sent[0].splice(0); L[0].apply(copy(no.inverse), 'remote'); eq(JSON.stringify(content(A.state)), JSON.stringify(content(JSON.parse(pre))), 'refused by the server, it is all put back'); P.at([0, 90000, 0]); eq(A.state.rc.elements.filter((e) => e.name === 'V-1').length, 2, 'and what is pasted is a copy');
});

await part('a stair and the members it is fixed to', async () => {
  const { defaults2 } = await load('steelstair/stair-rec.js'), { m, id } = site(); let g, st; m.change('stair', (tx) => { g = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, -9000, 3400], end: [6000, -9000, 3400] }); const d = defaults2(); st = tx.addStair({ ...d, x: 0, y: -9000, z: 0, storeys: [{ rise: 3400 }], hold: { ...d.hold, kind: 'structure', on: [id.s, g] } }); });
  const P = page(m), all = whole(m.state), S = { kind: 'stair', id: st }, on = () => m.stair(st).hold.on, told = t('app.cut.stairs', { n: 1 }); eq(on(), [id.s, g], 'held by two beams');
  let line = P.cut([S]); ok(line.includes(told), 'the stair alone: it is told', line); P.back(); eq(on(), [id.s, g], 'and in place it is held by them again'); eq(whole(m.state), all, 'as it was'); m.undo(); P.at([0, 5000, 0]); eq(on(), [], 'elsewhere by nothing'); m.undo(); m.undo();
  line = P.cut([{ kind: 'member', id: g }]); ok(line.includes(told), 'one of its beams: it is told', line); eq(on(), [id.s], 'it lost that one'); P.back(); eq(on(), [id.s, g], 'and has it again'); eq(whole(m.state), all, 'as it was'); m.undo(); P.at([0, 5000, 0]); eq(on(), [id.s], 'not when the beam goes elsewhere'); m.undo();
  m.change('hold', (tx) => tx.updateStair(st, { hold: { on: [] } })); P.back(); eq(on(), [], 'nor when somebody chose otherwise meanwhile'); m.undo(); m.undo(); m.undo();
  line = P.cut([S, { kind: 'member', id: g }, { kind: 'member', id: id.s }]); ok(!line.includes(told), 'all together: nothing to tell', line); P.back(); eq(on(), [id.s, g], 'and it is held by them');
});

await part('a whole form of steel, with its bolts and welds', async () => {
  const { putGen } = await load('gen-make.js'); for (const rec of [{ kind: 'truss', span: 9000, panels: '6' }, { kind: 'portal', bays: '2x5000', rb: '1', fly: '2', strut: 'W8x18' }]) {
    const m = new Md.Model({ ...Md.starterState(), uid: '0123456789abcdef' }); m.change('made', (tx) => { tx.addRc({ kind: 'beam', a: [0, 90000, 0], b: [6000, 90000, 0], w: 300, h: 600 }); putGen(tx, { rec, tr: t }); }); const z = m.state.members[1]; m.change('held', (tx) => { tx.s.analysis = { ...copy(tx.s.analysis || {}), leave: [z.id], supports: [{ at: [...z.start], fix: [true, true, true, false, false, false], on: { member: z.id, end: 'start' } }] }; });
    const P = page(m), all = JSON.parse(whole(m.state)), k = [m.state.members.length, m.state.bolts?.length || 0, m.state.welds?.length || 0]; P.cut(m.state.members.map((x) => ({ kind: 'member', id: x.id }))); eq(m.state.members.length, 0, rec.kind + ': cut'); P.back(); eq([m.state.members.length, m.state.bolts?.length || 0, m.state.welds?.length || 0], k, rec.kind + ': all of it is back');
    const now = JSON.parse(whole(m.state)); for (const q of new Set([...Object.keys(all), ...Object.keys(now)])) eq(now[q], all[q], rec.kind + ': the same ' + q);
    m.undo(); P.at([0, 40000, 0]); const [g] = m.state.gens; eq([m.state.gens.length, g.id, g.rec.origin[1]], [1, all.gens[0].id, (all.gens[0].rec.origin[1] || 0) + 40000], rec.kind + ': elsewhere it is the same form, there'); ok(m.state.members.every((x) => x.gen.startsWith(g.id + ':')), rec.kind + ': with its steel');
  }
});

await part('undone, something new, and pasted again', () => {
  const { m, id } = site(), P = page(m); P.cut(refs(id, 'ahx')); P.back(); m.undo(); m.change('new', (tx) => { tx.addPlaced(BAR({ frame: { o: [30000, 0, 0], x: [1, 0, 0], y: [0, 1, 0] } })); tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 40000, 0], end: [6000, 40000, 0] }); tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P9', pts: [[0, 0, 0], [2000, 0, 0]] }]); });
  P.back(); eq([m.state.rc.placed.find((b) => b.id === id.h)?.host, m.connection(id.j)?.extra?.footing, m.state.rc.loose.find((b) => b.id === id.x)?.host?.name], [id.b, id.f, 'V-1'], 'the bar is on its beam, the plate on its footing, the bar of the file still says its element'); eq([m.state.rc.placed.length, m.state.rc.placed[0].id, m.state.rc.loose[0].id, m.state.members[0].id], [4, id.h, id.x, id.a], 'each in its place, and what is new after them');
  // another project, where the ids of the clip are those of other pieces
  const { m: a, id: i } = site(), A = page(a); A.cut(refs(i, 'bx')); const o = new Md.Model({ ...Md.emptyState('Other'), uid: 'fedcba9876543210' }); for (let k = 0; !(o.state.rc?.loose || []).some((b) => b.id === i.x) && k < 60; k++) o.change('f', (tx) => tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'Q' + k, pts: [[0, k * 100, 0], [2000, k * 100, 0]] }]));
  ok(o.state.rc.loose.some((b) => b.id === i.x), 'it has a bar with that id'); const B = page(o); B.at([0, 9000, 0]); eq(o.state.rc.loose.at(-1).host?.name, 'V-1', 'the bar still says its element there'); B.at([0, 12000, 0]); eq(o.state.rc.loose.at(-1).host, undefined, 'and one more is a copy'); eq(o.state.rc.loose.at(-1).mark, 'P1', 'of it');
});

await part('what goes by the piece, and by the order', () => {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }); let lo, v; const bars = () => JSON.stringify(Rd.rcBuild(m.state).items.map((i) => [i.el.name, i.res.groups.map((g) => [g.role, g.bar, g.count, Math.round(g.length)])]));
  m.change('made', (tx) => { lo = tx.addRc({ kind: 'column', name: 'C-1', x: 0, y: 0, z0: 0, z1: 3000, w: 500, d: 500 }); tx.addRc({ kind: 'column', name: 'C-2', x: 0, y: 0, z0: 3000, z1: 6000, w: 300, d: 300 }); v = tx.addRc({ kind: 'beam', name: 'V-1', a: [0, 0, 3000], b: [9000, 0, 3000], w: 250, h: 400 }); tx.addRc({ kind: 'beam', a: [0, 9000, 3000], b: [6000, 9000, 3000], w: 250, h: 500 }); });
  const P = page(m), b0 = bars(), probs = () => Rd.rcProblems(Rd.rcBuild(m.state)).map((p) => p.id); P.cut([{ kind: 'rc', id: lo }]); P.back(); eq(bars(), b0, 'the column under a joint cut and pasted: the bars of the beam that stayed are as long as before');
  const bad = probs().find((k) => k.includes(v)); ok(bad, 'the beam has a problem'); m.change('ok', (tx) => { tx.s.problems = { accepted: [{ id: bad, by: 'E', reason: 'checked by hand', date: '2026-12-30', fp: '' }] }; }); P.cut([{ kind: 'rc', id: v }]); P.back(); ok(probs().includes(m.state.problems.accepted[0].id), 'a problem that was accepted is accepted still');
  const { m: q, id } = site(); let pl, k; q.change('bolt', (tx) => { pl = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [3000, -100, 4005], end: [3000, 100, 4005] }); tx.addHole(pl, { face: 'plate', x: 150, y: 0, d: 22 }); k = tx.addBolt({ head: [3000, 50, 4012], axis: [0, 0, -1], d: 20, length: 60, on: id.s }); }); const Q = page(q), was = copy(q.state.bolts); Q.cut(refs(id, 's')); eq(q.state.bolts.map((b) => [b.id, b.on]), [[k, undefined]], 'a bolt that also goes through a plate stays'); Q.back(); eq(q.state.bolts, was, 'and is there once, on its beam again');
    q.change('hole', (tx) => { const h = tx.s.members.find((x) => x.id === pl).holes[0]; tx.removeHole(pl, h.id); }); const R = page(q); R.cut(refs(id, 's')); eq(q.state.bolts, [], 'with no hole for it in the plate it is the beam\'s alone, and goes with it'); R.back(); eq(q.state.bolts, was, 'and comes back');
});

await part('a copy that is brought back, with a wall cut and pasted in it', async () => {
  const K = await import(pathToFileURL(path.join(ROOT, 'lib/room-kit.mjs')).href), { mountClipboard: mount } = await K.app('clipboard-ui.js'), KC = await K.app('clipboard.js'), KG = await K.app('groups.js'), W = (o) => ({ type: 'existing', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 100, ...o }), G = (s) => s.genericWalls || [], spans = (s) => G(s).map((w) => [w.a[0], w.b[0]]).sort((p, r) => p[0] - r[0] || p[1] - r[1]);
  const again = (m) => { let sel = [{ kind: 'gwall', id: G(m.state)[0].id }], clip = null, raw = null; const ctx = { ui: {}, mm: String, print() {}, renderBar() {}, setTool() {}, selected: () => sel, setSelection: (r) => { sel = r; }, edit: (l, f) => m.change(l, f) ?? true, deleteRefs: (list, l, all) => { m.change(l, (tx) => KC.removeRefs(tx, list, all)); return true; }, model: m, settings: { conns: true }, tool: 'select', get clip() { return clip; }, set clip(v) { clip = v; }, get clipRaw() { return raw; }, set clipRaw(v) { raw = v; } }, C = mount(ctx); const n = G(m.state).length; C.cutSelection(); eq(G(m.state).length, n - 1, 'cut'); C.startPaste(true); };
  const cut = (s) => (m) => m.change('d', (tx) => tx.splitGeneric(G(m.state)[0].id, s)), first = (m) => { const w = G(m.state)[0].id; cut(3000)(m); m.change('x', (tx) => tx.removeGeneric([w])); };
  for (const [what, mine, theirs, asks, take, want] of [['pasted in the copy, divided in the project', again, cut(3000), 0, 'mine', [[0, 3000], [3000, 6000]]], ['pasted in both', again, again, 0, 'mine', [[0, 6000]]], ['shorter in the copy, pasted in the project', (m) => m.change('d', (tx) => tx.updateGeneric(G(m.state)[0].id, { b: [4000, 0] })), again, 0, 'mine', [[0, 4000]]],
    ['divided in both, and its first part taken out in the project: mine', cut(2000), first, 1, 'mine', [[0, 2000], [2000, 6000]]], ['the same: theirs', cut(2000), first, 1, 'theirs', [[3000, 6000]]], ['thicker in the copy, its first part taken out in the project: mine', (m) => m.change('d', (tx) => tx.updateGeneric(G(m.state)[0].id, { t: 200 })), first, 1, 'mine', [[0, 6000]]]]) {
    const m0 = new K.Md.Model(K.Md.starterState('Hall')); m0.change('w', (tx) => tx.addGeneric(W())); const R = K.newRoom(m0.toJSON()), a = await K.person(R, K.who('Ana')), m = K.openAt(R.takeCopy(K.who('Ben'), K.PID)); mine(m); theirs(a.m); await K.settle(3);
    const l = R.plan(m.toJSON(), null, K.who('Ben'), K.PID), all = Object.fromEntries(l.clashes.map((c) => [c.id, take])), r = R.join3(l.id, all, R.q, K.who('Ben'), 'joined'); await K.settle(3); eq([l.clashes.length, spans(R.model.state)], [asks, want], what); ok(r && K.same(a, R), what + ': the same in the window'); a.end();
  }
  { // two in one project: Ana cuts and pastes, Ben has the same, and each step can be undone
    const m0 = new K.Md.Model(K.Md.starterState('Hall')); m0.change('w', (tx) => { tx.addGeneric(W()); tx.addGeneric(W({ a: [0, 9000], b: [6000, 9000] })); }); const R = K.newRoom(m0.toJSON()), a = await K.person(R, K.who('Ana')), b = await K.person(R, K.who('Ben')), was = JSON.stringify(G(R.model.state)); again(a.m); await K.settle(3);
    eq(JSON.stringify(G(R.model.state)), was, 'at the server the same walls, in the same order'); ok(K.same(a, R) && K.same(b, R), 'and in both windows'); a.m.undo(); await K.settle(3); eq(G(R.model.state).length, 1, 'undone: cut'); a.m.undo(); await K.settle(3); eq(JSON.stringify(G(R.model.state)), was, 'and back'); ok(K.same(a, R) && K.same(b, R), 'everywhere'); a.end(); b.end(); }
  fs.rmSync(K.TMP, { recursive: true, force: true });
});

await part('Delete is as it was', () => {
  const { m, id } = site(); m.change('del', (tx) => Cl.removeRefs(tx, refs(id, 'bc'))); eq([m.state.dappedEnds.length, m.state.corbels.length, m.state.corbels[0].host, m.state.dappedEnds[0].host], [2, 2, undefined, undefined], 'the records stay in their tabs, on nothing');
  ok(!Cl.readClip({ ...Cl.copyClip(m.state, refs(id, 'w')).clip, cut: 'yes' }).cut, 'and a clipboard that says something odd is a copy');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
