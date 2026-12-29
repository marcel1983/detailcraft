#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-group1.mjs — the new sections, the net weights and bolt limits, camber and shear studs, and the member edits, used on one another:
 * what a split, a trim and a join make of camber and studs, the filter by both, the net weight and the holes of tees and cold-formed shapes, the AISC
 * limits on connections to MC and HP, the workbook with camber and studs, and the file version that keeps an older build from dropping any of it.
 *   node bin/test-detailcraft-group1.mjs [--build dev]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Sd = await load('studs.js'), E = await load('edit-members.js'), { filterMembers } = await load('select-filter.js');
const Nw = await load('net-weight.js'), P = await load('profiles.js'), Bl = await load('bolt-limits.js'), Lx = await load('lists-xlsx.js'), Rp = await load('report.js'), Ns = await load('nest.js'), Ds = await load('dim-style.js'), Ag = await load('agents.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 600)); } };
const make = (fn) => { const m = new Md.Model(Md.starterState('Group 1')); let ids; m.change('make', (tx) => { ids = [fn(tx)].flat(); }); return { m, ids }; };
const says = (m, fn) => { const was = JSON.stringify(m.state); try { m.change('x', fn); return ''; } catch (e) { return JSON.stringify(m.state) === was ? e.message : 'changed: ' + e.message; } };
const beam = (o = {}) => ({ type: 'beam', profile: 'W21x44', start: [0, 0, 3000], end: [9000, 0, 3000], ...o });
const one = (tx, o) => { const { studs, camber, ...b } = o, id = tx.addMember(b); if (studs || camber) tx.updateMember(id, { ...(studs ? { studs } : {}), ...(camber ? { camber } : {}) }); return id; };
const S1 = { d: 19, length: 125, rows: 1, gage: 0, mode: 'uniform', spacing: 300, e1: 150, e2: 150, where: 'shop', slab: 'solid' }, S2 = { ...S1, rows: 2, gage: 80 };
/** Every stud of the model as a place in it. */
const spots = (state) => { const b = build(state); return [...b.studs].flatMap(([id, q]) => q.at.map((a) => Sd.studPoint(b.byId.get(id), q, a).foot.map((v) => Math.round(v * 10) / 10 + 0).join())).sort(); };
const RHO = 7850e-9;

await part('studs on a split beam', async () => {
  const ZONES = { ...S2, mode: 'zones', e1: 0, e2: 0, zones: [{ n: 20, len: 3000 }, { n: 8, len: 3000 }, { n: 20, len: 0 }] };
  const layouts = { spacing: S1, 'two rows': S2, 'a number': { ...S2, mode: 'count', n: 40 }, zones: ZONES, 'zones with an empty one': { ...S1, mode: 'zones', zones: [{ n: 9, len: 2700 }, { n: 0, len: 3300 }, { n: 9, len: 2700 }] } };
  for (const [name, studs] of Object.entries(layouts)) for (const x of [3000, 4000, 4487, 6010.5, 8500]) {
    const { m, ids } = make((tx) => one(tx, beam({ studs }))), was = spots(m.state), had = JSON.stringify(m.state);
    let r; m.change('split', (tx) => { r = E.splitMembers(tx, ids, { kind: 'distance', x }); });
    const now = spots(m.state), at = was.filter((s) => Math.abs(Number(s.split(',')[0]) - x) < 9.5);
    eq(now, was.filter((s) => !at.includes(s)), name + ' cut at ' + x + ': every stud where it was');
    eq(r.studs, at.length, name + ' cut at ' + x + ': the studs at the cut are counted');
    // and joined again: the same studs, from one layout
    if (!at.length) { m.change('join', (tx) => { E.joinMembers(tx, r.pieces); }); eq([m.state.members.length, spots(m.state)], [1, was], name + ' cut at ' + x + ' and joined'); m.undo(); }
    m.undo(); eq(JSON.stringify(m.state), had, 'one undo step');
  }
  const { m, ids } = make((tx) => one(tx, beam({ studs: S1 })));
  m.change('s', (tx) => { E.splitMembers(tx, ids, { kind: 'equal', n: 3 }); });
  eq(m.state.members.map((q) => [q.studs.mode, q.studs.spacing, q.studs.e1, q.studs.e2]), [0, 1, 2].map(() => ['uniform', 300, 150, 150]), 'a spacing stays a spacing');
  m.change('j', (tx) => { E.joinMembers(tx, m.state.members.map((q) => q.id)); }); eq(m.state.members[0].studs, S1, 'and comes back as it was typed');
  // studs only over a part of the beam: the other piece has none
  const q = make((tx) => one(tx, beam({ studs: { ...S1, e2: 5000 } }))); q.m.change('s', (tx) => E.splitMembers(tx, q.ids, { kind: 'equal', n: 2 }));
  eq(q.m.state.members.map((x) => !!x.studs), [true, false], 'a piece with no studs says nothing of them');
});

await part('camber on a split beam', async () => {
  const { m, ids } = make((tx) => one(tx, beam({ camber: 40 })));
  let r; m.change('s', (tx) => { r = E.splitMembers(tx, ids, { kind: 'equal', n: 2 }); });
  eq([m.state.members.map((q) => q.camber), r.camber], [[10, 10], [{ id: ids[0], was: 40, now: [10, 10] }]], 'half the length, a quarter of the rise: the curve the steel had, and it is said');
  m.change('j', (tx) => { r = E.joinMembers(tx, r.pieces); }); eq([m.state.members[0].camber, r.camber[0].now], [40, [40]], 'joined: the beam\'s own again, and said');
  m.undo(); m.undo();
  m.change('s', (tx) => { r = E.splitMembers(tx, ids, { kind: 'distance', x: 900 }); }); eq([m.state.members.map((q) => q.camber ?? null), r.camber[0].now], [[null, 32.4], [0, 32.4]], 'a piece too short for one (0.4 mm) has none, and that is said too');
  m.change('j', (tx) => { E.joinMembers(tx, r.pieces); }); eq(m.state.members[0].camber, 40, 'and is no reason not to join');
  // not one curve: refused, with nothing changed
  const two = (a, b) => make((tx) => [one(tx, beam({ end: [4500, 0, 3000], ...a })), one(tx, beam({ start: [4500, 0, 3000], ...b }))]);
  for (const [a, b] of [[{ camber: 20 }, {}], [{}, { camber: 20 }], [{ camber: 20 }, { camber: 25 }]]) { const q = two(a, b); eq(says(q.m, (tx) => E.joinMembers(tx, q.ids)), t('edit.err.join-camber'), 'two cambers that are not one curve'); }
  { const q = two({ camber: 200 }, { camber: 200 }); eq(says(q.m, (tx) => E.joinMembers(tx, q.ids)), t('edit.err.join-camber'), 'more camber than a beam can have'); }
  // studs that are not the same kind
  for (const o of [{ where: 'field' }, { d: 16 }, { rows: 2, gage: 80 }, { slab: 'perp' }]) { const q = two({ studs: S1 }, { studs: { ...S1, ...o } }); eq(says(q.m, (tx) => E.joinMembers(tx, q.ids)), t('edit.err.join-studs'), 'studs of two kinds'); }
  { const q = two({ studs: S1 }, {}), was = spots(q.m.state); q.m.change('j', (tx) => { E.joinMembers(tx, q.ids); }); eq(spots(q.m.state), was, 'studs on one only: they stay on their half'); }
  { const q = two({ studs: { ...S1, spacing: 200 } }, { studs: S1 }), was = spots(q.m.state); q.m.change('j', (tx) => { E.joinMembers(tx, q.ids); }); eq([spots(q.m.state), q.m.state.members[0].studs.mode], [was, 'zones'], 'two spacings: zones, every stud where it was'); }
  // drawn the other way round
  { const q = make((tx) => [one(tx, beam({ end: [4500, 0, 3000], studs: { ...S1, e1: 200 } })), one(tx, beam({ start: [9000, 0, 3000], end: [4500, 0, 3000], studs: { ...S1, e1: 250 } }))]), was = spots(q.m.state); q.m.change('j', (tx) => { E.joinMembers(tx, q.ids); }); eq(spots(q.m.state), was, 'one drawn from its far end'); }
});

await part('a trim', async () => {
  const cut = (to, o = {}) => { const { m, ids } = make((tx) => one(tx, beam({ camber: 25, studs: S1 }))), was = spots(m.state); let r; m.change('t', (tx) => { r = E.trimMembers(tx, ids, { kind: 'plane', p: [to, 0, 0], n: [1, 0, 0] }, o); }); return { m, r, was, now: spots(m.state) }; };
  const s = cut(8000); eq(s.now, s.was.filter((q) => Number(q.split(',')[0]) < 7990), 'shorter: the studs left are where they were'); eq([s.r.studs, s.r.bare, s.m.state.members[0].camber], [3, 0, 25], 'three went (8250, 8550, 8850), the camber stays as given');
  eq(s.r.camber, [{ id: s.m.state.members[0].id, was: 25, now: [25] }], 'and is told, to be checked');
  const l = cut(10000); eq([l.now, l.r.studs, l.r.bare], [l.was, 0, 1], 'longer: the same studs, and the added length has none');
  const st = cut(1000, { end: 'start' }); eq([st.now, st.r.studs], [st.was.filter((q) => Number(q.split(',')[0]) > 1009), 3], 'from the start: 150, 450 and 750 go');
  const same = cut(9000, { end: 'end' }); eq([same.r.camber, same.r.studs, same.m.state.members[0].studs], [[], 0, S1], 'an end that does not move says nothing');
});

await part('the assistant and the words', async () => {
  const { m, ids } = make((tx) => [one(tx, beam({ camber: 20, studs: S1 })), one(tx, beam({ start: [0, 4000, 3000], end: [9000, 4000, 3000] }))]);
  let sel = []; const T = Object.fromEntries(Ag.detailTools({ model: () => m, built: () => build(m.state), marks: () => Mk.markParts(build(m.state)), selected: () => sel, select: (r) => { sel = r; return r.length; }, busy: () => null }).map((x) => [x.name, x]));
  eq([T.selection_filter.run({ camber: true }).members, T.selection_filter.run({ studs: false }).members], [[ids[0]], [ids[1]]], 'selected by camber and by studs');
  const r = T.member_split.run({ ids: [ids[0]], distance: 4050 }); eq([r.studsRemoved, r.camberToCheck[0].was, r.pieces.length], [1, 20, 2], 'a split says what became of both');
  ok(r.pieces.every((p) => p.studs && p.camber), 'the pieces show theirs');
  eq(T.member_trim.run({ ids: [ids[1]], to: { plane: { point: [8000, 0, 0], normal: [1, 0, 0] } } }).camberToCheck, undefined, 'nothing said of a beam with neither');
  for (const l of ['en', 'es-MX', 'es-ES']) { const s = JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); ok(['edit.done.camber.split', 'edit.done.camber.trim', 'edit.done.camber.join', 'edit.done.studs.lost', 'edit.done.studs.bare', 'edit.err.join-camber', 'edit.err.join-studs', 'edit.err.studs-fit', 'filter.camber', 'filter.studs', 'fast.note.studs'].every((k) => s[k]), l + ' has the words'); }
});

await part('the filter', async () => {
  const { m, ids } = make((tx) => [one(tx, beam({ camber: 20 })), one(tx, beam({ start: [0, 3000, 3000], end: [9000, 3000, 3000], studs: S1 })), one(tx, beam({ start: [0, 6000, 3000], end: [9000, 6000, 3000], camber: 30, studs: S1 })), one(tx, { type: 'column', profile: 'HP12x53', start: [0, 0, 0], end: [0, 0, 3000] })]);
  const f = (c) => filterMembers(m.state, c).map((q) => ids.indexOf(q.id));
  eq([f({ camber: true }), f({ studs: true }), f({ camber: true, studs: true }), f({ match: 'any', camber: true, studs: true })], [[0, 2], [1, 2], [2], [0, 1, 2]], 'with camber, with studs, both, either');
  eq([f({ camber: false }), f({ types: ['beam'], studs: false }), f({ profile: 'HP*' })], [[1, 3], [0], [3]], 'without'); ok(filterMembers(m.state, {}) === null, 'nothing asked, nothing found');
});

await part('net weights', async () => {
  const bar = (profile, L = 6000, more = null) => { const { m, ids } = make((tx) => { const id = tx.addMember(beam({ profile, end: [L, 0, 3000] })); if (more) more(tx, id); return id; }); return build(m.state).byId.get(ids[0]); };
  // each: gross as published, less a Ø22 hole in the face named, through the thickness there
  for (const [name, face, y, thick] of [['WT8x25', 'web', -40, 'tw'], ['WT8x25', 'top', 45, 'tf'], ['MC12x31', 'web', 0, 'tw'], ['MC12x31', 'top', 10, 'tf'], ['8CS2.5x105', 'web', 0, 't'], ['8CS2.5x105', 'top', 0, 't'], ['8ZS2.25x105', 'web', 0, 't'], ['8ZS2.25x105', 'top', -28, 't'], ['8ZS2.25x105', 'bottom', 28, 't']]) {
    const p = P.getProfile(name), a = bar(name), b = bar(name, 6000, (tx, id) => tx.addHole(id, { face, x: 3000, y, d: 22 }));
    near(Nw.netWeight(a), a.weight, name + ' with nothing taken off', 1e-9); near(a.weight - Nw.netWeight(b), Math.PI * 121 * p[thick] * RHO, `${name}, a hole in its ${face}`, 1e-6);
  }
  const wt = bar('WT8x25', 6000, (tx, id) => tx.addHole(id, { face: 'bottom', x: 3000, y: 0, d: 22 })); near(Nw.netWeight(wt), wt.weight, 'a hole in a flange a tee has not takes nothing off', 1e-9);
  // a cope of a tee's flange side: 100 x 40 off the top takes the flange and the stem under it
  { const p = P.getProfile('WT8x25'), c = bar('WT8x25', 6000, (tx, id) => tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40 })), off = c.weight - Nw.netWeight(c), most = 100 * (p.bf * p.tf + (40 - p.tf) * (p.tw + 2 * p.r)) * RHO, least = 100 * (p.bf * p.tf + (40 - p.tf) * p.tw) * RHO; ok(off >= least - 1e-6 && off <= most, `a cope in a tee: ${off} between ${least} and ${most}`); }
  // studs: in the assembly, gross and net alike, not in the part
  const { m, ids } = make((tx) => { const id = one(tx, beam({ studs: S1 })); tx.addHole(id, { face: 'web', x: 1000, y: 0, d: 22 }); return id; }), b = build(m.state), k = Mk.markParts(b), w = b.studs.get(ids[0]).weight * 30, p = b.byId.get(ids[0]);
  near(k.assemblies[0].weight, p.weight + w, 'the assembly has its studs', 1e-6); near(Nw.netAssemblies(b, k).get(ids[0]), Nw.netWeight(p) + w, 'its net weight too', 1e-6);
  const both = Mk.bomTables(k, b.bolts, { ...Ds.DIM_DEFAULTS, weights: 'both' }, b).assemblies[1].slice(-4).map(Number); near(both[0] - both[2], p.weight - Nw.netWeight(p), 'the list: gross and net differ by the hole alone', 0.11);
  m.change('f', (tx) => tx.updateMember(ids[0], { studs: { ...S1, where: 'field' } })); const g = build(m.state); near(Nw.netAssemblies(g, Mk.markParts(g)).get(ids[0]), Nw.netWeight(p), 'studs welded on site are not on the piece', 1e-6);
});

await part('AISC limits on MC and HP', async () => {
  const said = (b) => b.problems.map((q) => q.text).join(' | '), join = (column, type, params = {}, b = 'W16x36') => { const { m } = make((tx) => { const c = tx.addMember({ type: 'column', profile: column, start: [0, 0, 0], end: [0, 0, 6000], rotation: 0 }), g = tx.addMember({ type: 'beam', profile: b, start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' }); return tx.addConnection({ type, beam: g, end: 'start', column: c, params }); }); return (code) => build({ ...m.state, analysis: { ...m.state.analysis, design: { ...m.state.analysis?.design, code } } }); };
  for (const [col, type] of [['HP12x53', 'endplate'], ['HP12x53', 'sheartab'], ['HP12x53', 'clipangle'], ['HP14x73', 'moment']]) {
    const b = join(col, type)('asce-aisc'), bolts = b.bolts.filter((q) => q.conn);
    if (b.problems.some((q) => q.hard)) { ok(false, type + ' to ' + col + ' is not made: ' + said(b)); continue; }
    const seen = new Map(); for (const h of Bl.boltedHoles(b, () => true)) seen.set(h.bolt, (seen.get(h.bolt) || 0) + 1);
    ok(bolts.length > 0 && bolts.every((q) => seen.get(q) >= 2), type + ' to ' + col + ': each bolt is found in both parts');
    const tight = join(col, type, { pitch: 45 }), a = said(tight('asce-aisc')), en = said(tight('en')); ok(/AISC 360-22 Section J3\.4/.test(a) && !/AISC/.test(en), type + ' to ' + col + ', bolts 45 apart: told to AISC, and not in an EN project: ' + a);
  }
  // an MC or an HP as the beam: the holes of the connection in its web
  for (const b of ['MC12x31', 'HP12x53']) { const q = join('W14x90', 'sheartab', { pitch: 45 }, b)('asce-aisc'); ok(q.bolts.length > 0 && /J3\.4/.test(said(q)), b + ' as the beam: ' + said(q)); }
  // what a channel is connected with: a purlin's cleat, a splice, a gusset at it and a base plate
  const kinds = {
    purlin: [(tx, params) => tx.addConnection({ type: 'purlin', purlin: tx.addMember(beam({ profile: 'MC8x20', start: [3000, -2000, 4500], end: [3000, 2000, 4500], position: 'bottom' })), support: tx.addMember(beam({ start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top' })), params }), { pitch: 30, gauge: 30 }],
    splice: [(tx, params) => tx.addConnection({ type: 'splice', a: tx.addMember(beam({ profile: 'HP12x53', end: [3000, 0, 3000] })), aEnd: 'end', b: tx.addMember(beam({ profile: 'HP12x53', start: [3000, 0, 3000], end: [6000, 0, 3000] })), params }), { webPitch: 45 }],
    gusset: [(tx, params) => tx.addConnection({ type: 'gusset', brace: tx.addMember({ type: 'brace', profile: 'L4x4x3/8', start: [0, 0, 500], end: [4000, 0, 3000] }), end: 'start', support: tx.addMember({ type: 'column', profile: 'HP12x53', start: [0, 0, 0], end: [0, 0, 6000] }), params }), { bracePitch: 45, pitch: 45 }],
    baseplate: [(tx, params) => tx.addConnection({ type: 'baseplate', column: tx.addMember({ type: 'column', profile: 'MC12x31', start: [0, 0, 0], end: [0, 0, 6000] }), params }), { width: 200, gaugeX: 170 }],
  };
  for (const [name, [fn, tight]] of Object.entries(kinds)) {
    const at = (code, params) => { const { m } = make((tx) => fn(tx, params)); return build({ ...m.state, analysis: { ...m.state.analysis, design: { code } } }); }, b = at('asce-aisc'), bolts = b.bolts.filter((q) => q.conn), seen = new Set(Bl.boltedHoles(b, () => true).map((h) => h.bolt));
    ok(bolts.length > 0 && !b.problems.some((q) => q.hard) && bolts.every((q) => seen.has(q)), name + ' with an MC or an HP: made, each bolt found: ' + said(b));
    const a = said(at('asce-aisc', tight)), en = said(at('en', tight)); ok(/AISC 360-22 Section J3\.[45]/.test(a) && !/AISC/.test(en), name + ', tight: told to AISC, and not in an EN project: ' + a);
  }
  // the edges themselves: a channel's flange is free at its toes only, an HP's at both; a tee's stem at its tip; a lip is no edge
  const edges = (name, face) => { const { m, ids } = make((tx) => tx.addMember(beam({ profile: name, end: [3000, 0, 3000] }))); return Bl.freeEdges(build(m.state).byId.get(ids[0]), face).filter(([a, b]) => Math.abs(a[1] - b[1]) < 1e-6).map(([a]) => Math.round(a[1] * 10) / 10).sort((a, b) => a - b); };
  const half = (n, k) => Math.round(P.getProfile(n)[k] / 2 * 10) / 10;
  eq([edges('MC12x31', 'top'), edges('HP12x53', 'top'), edges('HP12x53', 'web')], [[half('MC12x31', 'bf')], [-half('HP12x53', 'bf'), half('HP12x53', 'bf')], []], 'MC and HP');
  eq([edges('WT8x25', 'web'), edges('WT8x25', 'top').length, edges('8CS2.5x105', 'top'), edges('8ZS2.25x105', 'top'), edges('8ZU1.25x060', 'top').length], [[-half('WT8x25', 'd')], 2, [], [], 1], 'a tee and cold-formed shapes');
  // a loose bolt near the tip of a tee's stem
  const { m } = make((tx) => { const id = tx.addMember(beam({ profile: 'WT8x25', end: [3000, 0, 3000], position: 'middle' })), f = build(tx.s).byId.get(id).frame, h = P.getProfile('WT8x25').d / 2, y = -h + 20; tx.addHole(id, { face: 'web', x: 1500, y, d: 22 }); const c = [0, 1, 2].map((i) => f.o[i] + f.x[i] * 1500 + f.v[i] * y - f.u[i] * 20); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: c, axis: f.u }); return id; });
  ok(/center is 20 mm from an edge, under 26 mm/.test(said(build(m.state))), 'a bolt 20 mm from the tip of a stem: ' + said(build(m.state)));
});

await part('the workbook', async () => {
  const { m } = make((tx) => { const c = tx.addMember({ type: 'column', profile: 'HP12x53', start: [0, 0, 0], end: [0, 0, 6000] }), b = one(tx, beam({ start: [0, 0, 4500], end: [6000, 0, 4500], position: 'top', profile: 'W16x36', camber: 20, studs: S1 })); one(tx, beam({ profile: 'W16x36', start: [0, 3000, 4500], end: [6000, 3000, 4500], camber: 25.4, studs: { ...S1, where: 'field' } })); tx.addMember(beam({ profile: 'WT8x25', start: [0, 5000, 3000], end: [4000, 5000, 3000] })); return tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { grade: 'A325' } }); });
  const NOBARS = { byFooting: new Map(), rows: [], list: [] };
  for (const weights of ['gross', 'both', 'net']) {
    const b = build(m.state), k = Mk.markParts(b), S = Lx.listSheets({ state: m.state, built: b, marks: k, schedule: NOBARS, nest: Ns.nestBars(Ns.piecesFromMarks(k, b)), dims: { ...Ds.DIM_DEFAULTS, weights } }), sheet = (n) => S.find((q) => q.name === n).rows;
    for (const [n, i] of [['Parts', 1], ['Parts by phase', 2]]) { if (!S.some((q) => q.name === n)) { ok(false, 'no sheet ' + n + ': ' + S.map((q) => q.name)); continue; } const [head, ...body] = sheet(n), at = head.findIndex((h) => /camber/i.test(h)); ok(at === head.length - 1 && body.every((r) => r.length === head.length), `${weights}, ${n}: a camber column, and every row as wide as the headings`); eq(body.filter((r) => r[i] === 'Beam').map((r) => r[at]).sort(), [20, 25.4, ''].sort(), `${weights}, ${n}: the cambers are numbers`); }
    const bolts = sheet('Bolts'), row = (w) => bolts.filter((r) => String(r[0]).startsWith(w));
    ok(row('Nut').length && row('Washer').length && row('Shear stud').length === 2, weights + ': nuts, washers, and studs of the shop and the field: ' + bolts.map((r) => r[0]).join());
    ok(row('Shear stud').every((r) => r.length === bolts[0].length && r[4] === (/shop/.test(r[0]) ? 19 : 20) && Math.abs(r[5] - r[4] * 0.317) < 0.01), 'each with its number (the end plate takes the room of one) and its weight: ' + JSON.stringify(row('Shear stud')));
    ok(sheet('Notes').some(([n]) => n === t('fast.note.studs')) && sheet('Assemblies').some((r) => String(r[2]).includes(' + 19 studs')), 'the notes and the assembly say them: ' + JSON.stringify([sheet('Notes'), sheet('Assemblies')]));
    const R = Rp.reportTables(Rp.phaseReport(m.state, b, k, NOBARS), { ...Ds.DIM_DEFAULTS, weights }); ok(R.phases.every((q) => q.parts.every((r) => r.length === q.parts[0].length) && q.bolts.every((r) => r.length === q.bolts[0].length)) && R.numeric.parts.at(-1) === R.phases[0].parts[0].length - 1, weights + ': the weight report is square');
  }
});

await part('the assembly sheet', async () => {
  const D = await load('drawings.js'), { m } = make((tx) => { const id = one(tx, beam({ studs: S1, camber: 20 })); tx.addCut(id, { kind: 'cope', end: 'start', side: 'bottom', length: 200, depth: 60 }); return id; }), b = build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() });
  for (const weights of ['gross', 'both', 'net']) {
    const texts = Ds.withDims({ ...Ds.DIM_DEFAULTS, weights }, () => D.drawingSet(m.state, b, k, {}).sheets).flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => String(i.s))), g = k.assemblies[0].weight, n = Nw.netAssemblies(b, k).get(b.parts[0].id);
    ok(texts.includes(t('sheet.studs.item')) && texts.includes('0.32') && texts.includes((30 * 0.317).toFixed(1)), weights + ': a row for the studs, with their weight');
    ok((weights === 'net') !== texts.includes(g.toFixed(1)) && (weights === 'gross') !== texts.includes(n.toFixed(1)), weights + ': the total has them, gross ' + g.toFixed(1) + ', net ' + n.toFixed(1));
  }
});

await part('arrays of holes', async () => {
  const put = (profile, face, o = {}) => { const { m, ids } = make((tx) => tx.addMember(beam({ profile, end: [3000, 0, 3000] }))); let r; const why = says(m, (tx) => { r = E.addHoleArray(tx, ids, { face, x: 100, y: 0, cols: 3, rows: 1, pitch: 80, gauge: 0, d: 18, ...o }); }); return why || r.holes + ' ' + (build(m.state).problems.length ? 'told: ' + build(m.state).problems[0].text : 'made'); };
  eq([put('WT8x25', 'web', { y: -40 }), put('WT8x25', 'auto', { y: -40 }), put('WT8x25', 'top', { rows: 2, gauge: 90 })], ['3 made', '3 made', '6 made'], 'on a tee\'s stem and flange');
  eq([put('WT8x25', 'bottom'), put('L4x4x1/2', 'top'), put('W16x36', 'plate')], [1, 2, 3].map(() => t('edit.err.holes-face')), 'a face it has not');
  eq([put('WT8x25', 'top'), put('WT8x25', 'web', { y: 95 }), put('WT8x25', 'web', { y: -98 })], [1, 2, 3].map(() => t('edit.err.holes-off')), 'over the stem, in the flange, past the tip');
  eq([put('8ZS2.25x105', 'top', { y: -28 }), put('8ZS2.25x105', 'bottom', { y: 28 }), put('8CS2.5x105', 'top'), put('8CS2.5x105', 'web', { rows: 2, gauge: 80 })], ['3 made', '3 made', '3 made', '6 made'], 'on cold-formed shapes');
  eq([put('8ZS2.25x105', 'top', { y: 28 }), put('8ZS2.25x105', 'bottom', { y: -28 }), put('8CS2.5x105', 'web', { y: 95 })], [1, 2, 3].map(() => t('edit.err.holes-off')), 'where a Z has no flange, and in a bend');
});

await part('the file version', async () => {
  const v = (fn) => JSON.parse(make(fn).m.toJSON()).version, plain = v((tx) => tx.addMember(beam()));
  ok(plain < 3, 'a model with none of it stays as an older build reads it: ' + plain); eq(v((tx) => { tx.addProfile({ name: 'MY-I', kind: 'I', d: 300, bf: 150, tw: 8, tf: 12, r: 0 }); return tx.addMember(beam({ profile: 'MY-I' })); }), plain, 'a custom I too');
  eq(v((tx) => { tx.addProfile({ name: 'MC12x31X', kind: 'C', d: 300, bf: 90, tw: 9, tf: 17, r: 0 }); return tx.addMember(beam({ profile: 'MC12x31X' })); }), plain, 'and a custom channel');
  eq([v((tx) => one(tx, beam({ camber: 20 }))), v((tx) => one(tx, beam({ studs: S1 })))], [10, 10], 'camber, studs');
  for (const p of ['WT8x25', 'MT5x4.5', 'ST10x48', 'MC12x31', 'M8x6.5', 'HP12x53', '8CS2.5x105', '800S162-54', '800T200-54', '8ZS2.25x105', '8ZU1.25x060']) if (P.getProfile(p)) eq(v((tx) => tx.addMember(beam({ profile: p }))), 10, p); else ok(false, 'no ' + p);
  for (const c of [{ kind: 'T', d: 200, bf: 150, tw: 8, tf: 12, r: 0 }, { kind: 'LC', d: 200, bf: 70, c: 20, t: 2.5, ri: 4 }, { kind: 'Z', d: 200, bf: 70, c: 20, lipA: 50, t: 2.5, ri: 4 }]) eq(v((tx) => { tx.addProfile({ name: 'MY-1', ...c }); return tx.addMember(beam({ profile: 'MY-1' })); }), 10, 'a custom ' + c.kind);
  const { m, ids } = make((tx) => one(tx, beam({ profile: 'MC12x31', camber: 20, studs: S1 }))), back = Md.readModel(m.toJSON()); eq([back.warnings, back.state.members[0].camber, back.state.members[0].studs], [[], 20, m.member(ids[0]).studs], 'and opens here with all of it');
  m.change('off', (tx) => { tx.updateMember(ids[0], { camber: 0, studs: null, profile: 'C12x30' }); }); eq(JSON.parse(m.toJSON()).version, plain, 'taken off again: the old version');
  let said = ''; try { Md.readModel({ ...JSON.parse(m.toJSON()), version: Md.VERSION_LAST + 1 }); } catch (e) { said = e.message; } eq(said, t('model.err.newer', { version: Md.VERSION_LAST + 1 }), 'the message an older build gives');
});
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
