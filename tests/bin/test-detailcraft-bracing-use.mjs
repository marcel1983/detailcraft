#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-bracing-use.mjs — braces on one gusset (kind 'bracing') in use: saving, undo, copying, mirroring, splitting and joining; a brace's own settings;
 * the work point and the button that moves a brace to it; the forces on the edges, by equilibrium; templates; a present gusset converted; the site detail
 * without texts on each other; an issued project in another language; NC and IFC out and back in.
 * Run: node bin/test-detailcraft-bracing-use.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { node, sound, tally } from './test-detailcraft-bracing.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const [I, M, B, G, K, Br, Mk, Drw, Shop, Is, Tr, Ed, Clip, Tpl, Nc, Ifc, IfcIn, Rb, W, Cn, Pdf, Pl] = await Promise.all(['i18n.js', 'model.js', 'build.js', 'geom.js', 'conn-kinds.js', 'conn-bracing.js', 'marks.js', 'drawings.js', 'shop.js', 'issues.js', 'transform.js', 'edit-members.js', 'clipboard.js', 'conn-templates.js', 'nc1.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'connections.js', 'pdf.js', 'plate.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b), same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const say = (m, id, b = B.build(m.state)) => b.problems.filter((p) => p.ref === id).map((p) => p.text), plateOf = (m, id) => B.build(m.state).byId.get(id + '.gusset'), look = (m) => JSON.stringify(B.build(m.state).parts.map((p) => [p.id, p.profileName, p.length, p.frame, p.outline || 0, p.holes, p.cuts]));
const CASES = [['corner', 'HSS4x4x1/4', { params: { brTo: 2, brGage: 75 } }], ['corner', 'W8x31', { params: { brTo: 1 }, down: true }], ['mid', '2L4x4x3/8x1/2', {}], ['mid', 'HSS4x4x1/4', {}], ['column', 'HSS5.563x0.258', {}], ['base', 'C8x11.5', {}]];

// ---- the model ----
for (const [layout, profile, o] of CASES) {
  const n = node(layout, profile, o), { m, id } = n, at = layout + ' ' + profile, first = look(m), row = m.state.connections.find((c) => c.id === id);
  const back = new M.Model(); back.load(m.toJSON()); const flat = (l) => l.map((c) => [c.id, c.type, c.layout, c.braces, c.extra, Object.entries(c.params).sort()]); same(flat(back.state.connections), flat(m.state.connections), at + ': it comes back from the file'); ok(look(back) === first, at + ': and is the same steel'); ok(JSON.parse(m.toJSON()).version === M.VERSION_JOINTS, at + ': in a file older builds refuse');
  m.change('own', (tx) => { tx.updateConnection(id, { tp: 16 }); tx.setConnFields(id, { extra: Br.withOwn(row, n.ids.braces[0], { P: 200, braceGap: 40 }) }); }); ok(look(m) !== first, at + ': a change is seen'); m.undo(); ok(look(m) === first && !m.state.connections.find((c) => c.id === id).extra, at + ': undone');
  // moved and turned as one, it is the same joint in another place
  const refs = m.state.members.map((x) => ({ kind: 'member', id: x.id })), marks = (mm) => { const b = B.build(mm.state), k = Mk.markParts(b); return b.parts.filter((p) => p.conn === id).map((p) => [p.id.split('.')[1], p.profileName, Math.round(p.length * 10)].join()).sort(); }, was = marks(m), told = say(m, id);
  m.change('turn', (tx) => Tr.transformRefs(tx, m.state, refs, Tr.rotateXf([1000, 200, 0], 37))); same(marks(m), was, at + ': turned in plan, the same parts'); same(say(m, id), told, at + ': and the same to say'); m.undo();
  m.change('mirror', (tx) => Tr.transformRefs(tx, m.state, refs, Tr.mirrorXf([0, 0, 0], [0, 1000, 0]))); same(marks(m), was, at + ': mirrored, the same parts'); { const q = m.state.connections.find((c) => c.id === id); ok(q.braces.length === row.braces.length, at + ': and the same braces'); const t0 = pass; sound(m, B.build(m.state), id, at + ' mirrored'); void t0; } m.undo();
  // copied
  const clip = Clip.copyClip(m.state, refs).clip, to = new M.Model(M.starterState('p')); to.change('paste', (tx) => Clip.pasteInto(tx, Clip.readClip(JSON.parse(JSON.stringify(clip))), [0, 9000, 0]));
  const c2 = to.state.connections.find((c) => c.type === 'bracing'); ok(c2 && K.membersOf(c2).every((x) => to.state.members.some((q) => q.id === x)), at + ': a copy names the new members'); same(B.build(to.state).parts.length, B.build(m.state).parts.length, at + ': and has all its parts');
  // a brace, a beam and a column cut in two and made one again
  const br = n.ids.braces[0], piece = m.change('split', (tx) => Ed.splitMembers(tx, [br], { kind: 'equal', n: 2 })); void piece;
  { const c = m.state.connections.find((x) => x.id === id), b = c.braces[0], q = m.state.members.find((x) => x.id === b.id); ok(!!plateOf(m, id) && G.dist(q[b.end], n.b.byId.get(br) ? m.state.members.find((x) => x.id === b.id)[b.end] : 0) < 1e-6, at + ': its brace split, it holds the piece at the joint', say(m, id).join()); same(m.state.connections.filter((x) => x.type === 'bracing').length, 1, at + ': and there is one'); }
  { const ids = m.state.members.filter((x) => x.type === 'brace' && (x.id === br || !n.ids.braces.includes(x.id))).map((x) => x.id); m.change('join', (tx) => Ed.joinMembers(tx, ids)); same(marks(m), was, at + ': joined again, the same parts'); } m.undo(); m.undo();
  if (n.ids.column) { m.change('split the column', (tx) => Ed.splitMembers(tx, [n.ids.column], { kind: 'distance', x: 7000 })); ok(!!plateOf(m, id), at + ': the column split over it, it stays', say(m, id).join()); m.undo(); }
  // a brace deleted
  m.change('gone', (tx) => tx.removeMembers([br])); const left = m.state.connections.find((x) => x.id === id); ok(row.braces.length > 1 ? left?.braces.length === row.braces.length - 1 || !left : !left, at + ': its brace deleted', JSON.stringify(left)); m.undo();
  let taken = ''; try { m.change('again', (tx) => tx.addConnection({ type: 'gusset', brace: br, end: row.braces[0].end, support: n.ids.column || n.ids.beam })); } catch (e) { taken = e.message; } ok(taken, at + ': its brace end is taken'); ok(!Cn.freeBraceEnds(m.state).some((j) => j.brace === br && j.end === row.braces[0].end), at + ': and is not offered a gusset');
  const cache = {}; B.build(m.state, { cache }); m.change('move', (tx) => tx.updateMember(n.ids.beam || n.ids.column, { profile: 'W14x68' })); ok(JSON.stringify(B.build(m.state, { cache }).parts) === JSON.stringify(B.build(m.state).parts), at + ': kept parts are as new ones'); m.undo();
}

// ---- a second node like it, a template, a brace's own settings ----
{
  const n = node('mid', 'HSS4x4x1/4'), { m, id } = n;
  const L = m.change('more', (tx) => { const bm = tx.addMember({ type: 'beam', profile: 'W16x40', start: [-6000, 5000, 4600], end: [6000, 5000, 4600], position: 'middle' }); for (const s of [-1, 1]) tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 5000, 4600], end: [s * 3000, 5000, 1600] }); return bm; });
  m.change('own', (tx) => { tx.updateConnection(id, { brMargin: 35 }); tx.setConnFields(id, { extra: Br.withOwn(m.state.connections.find((c) => c.id === id), n.ids.braces[1], { brLap: 260, P: -150 }) }); });
  const c = m.state.connections.find((x) => x.id === id), rows = K.kindAsk(c, 'similar', m.state, c); same(rows.length, 1, 'one more node like it'); ok(rows[0].beam === L && rows[0].braces.length === 2, 'with its two braces');
  const j = m.change('similar', (tx) => tx.addConnection({ ...rows[0], ...K.likeOf(c, rows[0]) })), q = m.state.connections.find((x) => x.id === j); same([q.params.brMargin, Object.values(q.extra.braces)], [35, [{ brLap: 260 }]], 'it takes the settings, brace for brace, and no force');
  near(B.build(m.state).infos.get(j).braces[1].far - B.build(m.state).infos.get(j).braces[0].far, 60, 5.01, 'the second brace laps more');
  const tpl = Tpl.templateFromConn(c, 'Chevron'); ok(tpl.params.brMargin === 35 && !tpl.extra, 'a template has the settings and nothing of this joint'); const file = Tpl.readTemplateFile(Tpl.templateFileText([tpl])); same(file.list, [tpl], 'out to a file and back');
  m.change('plain', (tx) => { tx.updateConnection(j, { brMargin: 25 }); }); const plan = Tpl.planUse(m.state, tpl, [j]); m.change('use', (tx) => { for (const s of plan.set) { tx.updateConnection(s.id, s.params); if (s.fields) tx.setConnFields(s.id, s.fields); } }); same(m.state.connections.find((x) => x.id === j).params.brMargin, 35, 'used on the other');
  same(Br.cleanOwn({ brLap: -5, brJoin: 7, P: 'x', brClaw: ' L4x4x1/2 ', what: 3, bolts: 4 }), { bolts: 4, brClaw: 'L4x4x1/2' }, 'what a file may say of a brace'); same(Br.withOwn({ extra: { braces: { m1: { P: 3 } } } }, 'm1', { P: null }), null, 'the last one taken away');
}

// ---- the work point ----
for (const yaw of [0, 65]) for (const hand of [1, -1]) {
  const at = `yaw ${yaw} hand ${hand}`, n = node('corner', 'HSS4x4x1/4', { yaw, hand }), { m, id, info } = n, br = n.ids.braces[0];
  near(info.braces[0].miss, 0, 1e-6, at + ': drawn through the crossing of the center lines'); ok(!say(m, id).length, at + ': nothing to say', say(m, id).join());
  m.change('corner', (tx) => tx.updateConnection(id, { brWp: 1 })); let b = B.build(m.state), one = b.infos.get(id).braces[0]; ok(Math.abs(one.miss) > 20 && one.moves && say(m, id, b).length === 1, at + ': asked for at the corner, it is said and not moved', say(m, id, b).join()); ok(b.byId.get(id + '.gusset'), at + ': and still built');
  const end = m.state.connections.find((c) => c.id === id).braces[0].end, was = m.state.members.find((x) => x.id === br)[end]; m.change('move', (tx) => tx.updateMember(br, { [end]: one.moves }));
  b = B.build(m.state); one = b.infos.get(id).braces[0]; near(one.miss, 0, 0.01, at + ': moved, its line passes through it'); ok(G.dist(was, m.state.members.find((x) => x.id === br)[end]) > 20, at + ': the end is another');
  ok(Math.abs(one.ecc) > 20 && say(m, id, b).length === 1, at + ': the moment that leaves is said', say(m, id, b).join()); m.change('P', (tx) => tx.setConnFields(id, { extra: Br.withOwn(m.state.connections.find((c) => c.id === id), br, { P: 300 }) }));
  b = B.build(m.state); const e = Math.abs(b.infos.get(id).braces[0].ecc); ok(say(m, id, b).some((x) => x.includes(String(Math.round(300 * e / 100) / 10))), at + ': in kN·m once the force is given', say(m, id, b).join() + ' ' + 0.3 * e); same(b.infos.get(id).forces.method, 'case1', at + ': special case 1');
  sound(m, b, id, at + ' at the corner'); const F = Br.findBraceNodes(m.state, null, { taken: false })[0]; same([F.layout, F.braces.length], ['corner', 1], at + ': the node is still found');
}

// ---- the forces on the edges: they hold the brace, and turn nothing ----
for (const theta of [30, 45, 60]) for (const down of [false, true]) for (const P of [400, -400]) for (const [params, extra] of [[{}, {}], [{ brStiff: 1 }, {}], [{ brStiff: 2 }, {}], [{ brTo: 4 }, {}], [{ brDVb: 40 }, {}], [{}, { col: 'W12x65', colRot: 0 }]]) {
  const n = node('corner', 'HSS4x4x1/4', { theta, down, params, ...extra }), at = `${theta}° ${down ? 'below' : 'above'} ${P} ${JSON.stringify(params)} ${extra.colRot ?? ''}`; n.m.change('P', (tx) => tx.setConnFields(n.id, { extra: { braces: { [n.ids.braces[0]]: { P } } } }));
  const i = B.build(n.m.state).infos.get(n.id), f = i.forces; if (!f.rows) { ok(f.why, at + ': why not'); continue; }
  const c = Math.cos(theta * Math.PI / 180), s = Math.sin(theta * Math.PI / 180), bm = f.rows.find((r) => r.edge === 'beam'), co = f.rows.find((r) => r.edge === 'column') || { V: 0, N: 0, M: 0 };
  near(bm.V + co.N, P * s, 0.05, at + ': along the beam'); near(bm.N + co.V, P * c, 0.05, at + ': along the column'); ok(Math.sign(bm.V) === Math.sign(P), at + ': pull is pull');
}
{
  const n = node('mid', 'HSS4x4x1/4', { theta: 45 }), [a, b2] = n.ids.braces; n.m.change('P', (tx) => tx.setConnFields(n.id, { extra: { braces: { [a]: { P: 300 }, [b2]: { P: -300 } } } }));
  const f = B.build(n.m.state).infos.get(n.id), e = f.forces.rows[0]; same(f.forces.method, 'chevron', 'a chevron'); near(Math.abs(e.V), 2 * 300 * Math.SQRT1_2, 0.1, 'one pulls, one pushes: all along the beam'); near(e.N, 0, 0.1, 'none across'); near(Math.abs(e.M), Math.abs(e.V) * 16 * 25.4 / 2000, 0.3, 'and the moment of half the beam\'s depth');
  n.m.change('no', (tx) => tx.setConnFields(n.id, { extra: null })); ok(B.build(n.m.state).infos.get(n.id).forces === null, 'no force, no figures');
}

// ---- a present gusset made one of these ----
{
  const m = new M.Model(M.starterState('Old')), id = {}; m.change('make', (tx) => {
    id.b = tx.addMember({ type: 'beam', profile: 'W16x40', start: [-5000, 0, 4600], end: [5000, 0, 4600], position: 'middle' }); id.br = [-1, 1].map((s) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 4600], end: [s * 3000, 0, 1600] }));
    id.g = id.br.map((brace, i) => tx.addConnection({ type: 'gusset', brace, end: 'start', support: id.b, params: { slotCut: 1, lap: i ? 220 : 200, tp: 14 } })); });
  const before = m.toJSON(), r = Br.convertGusset(m.state, m.state.connections[0]); ok(!r.error && r.remove.length === 2, 'both gussets of a chevron', JSON.stringify(r)); same(m.toJSON(), before, 'asking changes nothing');
  const j = m.change('convert', (tx) => Br.convertOn(tx, r)), c = m.state.connections.find((x) => x.id === j); same([m.state.connections.length, c.type, c.layout, c.params.tp, c.params.brLap, c.extra.braces[id.br[1]]], [1, 'bracing', 'mid', 14, 200, { brLap: 220 }], 'one gusset, with their settings'); sound(m, B.build(m.state), j, 'converted'); ok(!say(m, j).length, 'and nothing to say', say(m, j).join());
  m.undo(); same(m.toJSON(), before, 'undone'); m.change('differ', (tx) => tx.updateConnection(id.g[1], { tp: 10 })); ok(Br.convertGusset(m.state, m.state.connections[0]).error, 'two thicknesses are not one plate'); m.change('tube', (tx) => { tx.updateConnection(id.g[1], { tp: 14 }); tx.updateConnection(id.g[0], { tube: 1 }); }); ok(Br.convertGusset(m.state, m.state.connections[0]).error, 'a plate in the tube is not in the new kind');
}

// ---- drawings: no text on another, none off the sheet ----
const sheetsOf = (m, o = {}) => { const b = B.build(m.state), k = Mk.markParts(b); k.footingMark = new Map(); return Drw.drawingSet(m.state, b, k, { date: '2026-01-05', paper: 'A3', ...o }); };
const boxOf = (i) => { const w = Pdf.textWidth(i.s, i.h, i.bold), a = i.rot || 0, c = Math.cos(a), s = Math.sin(a), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, q = [[dx, 0], [dx + w, 0], [dx + w, 0.72 * i.h], [dx, 0.72 * i.h]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]); return { q, ax: [[c, s], [-s, c]], i }; };
const meet = (a, b) => [...a.ax, ...b.ax].every((n) => { const p = (x) => x.q.map((v) => v[0] * n[0] + v[1] * n[1]), [A, C] = [p(a), p(b)]; return Math.min(Math.max(...A), Math.max(...C)) - Math.max(Math.min(...A), Math.min(...C)) > 0.05; });
for (const units of ['mm', 'ftin']) for (const [layout, profile, o] of [...CASES, ['corner', 'HSS4x4x1/4', {}], ['corner', '2L4x4x3/8x1/2', { down: true, params: { brTo: 3 } }], ['corner', 'WT5x15', { rot: [90, 90] }], ['column', 'W8x31', {}]]) for (const theta of [35, 55]) {
  const n = node(layout, profile, { theta, ...o }); if (!n.plate) { ok(false, 'drawn ' + layout + ' ' + profile, n.say.join()); continue; }
  if (units === 'ftin') n.m.change('u', (tx) => tx.setSheetOption?.('units', 'ftin'));
  const at = `${layout} ${profile} ${theta}° ${units}`, S = sheetsOf(n.m, { units, dims: { units } }).sheets.filter((s) => s.kind === 'field').at(-1), T = S.items.filter((i) => i.k === 'text').map(boxOf), hit = [];
  for (let a = 0; a < T.length; a++) for (let b = a + 1; b < T.length; b++) if (meet(T[a], T[b])) hit.push(T[a].i.s + ' / ' + T[b].i.s);
  same(hit, [], at + ': no text on another'); ok(T.every((x) => x.q.every((p) => p[0] > 10 && p[0] < 410 && p[1] > 10 && p[1] < 287)), at + ': all on the sheet'); ok(T.some((x) => x.i.s === 'WP') && T.some((x) => x.i.s.includes('work point')), at + ': the work point');
  ok(T.filter((x) => (units === 'mm' ? x.i.s === '1000' : x.i.s === '12') && x.i.h === 2).length >= n.ids.braces.length, at + ': the slope of each brace', T.map((x) => x.i.s).join('|').slice(0, 300));
  const s0 = Drw.SHEET && n.info.braces[0].s0; ok(units !== 'mm' || T.some((x) => x.i.s === String(Math.round(s0))), at + ': its setback', s0);
}

// ---- an issued project in another language ----
{
  const read = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), lang = (l) => I.init({ locale: l, strings: { ...read('en'), ...read(l) } });
  for (const [layout, profile, o] of CASES) {
    const { m, id } = node(layout, profile, o), both = () => { const b = B.build(m.state), k = Mk.markParts(b); k.footingMark = new Map(); return [Drw.drawingSet(m.state, b, k, { date: '2026-01-05', paper: 'A3', sections: true, places: true }), Shop.shopSet(b, k, { state: m.state, issues: m.state.issues, paper: 'A3' })]; };
    for (const set of both()) { const list = Is.planIssue(set.sheets, m.state.issues, set.sheets.map((q) => q.id), { date: '2026-01-05', plain: set.plain() }); m.change('issue', (tx) => tx.addIssues(list)); }
    const text = m.toJSON(), looked = () => both().flatMap((set) => { const st = Is.sheetStatus(set.sheets, m.state.issues); return set.sheets.filter((q) => st.get(q.id).changed || q.clouds?.length).map((q) => q.id); }).sort(), found = {};
    for (const l of ['en', 'es-MX', 'es-ES']) { lang(l); m.load(text); same(looked(), [], `${layout} ${profile}: opened in ${l}, as issued`); m.change('size', (tx) => tx.updateConnection(id, { tp: 20, ...(profile.startsWith('2L') ? { braceEdge: 45, tp: 12.7 } : {}) })); found[l] = looked().join(); }
    ok(found.en && new Set(Object.values(found)).size === 1, `${layout} ${profile}: a change is seen in the same sheets`, JSON.stringify(found)); lang('en');
  }
}

// ---- NC and IFC ----
const api = new W.IfcAPI(); await api.Init();
for (const [layout, profile, o] of [...CASES, ['corner', 'HSS5.563x0.258', { params: { slotEnd: 1 } }]]) {
  const n = node(layout, profile, { theta: 40, ...o }), { m, id } = n, b = B.build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() }), at = layout + ' ' + profile;
  const text = Ifc.writeIfc(m.state, b, k, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), r = await IfcIn.importIfc(W, api, new TextEncoder().encode(text)), b2 = B.build(r.state);
  same(b2.parts.length, b.parts.length, at + ': every part comes back from IFC');
  const mid = (p) => (p.outline ? Pl.worldCorners(p) : [p.start, p.end]).reduce(G.add, [0, 0, 0]).map((v, _, l) => v / (p.outline ? Pl.worldCorners(p).length : 2)), near1 = (q, p) => (p.outline ? q.profile.kind === 'PL' && Math.abs(q.profile.t - p.profile.t) < 0.01 && Math.abs(q.weight - p.weight) < 0.02 : q.profileName === p.profileName && Math.abs(q.length - p.length) < 1);
  const lost = b.parts.filter((p) => !b2.parts.some((q) => near1(q, p) && G.dist(mid(q), mid(p)) < 1 && (q.holes.length === p.holes.length || p.type === 'angle')));
  same(lost.map((p) => [p.id, p.profileName, p.holes.length]), [], at + ': in its place, with its holes');
  const tubes = b.parts.filter((p) => p.cuts.some((c) => c.kind === 'endslot')); same(b2.parts.filter((p) => p.cuts.some((c) => c.kind === 'endslot')).length, tubes.length, at + ': and its slots');
  const nc = b.byId.get(id + '.gusset'); ok(!Nc.ncRefusal(nc), at + ': the gusset has its NC file'); { const t = Nc.writeNc1(nc, { mark: 'p1' }); ok((t.match(/^\s+[vuoh]\s+[\d.]+\w?\s+[\d.]+\s+[\d.]+/gm) || []).length >= (nc.holes.length || 1) && /\bAK\b/.test(t), at + ': with its outline and holes', t.slice(0, 200)); }
  if (tubes.length) ok(Nc.ncRefusal(tubes[0]), at + ': a slotted tube has none, and why is said');
  for (const p of b.parts.filter((x) => x.conn === id && x.type !== 'angle')) ok(!Shop.shopRefusal(p), at + ': ' + p.id + ' has its drawing');
}
// ---- the assistant's tools ----
{
  const Ag = await load('agents.js'), n = node('mid', 'HSS4x4x1/4'), { m, id } = n, made = () => B.build(m.state), tool = Object.fromEntries(Ag.detailTools({ model: () => m, built: made, marks: () => Mk.markParts(made()), busy: () => null }).map((x) => [x.name, x])), [a, b2] = n.ids.braces, row = () => m.state.connections.find((c) => c.id === id);
  m.change('off', (tx) => tx.removeConnections([id])); const r = tool.connection_add.run({ type: 'bracing', members: [n.ids.beam, a, b2] }); same([r.added.length, r.problems.length], [1, 0], 'connection_add'); m.undo(); m.undo();
  tool.connection_set.run({ ids: [id], params: { tp: 14 }, braces: { [a]: { P: 250, braceGap: 35 }, [b2]: { P: -250 } } }); same([row().params.tp, row().extra.braces], [14, { [a]: { braceGap: 35, P: 250 }, [b2]: { P: -250 } }], 'connection_set: settings by brace'); ok(made().infos.get(id).forces?.rows?.length > 0, 'and the forces follow', JSON.stringify(made().infos.get(id).forces));
  for (const bad of [{ [a]: { P: 'x' } }, { m999: { P: 1 } }, { [a]: { tp: 3 } }, { [a]: { brJoin: 9 } }]) { let e = ''; try { tool.connection_set.run({ ids: [id], params: {}, braces: bad }); } catch (x) { e = x.message; } ok(e, 'refused: ' + JSON.stringify(bad)); }
  tool.connection_set.run({ ids: [id], params: {}, braces: { [a]: { P: null, braceGap: null }, [b2]: { P: null } } }); ok(!row().extra, 'null takes them away');
}
const T = tally?.() || { pass: 0, fail: 0 }; pass += T.pass; fail += T.fail;
console.log(`bracing-use: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
