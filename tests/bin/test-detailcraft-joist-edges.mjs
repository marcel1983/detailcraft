#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-joist-edges.mjs: buildings with joists at the ends of what they take (steep roofs, short panels, deep columns, shallow joists), and a bought joist in the lists, the exports, the
 * lifts and the edits by hand.   node tests/bin/test-detailcraft-joist-edges.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, VERSION_JOISTS } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { checkPortal } = await load('portal-check.js'), { readJoist, joistLines, cleanJoist } = await load('joist-shape.js'), { markParts } = await load('marks.js'), { piecesFromMarks } = await load('nest.js'), { constructability } = await load('constructability.js');
const [{ phaseReport }, { kissFile }, { outItems }, { olderModel }, { transformRefs, mirrorXf }, { picks }, { splitMembers }, { frameSheet }, { boltLimits }] = await Promise.all(['report.js', 'kiss.js', 'xch-out.js', 'older-copy.js', 'transform.js', 'erection.js', 'edit-members.js', 'gen-frame-sheet.js', 'bolt-limits.js'].map(load));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const base = { kind: 'portal', build: 'joist', roof: 'gable', spans: '12000', bays: '2x6000', girt: '8CS2.5x070', girts: '1500 2x1500' }, put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr, ...more })), J = (m) => JSON.stringify({ ...m.state, seq: 0 });
/** The same text, with numbers no farther apart than the rounding of a weld's place. */
const same = (a, b) => { const N = /-?\d+\.\d+/g, x = a.match(N) || [], y = b.match(N) || []; return a.replace(N, '#') === b.replace(N, '#') && x.every((v, i) => Math.abs(v - y[i]) <= 0.002); };
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, codes = (rec) => said(rec).problems.map((q) => q.code), refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' is told: ' + codes(rec)), tells = (rec, code, yes = true) => ok(codes(rec).includes(code) === yes, code + (yes ? ' is told: ' : ' is not told: ') + codes(rec)), keyed = (r, k) => r.members.filter((q) => k.test(q.key || ''));
const LH = { jname: '28LH08', raf: 'W18x97', jtop: 'L3x3x1/4', jbot: 'L3x3x1/4' }, X = { jrun: 'across', spans: '2x9000' };

const ONE = { roof: 'mono', spans: '9000', bays: '6000' }, A3 = { jtop: 'L3x3x1/4', jbot: 'L3x3x1/4' }, W10 = { raf: 'W18x97', col: 'W10x49', jname: '24K6' };
const EDGES = {
  'steep, the joist moves to its plate': { ...ONE, ...W10, slope: 25 }, 'steep, a deep beam': { ...ONE, raf: 'W24x76', col: 'W8x31', jname: '30K9', slope: 20 }, 'steep, the ridge over a column, struts': { spans: '2x9000', bays: '6000', slope: 35, strut: 'W8x18' }, 'steep, deep joists at the ridge': { bays: '6000', slope: 35, raf: 'W24x76', jname: '30K9' },
  'no plates, a moment frame': { ...ONE, jname: '24K6', wm: '1', jstab: false, jbr: 0 }, 'no plates, deep joists, struts': { ...ONE, ...A3, jname: '28LH08', strut: 'W8x18', jstab: false }, 'a cap plate that goes down with the slope': { ...ONE, raf: 'W18x97', jname: '10K1', slope: 15, wm: '1' }, 'short panels': { ...ONE, jp: 250 }, 'a shallow beam, spliced': { ...ONE, slope: 5, spans: '2x9000', raf: 'W10x33' },
  'across, the plate is the stiffener': { ...X, raf: 'W24x76', bays: '6000' }, 'across, a shallow joist': { ...X, ...ONE, jname: '12K1', slope: 10 }, 'across, a deep column': { ...X, ...ONE, slope: 5, col: 'W24x76', base: false }, 'across, short panels': { ...X, ...ONE, jp: 400 }, 'across, a shallow beam, spliced': { ...X, ...ONE, bays: '4x5000', raf: 'W10x33' }, 'across, no plates': { ...X, ...ONE, jname: '24K6', wm: '1', jstab: false },
};
for (const [name, rec] of Object.entries(EDGES)) {
  const m = new Model(starterState()); try { put(m, rec); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!b.problems.length, name + ': sound: ' + b.problems.map((q) => q.text).slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 200));
  const plates = m.state.members.filter((q) => /\.t\ds?$/.test(q.gen || '')), held = new Set(m.state.welds.flatMap((w) => w.on)); ok(rec.jstab === false ? !plates.length : plates.length >= 4 && plates.every((q) => held.has(q.id)), name + ': each plate at a column is welded');
  // a plate that is attached to a column is not compared with it: apart from it, it must not run into it either
  const s = structuredClone(m.state), ids = new Set(plates.map((q) => q.id)); for (const q of s.members) if (ids.has(q.id)) delete q.attach; s.welds = s.welds.filter((w) => !w.on.some((id) => ids.has(id))); const hid = clashCheck(s, build(s)).clashes; ok(!hid.length, name + ': nor hidden ones: ' + JSON.stringify(hid[0] || '').slice(0, 200));
}
refused({ ...X, jp: 2000, bays: '6000', ...ONE, jrun: 'across' }, 'joist-bridges'); tells({ ...X, slope: 30 }, 'joist-seat-steep', false); ok(!said({ ...X, slope: 35 }).problems.some((q) => q.hard), 'a K joist across beams at 35 in 100 has the deeper seat it takes there'); refused({ ...X, bays: '6000 900 6000' }, 'joist-bay'); tells({ ...ONE, ...W10, slope: 25 }, 'joist-shift'); tells({ ...ONE, slope: 5 }, 'joist-shift', false);
tells({ bays: '19500', ...A3, jname: '32LH08', raf: 'W18x97' }, 'joist-bridge-all'); tells({ ...X, bays: '4x6000', jsp: 0 }, 'joist-beam-long-across');
{ // the places on the sheet, and the seats at a ridge over a column
  const rows = said({}).stats.layout.rows, [a, b] = [0, 1].map((q) => rows.filter((r) => r.q === q).map((r) => r.s)); ok(a.length > 3 && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.1), 'both slopes are measured from their lower end: ' + a + ' | ' + b);
  const r = said({ spans: '2x9000', bays: '6000', jfix: 'weld' }), xs = new Map(r.members.filter((q) => q.joist).map((q) => [q.key, q.start[0]])), seats = r.conns.map((c) => c.body || c).filter((c) => c.type === 'joistseat' && Math.abs(xs.get(c.joist.slice(1)) - 9000) < 700); ok(seats.length === 4 && seats.every((c) => c.params.jsJoin === 0), 'the joists beside a ridge over a column are bolted: ' + seats.length);
  const wide = said({ can: 2000, bays: '6000' }), edge = Math.min(...wide.stats.layout.rows.map((q) => q.x)); ok(edge < -1500, 'a canopy has a joist near its edge: ' + edge);
}
{ // a bought joist in the lists and the files
  const m = new Model(starterState()); put(m, { bays: '2x6000' }); const b = build(m.state), marks = markParts(b), js = m.state.members.filter((q) => q.joist), kg = b.parts.reduce((a, p) => a + p.weight, 0), rows = marks.parts.filter((q) => q.profile === '18K4');
  near(marks.parts.reduce((a, q) => a + q.count * q.unitWeight, 0), kg, 1, 'the marks weigh what is built'); ok(rows.length === 2 && rows.reduce((a, q) => a + q.count, 0) === js.length, 'those at the columns, with a longer bottom chord, are another mark: ' + rows.map((q) => q.count));
  const rep = phaseReport(m.state, b, marks, null).phases[0], line = rep.rows.filter((q) => q.profile === '18K4'); ok(line.reduce((a, q) => a + q.count, 0) === js.length, 'the report by phase counts each once'); near(rep.totals.weight, kg, 1, 'and its weight is right'); ok(rep.totals.net <= rep.totals.weight + 0.1, 'net no more than gross');
  const id = rows[0].mark, D = String(kissFile(m.state, b, marks, {}).text || kissFile(m.state, b, marks, {})).split('\n').filter((l) => l.startsWith('D,') && l.split(',')[4] === id); ok(D.length === 1, 'one line of a KISS file: ' + D.length);
  const out = outItems(b, marks); ok(out.items.filter((q) => q.mark === id).length === rows[0].count && out.left.joists.length === js.length, 'one member of an exchange file each, and what stays behind is said'); ok(tr('xch.left.joists', { n: 2, list: 'b2' }) !== 'xch.left.joists', 'in words');
  const why = olderModel(m, { built: b, marks }).why; ok(/joist/i.test(why || ''), 'no copy for 0.10: ' + why);
  const lift = picks(m.state, b, marks).find((q) => q.id === js[1].id), own = b.parts.filter((p) => p.id === js[1].id || p.within === js[1].id).filter((p) => p.profile.kind !== 'PL'), sum = own.reduce((a, p) => a + p.profile.mass * p.length, 0), z = own.reduce((a, p) => a + p.profile.mass * p.length * (p.start[2] + p.end[2]) / 2, 0) / sum; near(lift.cg[2], z, 12, 'its middle is that of its steel');
}
{ // changed by hand
  const m = new Model(starterState()); put(m, { bays: '6000' }); const j = m.state.members.filter((q) => q.joist)[2], id = j.id, J0 = { ...j.joist }; m.change('free', (tx) => { tx.removeConnections(m.state.connections.filter((c) => c.joist === id).map((c) => c.id)); tx.removeWelds(m.state.welds.filter((w) => w.on.some((q) => q.split('.')[0] === id)).map((w) => w.id)); });
  const len = Math.abs(j.end[1] - j.start[1]), n = m.state.members.length; let r = null, no = ''; try { m.change('split', (tx) => { r = splitMembers(tx, [id], { kind: 'equal', n: 2 }); return r; }); } catch (e) { no = e.message; } ok(m.state.members.length === n, 'it is not split: ' + (no || JSON.stringify(r).slice(0, 80)));
  const at = (d) => m.change('len', (tx) => tx.updateMember(id, { end: [j.start[0], j.start[1] + len + d, j.start[2]] })), now = () => m.state.members.find((q) => q.id === id).joist; at(-1000); near(now().s1, J0.s1 - 1000, 0.01, 'shorter: its web ends as far from its end'); near(now().b1, J0.b1 - 1000, 0.01, 'and its bottom chord'); ok(now().s0 === J0.s0, 'the other end stays'); m.undo(); near(now().s1, J0.s1, 0.01, 'undone');
  let bad = ''; try { m.change('x', (tx) => tx.updateMember(id, { joist: { ...J0, s1: 80000, b1: 80000 } })); } catch (e) { bad = e.message; } ok(bad && now().s1 === J0.s1, 'one longer than itself is refused'); const f = JSON.parse(m.toJSON()); f.members.find((q) => q.id === id).joist.s1 = 80000; const t = new Model(starterState()); const w = t.load(JSON.stringify(f)); ok(!t.state.members.some((q) => q.joist?.s1 > 7000), 'nor does a file bring one'); void w;
  m.change('type', (tx) => tx.updateMember(id, { type: 'brace' })); const back = new Model(starterState()); back.load(m.toJSON()); ok(!now() && JSON.stringify(back.state.members) === JSON.stringify(m.state.members), 'as a brace it is two angles, before and after it is saved');
}
{ // a joist changed by hand stays whole when the form makes the others in the shop
  const m = new Model(starterState()), r = put(m, { bays: '6000', jkg: 11 }), id = m.state.members.filter((q) => q.joist)[2].id; m.change('kg', (tx) => tx.updateMember(id, { joist: { ...m.state.members.find((q) => q.id === id).joist, kg: 20 } })); put(m, { bays: '6000', jby: 'shop', jd: 457.2 }, { id: r.id, keep: true });
  ok(m.state.members.find((q) => q.id === id)?.joist?.kg === 20 && !m.state.members.some((q) => q.attach === id), 'no bars of the form in it'); ok(!build(m.state).problems.filter((q) => q.hard).length, 'and all is sound: ' + build(m.state).problems.map((q) => q.text)[0]);
  put(m, { bays: '6000', jby: 'shop', jd: 450 }, { id: r.id, keep: true }); ok(build(m.state).problems.some((q) => /do not touch/.test(q.text)), 'where the others are less deep, the bridging no longer reaches its bottom chord, and that is told');
}
for (const [name, rec] of Object.entries({ bought: {}, 'of the shop': { jby: 'shop' }, across: X })) {   // a mirror image
  const m = new Model(starterState()); put(m, { bays: '6000', ...rec }); const n = m.state.welds.length; m.change('mirror', (tx) => transformRefs(tx, tx.s, m.state.members.map((q) => ({ kind: 'member', id: q.id })), mirrorXf([0, 1000], [1000, 1000]))); const b = build(m.state); ok(!b.problems.length && m.state.welds.length === n, name + ': mirrored, its welds go with it: ' + b.problems.length + ' ' + (b.problems[0]?.text || ''));
}
{ // room for the torch where an end is cut on a slope: at the plate, not where the end would be if it were square
  for (const rec of [{ build: 'rolled' }, {}, { ends: 'both' }]) { const m = new Model(starterState()); put(m, { spans: '2x9000', bays: '6000', col: 'W14x48', icol: 'W14x48', raf: 'W14x38', purlin: '8CS2.5x070', ...rec }); const l = constructability(m.state, build(m.state)).filter((q) => q.code === 'cons.weldaccess'); ok(!l.length, JSON.stringify(rec) + ': no weld out of reach: ' + l.length + ' ' + JSON.stringify(l[0]?.msg || '').slice(0, 200)); }
}
{ // the spacing rule of bolts holds for a cap plate too, but for the gap over its column
  const at = (p) => { const m = new Model(starterState()); m.change('c', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W8x31', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000], rotation: 0, position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W16x40', material: 'A992', start: [-3000, 0, 5000], end: [4000, 0, 5000], rotation: 0, position: 'top' }); tx.addConnection({ type: 'capplate', column: c, beam: b, params: p }); }); return boltLimits(m.state, build(m.state)).filter((q) => /apart/.test(q.text)).length; };
  ok(!at({}), 'as it begins: nothing'); ok(at({ cpRows: 2, pitch: 400, cpL: 1200 }) > 0, 'rows too far apart are told'); ok(at({ cpS: 500, cpL: 600 }) > 0, 'and a gap wider than the column asks');
}
{ // the torch under a cap plate on a slope: what stands beside the low side of the weld is found as well, and the column is not in its own way
  const { CAPPLATE_DEFAULTS } = await load('conn-capplate.js'), { constructability } = await load('constructability.js');
  const trial = (deg, profile, side) => {
    const m = new Model(starterState()), k = Math.tan(deg * Math.PI / 180); let col, id;
    m.change('b', (tx) => { tx.removeMembers(tx.s.members.map((q) => q.id)); col = tx.addMember({ type: 'column', profile, material: 'A992', start: [0, 0, 0], end: [0, 0, 4000], rotation: 0, position: 'middle' }); const beam = tx.addMember({ type: 'beam', profile: 'W18x97', material: 'A992', start: [-3000, 0, 4000 - 3000 * k], end: [3000, 0, 4000 + 3000 * k], rotation: 0, position: 'middle' }); tx.addConnection({ type: 'capplate', column: col, beam, params: { ...CAPPLATE_DEFAULTS, cpS: 900, cpL: 1000, cpW: 300, cpStiff: 0 } }); });
    if (side) { const b = build(m.state), cap = b.parts.find((p) => p.conn), x = side * (b.byId.get(col).profile.depth / 2 + 15), z = (cap.start[2] + cap.end[2]) / 2 + (side > 0 ? x : x - 10) * k - 10 / Math.cos(deg * Math.PI / 180) - 51; m.change('o', (tx) => { id = tx.addMember({ type: 'beam', profile: 'PL100x10', material: 'A36', start: [x + side * 5, -120, z], end: [x + side * 5, 120, z], rotation: 0, position: 'middle' }); }); }
    return constructability(m.state, build(m.state), { rules: ['weldaccess'] }).map((q) => (q.msg.vars.part === id ? 'plate' : q.msg.vars.part));
  };
  for (const deg of [0, 10, 20]) for (const side of [-1, 1]) ok(trial(deg, 'W14x48', side).includes('plate'), `${deg} degrees, a plate beside the ${side < 0 ? 'low' : 'high'} flange is in the torch's way`);
  for (const [deg, p] of [[10, 'W14x48'], [20, 'W8x31'], [30, 'W14x48']]) ok(!trial(deg, p).length, `${deg} degrees, ${p} with nothing near: ` + trial(deg, p));
}
{ // the seat angles of a bought joist are looked at as any others: a hole too near an edge is told
  const { JOISTSEAT_DEFAULTS } = await load('conn-joistseat.js'), J = { name: '18K4', bot: 'L2x2x3/16', d: 457.2, w: 16, p: 600, s0: 100, s1: 5900, b0: 300, b1: 5700 };
  const told = (joist, jsG) => { const m = new Model(starterState()); m.change('a', (tx) => { tx.removeMembers(tx.s.members.map((q) => q.id)); const support = tx.addMember({ type: 'beam', profile: 'W18x97', material: 'A992', start: [3000, -2000, 2880], end: [3000, 2000, 2880], rotation: 0, position: 'top' }), id = tx.addMember({ type: 'beam', profile: '2L2x2x3/16x1/2', material: 'A36', start: [0, 0, 2918], end: [6000, 0, 2918], rotation: 180, position: 'middle', ...(joist ? { joist: J } : {}) }); tx.addConnection({ type: 'joistseat', joist: id, support, params: { ...JOISTSEAT_DEFAULTS, jsJoin: 0, jsX: 30, jsG } }); }); return build(m.state).problems.filter((q) => /J3\.4/.test(q.text)).length; };
  ok(told(true, 40) > 0 && told(true, 40) === told(false, 40), `bought or not: ${told(true, 40)}, ${told(false, 40)}`);
}
{ // the form shows what counts, and the sheet tells each slope its own rows
  const { FORMS } = await load('gen-form.js'), { cleanRec: clean } = await load('gen-kinds.js'), shown = (rec, key) => { const r = clean({ ...base, ...X, ...rec }); return FORMS.portal.some((g) => (!g.when || g.when(r)) && g.fields.some(([k, , o]) => k === key && (!o.when || o.when(r)))); };
  ok(shown({ clip: 'weld', hold: 'weld' }, 'cb') && !shown({ clip: 'weld', hold: 'weld', jbr: 0, jbk: 'own' }, 'cb'), 'the bolts of the bridging can be chosen'); ok(shown({ run: 'lap' }, 'pgap'), 'and the gap between two joists'); ok(!shown({ ...ONE, jrun: 'along' }, 'tp') && shown({ jrun: 'along' }, 'tp'), 'no end plates where there is no ridge');
  const { bridgeWords } = await load('gen-frame-sheet.js'), words = (rec) => bridgeWords(said(rec).stats.layout, (b) => String(b + 1)), uneven = { spans: '6000 14000', bays: '6000', col: 'W10x33', mid: 'W14x311', raf: 'W18x97', jp: 250 }, L = said(uneven).stats.layout.bridged, W = words(uneven);
  ok(L[0].rows.find((r) => r.kind === 'level').s !== L[1].rows.find((r) => r.kind === 'level').s && W.length === 3 && /slope 1/.test(W[1]) && /slope 2/.test(W[2]), 'slopes with rows in other places are told one by one: ' + W); ok(!words({ bays: '2x6000' }).some((w) => /slope|frames/.test(w)), 'and once where they are the same');
}
console.log(`joist-edges: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
