#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-a2ifc.mjs — a model written to IFC and read back, and small files as other programs write them: thick bars, holes in
 * angles, bent plates, holes through both faces, cuts, materials, concrete settings, phases, turned openings, ids. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-a2ifc.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rc = await load('rc-detail.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), { exportInSchema } = await load('ifc/export-schema.js');
const api = new W.IfcAPI(); await api.Init();
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

function make(fn) { const m = new Md.Model(Md.emptyState('t')); m.change('x', fn); return m; }
function write(state) {
  const b = build(state), marks = Object.assign(Mk.markParts(b), { footingMark: new Map() });
  b.rc = Rc.rcBuild(state);
  return writeIfc(state, b, marks, Rc.mergeSchedule(Rb.bendingSchedule([]), b.rc), { now: new Date('2026-01-01T00:00:00Z') });
}
const read = (text) => importIfc(W, api, new TextEncoder().encode(text));
const bar = (tx, o = {}) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [3000, 0, 3000], ...o });
const bodies = (state) => build(state).parts.map((p) => [p.profileName, p.frame.u.map((v) => Math.round(v * 1e4) / 1e4 + 0), p.start.map(Math.round), Math.round(p.length)]);
const holes = (p) => p.holes.map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d]).sort((a, b) => String(a).localeCompare(String(b)));
const said = (r, re) => r.report.warnings.filter((w) => re.test(w)).length;

/** A small file as another program writes it: body(g) adds its elements with g.a (one entity) and the helpers. */
function other(body) {
  const L = [], a = (s) => { L.push('#' + (L.length + 1) + '=' + s + ';'); return '#' + L.length; };
  const r = (v) => { const s = String(Number(Number(v).toFixed(9))); return s.includes('.') ? s : s + '.'; };
  let n = 0;
  const id = () => "'" + String(++n).padStart(22, '0') + "'", pt = (p) => a('IFCCARTESIANPOINT((' + p.map(r) + '))'), dir = (p) => a('IFCDIRECTION((' + p.map(r) + '))');
  const ax = (o, z, x) => a(`IFCAXIS2PLACEMENT3D(${pt(o)},${z ? dir(z) : '$'},${x ? dir(x) : '$'})`), lp = (p, ...q) => a(`IFCLOCALPLACEMENT(${p || '$'},${ax(...q)})`);
  const ctx = a(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${ax([0, 0, 0])},$)`);
  a(`IFCPROJECT(${id()},$,'P',$,$,$,$,(${ctx}),${a('IFCUNITASSIGNMENT((' + a('IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)') + '))')})`);
  const pos = a(`IFCAXIS2PLACEMENT2D(${pt([0, 0])},$)`), extrude = (prof, h) => a(`IFCEXTRUDEDAREASOLID(${prof},${ax([0, 0, 0])},${dir([0, 0, 1])},${r(h)})`);
  const rep = (it) => a(`IFCPRODUCTDEFINITIONSHAPE($,$,(${a(`IFCSHAPEREPRESENTATION(${ctx},'Body','SweptSolid',(${it}))`)}))`);
  const rect = (name, x, y) => a(`IFCRECTANGLEPROFILEDEF(.AREA.,'${name}',${pos},${r(x)},${r(y)})`), W12 = () => a(`IFCISHAPEPROFILEDEF(.AREA.,'W12X26',${pos},165.,310.,5.8,9.7,$,$,$)`);
  const place = lp(null, [0, 0, 0], [1, 0, 0], [0, -1, 0]);   // along the model's X, its profile's X across it and Y (the top) downward
  const el = (cls, body) => a(`${cls}(${id()},$,'V',$,$,${place},${rep(body)},'V',$)`);
  const opening = (host, prof, h, ...at) => a(`IFCRELVOIDSELEMENT(${id()},$,$,$,${host},${a(`IFCOPENINGELEMENT(${id()},$,'H',$,$,${lp(place, ...at)},${rep(extrude(prof, h))},'H',$)`)})`);
  const round = (d) => a(`IFCCIRCLEPROFILEDEF(.AREA.,$,${pos},${r(d / 2)})`), plane = (...q) => a(`IFCPLANE(${ax(...q)})`);
  body({ a, r, id, pt, ax, extrude, rect, W12, el, opening, round, plane });
  return ['ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('a','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...L, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
}

console.log('a thick bar with a plate\'s name');
for (const type of ['beam', 'brace']) for (const profile of ['PL20x20', 'PL20x30', 'PL50x100', 'PL10x65']) {
  const m = make((tx) => bar(tx, { type, profile, material: 'A36', rotation: 30, end: [400, 0, 3000] })), r = await read(write(m.state));
  eq(bodies(r.state), bodies(m.state), type + ' ' + profile);
}
{
  const one = async (name, x, y, prof) => (await read(other((g) => g.el('IFCBEAM', g.extrude(prof ? prof(g) : g.rect(name, x, y), 400))))).state;
  eq(bodies(await one('PL20x30', 20, 30)), [['PL20x30', [0, 0, -1], [0, 0, 0], 400]], 'its thickness along the profile\'s X: the plate, turned');
  const wrong = await one('PL20x20', 30, 40), p = build(wrong).parts[0].profile;
  ok(!/^PL/.test(p.name) && p.b === 30 && p.t === 40, 'a plate\'s name on a bar of another size: its own size and another name: ' + p.name);
  const big = build(await one('PL600x600', 600, 600)).parts[0].profile;
  ok(!/^PL/.test(big.name) && big.b === 600 && big.t === 600, 'thicker than a plate can be: ' + big.name);
  const web = build(await one('', 0, 0, (g) => g.rect('X', 1, 1) && g.a(`IFCISHAPEPROFILEDEF(.AREA.,'PL600',${g.a(`IFCAXIS2PLACEMENT2D(${g.pt([0, 0])},$)`)},200.,600.,10.,20.,$,$,$)`))).parts[0].profile;
  ok(web.kind === 'I' && web.d === 600 && !/^PL/.test(web.name), 'a built I-shape with a plate\'s name: ' + web.name);
}

console.log('holes in angles');
{
  const m = make((tx) => { const id = bar(tx, { profile: 'L6x4x1/2', material: 'A36' }); tx.addHole(id, { face: 'web', x: 400, y: 20, d: 22 }); tx.addHole(id, { face: 'bottom', x: 700, y: 10, d: 18 }); });
  eq(holes(build((await read(write(m.state))).state).parts[0]), [['bottom', 700, 10, 18], ['web', 400, 20, 22]], 'where they were, on both legs');
  const c = make((tx) => {
    const col = tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [0, 0, 0], end: [0, 0, 4000] }), b = bar(tx, { start: [0, 0, 3000], end: [4000, 0, 3000] });
    tx.addConnection({ type: 'clipangle', beam: b, end: 'start', column: col, params: {} });
  });
  const angles = (s) => build(s).parts.filter((p) => p.profile.kind === 'L').map((p) => [p.start.map(Math.round), holes(p)]).sort((a, b) => String(a).localeCompare(String(b)));
  const want = angles(c.state);
  ok(want.length === 2 && want.every((x) => x[1].length > 2), 'connection angles with holes');
  eq(angles((await read(write(c.state))).state), want, 'connection angles');
}

console.log('bent plates and flat ones');
{
  const plate = (o) => make((tx) => tx.addMember({ type: 'plate', material: 'A36', position: 'middle', start: [0, 0, 0], end: [600, 0, 0], ...o }));
  for (const [profile, bends] of [['PL10x100', [{ at: 300, angle: 90 }]], ['PL10x80', [{ at: 300, angle: -60 }]], ['PL10x40', [{ at: 200, angle: 90, r: 5 }, { at: 400, angle: 90, r: 5 }]], ['PL10x250', [{ at: 300, angle: 90 }]]]) {
    const r = await read(write(plate({ profile, bends }).state));
    eq([r.state.members.length, r.report.notConverted.map((x) => [x.n, /cross-section/.test(x.why)])], [0, [[1, true]]], 'a bent ' + profile + ' is left out and said');
  }
  const flat = { L: [[0, 0], [300, 0], [300, 60], [60, 60], [60, 300], [0, 300]], wedge: [[0, 0], [300, 0], [300, 5], [0, 40]], notched: [[0, 0], [200, 0], [200, 60], [120, 60], [120, 30], [80, 30], [80, 60], [0, 60]] };
  for (const [k, pts] of Object.entries(flat)) for (const t of [10, 25]) {
    const text = other((g) => g.el('IFCPLATE', g.extrude(g.a(`IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,'P',${g.a('IFCPOLYLINE((' + [...pts, pts[0]].map((p) => g.pt(p)) + '))')})`), t))), r = await read(text);
    ok(r.state.members.length === 1 && r.state.members[0].profile.startsWith('PL' + t + 'x'), `a flat plate ${k}, ${t} thick`);
  }
}

console.log('one opening through both faces');
{
  const hole = async (prof, v0, len, d = 22) => (await read(other((g) => { const b = g.el('IFCBEAM', g.extrude(prof(g), 3000)); g.opening(b, g.round(d), len, [30, v0, 500], [0, 1, 0], [0, 0, 1]); }))), at = (r) => holes(build(r.state).parts[0]);
  const tube = (g) => g.a(`IFCRECTANGLEHOLLOWPROFILEDEF(.AREA.,'HSS6X4X1/4',${g.a(`IFCAXIS2PLACEMENT2D(${g.pt([0, 0])},$)`)},101.6,152.4,5.9,$,$)`), I = (g) => g.W12();
  for (const [k, p, h] of [['tube', tube, 152.4], ['I-shape', I, 310]]) {
    eq(at(await hole(p, -h / 2 - 20, h + 40)).map((x) => [x[0], x[1], Math.abs(x[2])]), [['bottom', 500, 30], ['top', 500, 30]], k + ': through both');
    eq(at(await hole(p, h / 2 - 20, 40)).map((x) => x[0]), ['top'], k + ': the top alone');
    eq(at(await hole(p, -h / 2 - 20, 40)).map((x) => x[0]), ['bottom'], k + ': the bottom alone');
  }
}

console.log('a cut that is understood and one that is not');
{
  const cut = async (list) => read(other((g) => {
    let e = g.extrude(g.W12(), 3000);
    const slant = () => g.a(`IFCHALFSPACESOLID(${g.plane([0, 0, 2900], [0, 0.5, 0.866025404], [1, 0, 0])},.F.)`);
    const notch = () => g.a(`IFCPOLYGONALBOUNDEDHALFSPACE(${g.plane([0, 0, 600], [0, 0, 1], [1, 0, 0])},.T.,${g.ax([0, 0, 0])},${g.a('IFCPOLYLINE((' + [[-200, -200], [200, -200], [200, 0], [-200, 0], [-200, -200]].map((p) => g.pt(p)) + '))')})`);
    for (const k of list) e = g.a(`IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,${e},${k === 'slant' ? slant() : notch()})`);
    g.el('IFCBEAM', e);
  }));
  const n = (r) => [r.state.members[0].cuts.length, said(r, /clipped ends/)];
  eq(n(await cut(['slant'])), [1, 0], 'the slant alone comes in');
  eq(n(await cut(['notch'])), [0, 1], 'the notch alone is said');
  eq(n(await cut(['slant', 'notch'])), [1, 1], 'both: the slant comes in, the notch is said');
  eq(n(await cut(['notch', 'slant'])), [1, 1], 'in the other order too');
}

console.log('materials');
{
  const mat = async (own, typed) => read(other((g) => {
    const b = g.el('IFCBEAM', g.extrude(g.W12(), 3000)), give = (x, name) => g.a(`IFCRELASSOCIATESMATERIAL(${g.id()},$,$,$,(${x}),${g.a(`IFCMATERIAL('${name}',$,$)`)})`);
    if (typed) { const ty = g.a(`IFCBEAMTYPE(${g.id()},$,'W12X26',$,$,$,$,$,$,.BEAM.)`); g.a(`IFCRELDEFINESBYTYPE(${g.id()},$,$,$,(${b}),${ty})`); give(ty, typed); }
    if (own) give(b, own);
  }));
  const n = (r) => [r.state.members[0].material, said(r, /no material/)];
  eq(n(await mat('S275', null)), ['S275', 0], 'its own');
  eq(n(await mat(null, 'S355')), ['S355', 0], 'its type\'s');
  eq(n(await mat('S275', 'S355')), ['S275', 0], 'its own before its type\'s');
  eq(n(await mat(null, null)), ['A992', 1], 'none: the usual one, and the report says so');
}

console.log('concrete settings and phases');
{
  const m = make((tx) => {
    tx.setRcSettings({ code: 'ec2', fc: 40, fy: 500, stock: 6000 });
    tx.addRc({ kind: 'column', x: 0, y: 5000, z0: 0, z1: 3000, w: 400, d: 600 });
    tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [8000, 0, 3000], w: 300, h: 500 });
    bar(tx, { phase: 4 }); bar(tx, { start: [0, 900, 0], end: [900, 900, 0] });
  });
  const text = write(m.state), r = await read(text), laps = (s) => Rc.rcBuild(s).items.map((i) => [i.res.laps.map((l) => [l.role, l.req, l.provided]), i.res.groups.map((g) => [g.count, g.length])]);
  eq(r.state.rc.settings, m.state.rc.settings, 'the settings come back');
  eq(laps(r.state), laps(m.state), 'and the bars and laps with them');
  eq(said(r, /design settings/), 0, 'nothing to say');
  eq(r.state.members.map((x) => x.phase), [4, 1], 'each part in its phase');
  const old = text.replace(/,"settings":\{[^}]*\}/g, ''), q = await read(old);
  ok(old !== text && q.state.rc.elements.length === 2 && q.state.rc.settings.code === 'aci', 'a file without them still comes in');
  eq(q.report.warnings.filter((w) => /design settings/.test(w)).map((w) => /^2 .*ACI 318.* 28 MPa.* 420 MPa/.test(w)), [true], 'and the report says what was used');
  eq(said(await read(text.replace(/("settings":\{"code":"ec2","fc":)40/, '$125')), /^1 .*design settings/), 1, 'elements with different settings: said');
}

console.log('a rectangular opening at an angle');
{
  const open = async (deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return read(other((g) => { const b = g.el('IFCBEAM', g.extrude(g.W12(), 3000)); g.opening(b, g.rect('r', 400, 100), 300, [-150, 155, 0], [1, 0, 0], [0, -s, c]); })); };
  const square = await open(0), turned = await open(30);
  eq(square.state.members[0].cuts.map((c) => [c.kind, c.end, c.side, c.length, c.depth]), [['cope', 'start', 'top', 200, 50]], 'square: a cope');
  eq([turned.state.members[0].cuts.length, turned.report.notConverted.map((x) => /at an angle/.test(x.why))], [0, [true]], 'at 30 degrees: left out and said');
}

console.log('the file itself');
{
  const m = make((tx) => {
    for (const y of [0, 5000]) { const col = tx.addMember({ type: 'column', profile: 'W12x50', material: 'A992', start: [0, y, 0], end: [0, y, 4000] }), b = bar(tx, { start: [0, y, 3000], end: [4000, y, 3000] }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: col, params: {} }); }
    const p = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', position: 'middle', start: [0, 9000, 0], end: [300, 9000, 0] }); tx.addHole(p, { face: 'plate', x: 100, y: 0, d: 22, slot: { run: 30, a: 0 } });
  });
  const ids = (s) => [...write(s).matchAll(/IFCMECHANICALFASTENER\('([^']+)'/g)].map((x) => x[1]), before = ids(m.state);
  ok(new Set(before).size === before.length && before.length > 4, 'every bolt its own id');
  m.change('x', (tx) => tx.removeConnections([m.state.connections[0].id]));
  const after = ids(m.state);
  ok(after.length === before.length / 2 && after.every((x) => before.includes(x)), 'the bolts of a connection keep their ids when another one goes');
  const text = write(m.state), lists = (s) => s.split('\n').filter((l) => /IFCCARTESIANPOINTLIST/.test(l));
  ok(lists(text).length > 0 && lists(text).every((l) => !l.includes('$')), 'IFC4: a point list has its points alone');
  const v = await exportInSchema(text);
  ok(v.converted && !v.errors && lists(v.text).every((l) => /,\$\);$/.test(l)), 'IFC 4.3: with its place for tags');
  eq(holes(build((await read(v.text)).state).parts.find((p) => p.profileName === 'PL10x100')), [['plate', 100, 0, 22]], 'and it is read back');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
