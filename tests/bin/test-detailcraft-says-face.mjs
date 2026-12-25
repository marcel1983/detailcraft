#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-face.mjs: the faces of the columns by letter and which way face A looks (column-faces.js, the word 'face' of sheet-says.js). Columns made up as steel first, with a plate on
 * a flange whose side is known, then drawn from the foot or from the head, turned, mirrored and stood on their heads. Which side each view shows is read from the lines of the sheet itself.
 *   node tests/bin/test-detailcraft-says-face.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), F = await load('column-faces.js'), { rotationFor, worldCorners } = await load('plate.js'), { toWorld, dot, cross, sub } = await load('geom.js');
const { planIssue, sheetStatus } = await load('issues.js'), { textWidth } = await load('pdf.js'), Tr = await load('transform.js'), Says = await load('sheet-says.js'), Live = await load('live.js'), { olderModel } = await load('older-copy.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
const FACE = { sheetGen: 2, says: ['face'] }, put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, model = (fn, setup = FACE) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; };
const RAD = Math.PI / 180, unit = (d) => d.map((v) => v / Math.hypot(...d)), near = (a, b) => dot(a, b) > 0.9999, H = 5000, DEPTH = 310;

/** One column of steel: a plate stands out on the flange that looks toward `f`, 1500 over its foot, and one on the web to the left of it seen from above, 2200 over the foot. `up` -1: it stands on its head; mirror: the second plate to the right. Drawn from the foot or from the head, its section as it lies or half round. */
function column(tx, { f = [1, 0, 0], at = [0, 0, 0], back = false, over = false, up = 1, mirror = false, two = true, web = true, profile = 'W12x50', slope = [0, 0, 1] }) {
  const z = unit(slope).map((v) => v * up), F0 = f.map((v, i) => v - dot(f, z) * z[i]), a = unit(F0), b = cross(z, a).map((v) => (mirror ? -v : v)), P = (s, p = 0, q = 0) => at.map((v, i) => v + (up < 0 ? -H * z[i] : 0) + s * z[i] + p * a[i] + q * b[i]);
  const e = back ? [P(H), P(0)] : [P(0), P(H)], id = tx.addMember({ type: 'column', profile, position: 'middle', start: e[0], end: e[1], rotation: 0 });
  // its flange looks toward f: the turn that does it
  const rot = rotationFor(...e, over ? b.map((v) => -v) : b); tx.updateMember(id, { rotation: 0 }); const flange = [rot, rot + 90].find((r) => { tx.updateMember(id, { rotation: ((r % 360) + 360) % 360 }); const p = build(tx.s).byId.get(id); return Math.abs(dot(p.frame.v, a)) > 0.999; }); ok(flange !== undefined, 'the flange toward f');
  const tab = (s, c, n) => { const q = [P(s - 50, ...c), P(s + 50, ...c)]; tx.addMember({ type: 'plate', profile: 'PL10x90', start: q[0], end: q[1], position: 'middle', rotation: rotationFor(...q, n), attach: id, weld: 6 }); };
  if (two) tab(1500, [155 + 45, 0], b); if (web) tab(2200, [0, 4.7 + 45], a); return { id, a, b, foot: P(0), z };
}
/** What the sheet of a mark shows, from its own lines: face A's side as ±1 of the flange with the plate, whether the foot is at its left, and the letters at its views. */
function shown(m, mark, o) {
  const s = set(m, o).find((q) => q.id === 'assembly:' + mark), v = s.views.find((q) => q.id === 'front' || q.id === 'stack:F'), back = ([x, y]) => [(x - v.ax) / v.bx, (y - v.ay) / v.by];
  const pts = s.items.filter((q) => q.k === 'path' && q.pts.length > 2).map((q) => q.pts.map(back)).filter((l) => l.every(([x, y]) => Math.abs(y) > 130 && Math.abs(y) < 260 && x > 1000 && x < 4000)); if (!pts.length) return null;
  const c = pts[0].reduce((a, q) => [a[0] + q[0] / pts[0].length, a[1] + q[1] / pts[0].length], [0, 0]), letter = (re) => words(s).map((w) => re.exec(w)).filter(Boolean).map((w) => w[1])[0]; return { side: Math.sign(c[1]), foot: c[0] < H / 2 ? 'left' : 'right', front: letter(/^(?:Front view|WEB VIEW).*FACE ([A-D])$/), top: letter(/^(?:Top view|FRONT VIEW).*FACE ([A-D])(?:  \(.*)?$/), s };
}
const WAYS = [[false, false], [true, false], [false, true], [true, true]];
/** All of one mark: face A is the same steel in each, by where its plate really is; the letters of the sheet are the ones its own lines say. */
function same(m, list, what, o = {}) {
  const x = look(m), rows = [...new Set(list.map((k) => x.marks.assemblies.find((r) => r.ids.includes(k.id))))]; eq(rows.length, 1, what + ': one mark'); const row = rows[0], q = F.columnFaces(x, row), v = shown(m, row.mark, o); if (!q || !v) { ok(false, what + ': no faces or no plate on the sheet'); return null; }
  eq([v.top, v.foot], ['A', q.left ? 'left' : 'right'], what + ': the view from above is A; where the foot is');
  // the front view, its own right, up and toward the viewer, in the building: up is where A looks, right goes to the head or to the foot
  const k = list.find((p) => p.id === row.ids[0]), A = k.a.map((w) => w * v.side), head = k.z, right = head.map((w) => (v.foot === 'left' ? w : -w)), out = cross(right, A), left = cross(head, A); eq(v.front, near(out, left) ? 'B' : near(out, left.map((w) => -w)) ? 'D' : '?', what + ': the letter of the front view, counterclockwise from A seen from the head');
  for (const [i, c] of list.entries()) { const e = q.of.get(c.id), want = c.a.map((w) => w * v.side); ok(e.ways?.length === 1 && near(e.ways[0], want), what + ', piece ' + i + ': face A looks ' + JSON.stringify(e) + ' not ' + JSON.stringify(want)); }
  return { x, row, q, v };
}
// ---- 1. the same column however it was drawn, turned every way, the first drawn from either end ----
const TURNS = [0, 90, 180, 270, 37, 211.5, 300];
for (const o of [{ paper: 'A1' }, { paper: 'A3', layout: 'stacked' }]) for (const lead of [0, 1, 2, 3]) {
  const list = [], m = model((tx) => { let n = 0; for (const a of TURNS) for (let w = 0; w < 4; w++) { const [back, over] = WAYS[(w + lead) % 4]; list.push(column(tx, { f: [Math.cos(a * RAD), Math.sin(a * RAD), 0], at: [2000 * n++, 0, 0], back, over })); } }), r = same(m, list, 'first drawn way ' + lead + (o.layout ? ', stacked' : ''), o); if (!r) continue;
  eq(r.q.left, !WAYS[lead][0], 'the foot is at the left when the first was drawn from it');
}
// mirrored: another mark; its image tells true too. Moved and turned by the tools of the program; stood on their heads; leaning
{
  const both = (mirror) => { const l = []; const m = model((tx) => { for (const [i, a] of TURNS.entries()) l.push(column(tx, { f: [Math.cos(a * RAD), Math.sin(a * RAD), 0], at: [2000 * i, 0, 0], mirror, back: i % 2 > 0 })); }); return { m, l }; };
  same(both(true).m, both(true).l, 'the other hand'); const hands = model((tx) => { column(tx, {}); column(tx, { at: [3000, 0, 0], mirror: true }); }); eq(look(hands).marks.assemblies.filter((r) => /^C/.test(r.mark)).map((r) => r.count), [1, 1], 'left and right hand are two marks');
  for (const [how, xf] of [['mirrored in a grid line', Tr.mirrorXf([0, 0], [0, 1000])], ['mirrored aslant', Tr.mirrorXf([0, 0], [700, 400])], ['turned by 25°', Tr.rotateXf([0, 0, 0], 25)]]) { const { m, l } = both(false), refs = m.state.members.map((k) => ({ kind: 'member', id: k.id })); m.change('t', (tx) => Tr.transformRefs(tx, tx.s, refs, xf)); same(m, l.map((k) => ({ ...k, a: Tr.applyDir(xf, k.a) })), how); }
  const heads = (lead) => { const l = []; const m = model((tx) => { for (const [i, up] of [1, -1, -1, 1, -1].entries()) l.push(column(tx, { up: lead * up, f: unit([Math.cos(i), Math.sin(i), 0]), at: [2000 * i, 0, 0], back: i % 2 > 0 })); }); return { m, l }; };
  same(heads(1).m, heads(1).l, 'some on their heads'); const lean = [], lm = model((tx) => { for (const [i, s] of [[0, 0, 1], [0.1, 0, 1], [0, -0.3, 1], [0.2, 0.2, 1]].entries()) lean.push(column(tx, { slope: s, f: [0, 1, 0], at: [3000 * i, 0, 0], back: i > 1 })); }); same(lm, lean, 'leaning');
}
// ---- 2. figures by hand ----
{
  const says = (o, more = []) => { const m = model((tx) => { column(tx, o); for (const q of more) column(tx, q); }), x = look(m); return F.faceNotes(x, x.marks.assemblies.find((r) => /^C/.test(r.mark))); }, looks = (o) => says(o)[1], v = (() => { const m = model((tx) => column(tx, {})); return shown(m, 'C1', { paper: 'A1' }).side; })();
  const way = { 1: ['east', 'north', 'west', 'south', 'northeast'], '-1': ['west', 'south', 'east', 'north', 'southwest'] }[v]; for (const [i, a] of [0, 90, 180, 270, 45].entries()) eq(looks({ f: [Math.cos(a * RAD), Math.sin(a * RAD), 0] }), 'On site, by project north, face A looks to the ' + way[i] + '.', 'its flange toward ' + a + '° from east');
  const a30 = says({ f: [Math.cos(30 * RAD), Math.sin(30 * RAD), 0] })[1]; ok(/looks to the \w+, (60|240)° clockwise from north\.$/.test(a30), 'by its degrees: ' + a30);
  eq([F.lookWord([0, 1, 0]), F.lookWord([1, 0, 0]), F.lookWord([0, 0, 1]), F.lookWord([0, 0, -1])], ['to the north', 'to the east', 'up', 'down'], 'the words');
  { const l = says({}, [{ at: [3000, 0, 0], f: [0, 1, 0] }, { at: [6000, 0, 0], f: [0, 1, 0], back: true }]); ok(l.length === 3 && /face A looks:$/.test(l[0]) && l.some((s) => /^2 at /.test(s)), 'two ways: by place: ' + JSON.stringify(l)); }
  { const m = model((tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, H] })), x = look(m); eq(F.faceNotes(x, x.marks.assemblies[0])[1], 'On site, by project north, face A looks to the east or to the west, either way: it is the same piece turned round.', 'nothing on it: either way'); }
  { const m = model((tx) => { tx.addMember({ type: 'column', profile: 'Pipe6STD', start: [0, 0, 0], end: [0, 0, H] }); tx.addMember({ type: 'beam', profile: 'W12x50', start: [0, 0, H], end: [H, 0, H] }); }), x = look(m); eq(x.marks.assemblies.map((r) => F.faceNotes(x, r)), [[], []], 'a plain round one, and a beam: no letters'); ok(!set(m).some((s) => words(s).some((w) => /FACE/.test(w))), 'nor on their sheets'); }
  { const m = model((tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, H], curve: { rise: 300, axis: 'strong' } })), x = look(m), r = x.marks.assemblies[0], l = F.faceNotes(x, r); ok(l.length === 1 && /it is curved/.test(l[0]) && !set(m).some((s) => words(s).some((w) => /FACE [A-D]/.test(w))), 'a rolled one: said, no letters: ' + l); }
  // a mark kept on a piece that is another now
  { const l = []; const m = model((tx) => { l.push(column(tx, {}), column(tx, { at: [3000, 0, 0] })); }), x = look(m), r = x.marks.assemblies.find((q) => q.count === 2), y = { ...x, marks: { ...x.marks, lies: (id) => { const q = x.marks.lies(id); return q && id === r.ids[1] ? null : q; } } }; const n = F.faceNotes(y, { ...r }); ok(n.some((s) => /not told: check it against the plan/.test(s)), 'not told: said: ' + JSON.stringify(n)); }
}
// ---- 3. every column there is: whichever side the program calls A, the steel seen from there is the steel of the sheet ----
const models = await sheetModels(load);
{
  let n = 0; const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (const [name, m] of Object.entries(models)) {
    const x = look(m); for (const row of x.marks.assemblies) {
      const q = F.columnFaces(x, row); if (!q || q.bent) continue; const p0 = x.built.byId.get(row.ids[0]);
      const steel = (id, A, z) => { const p = x.built.byId.get(id), mid = toWorld(p.frame, p.length / 2, 0, 0, p.voff), b = cross(z, A), put = (w) => { const d = sub(w, mid); return [dot(d, z), dot(d, A), dot(d, b)]; }; return [...x.built.parts.filter((k) => (k.id === id || x.marks.asmOf.get(k.id) === id) && k.profile.kind !== 'CHS' && !k.curve && !k.bends && !k.shell).flatMap(worldCorners).map(put), ...p.holes.map((h) => put(D.holeGeom(p, h).c))]; };
      const foot = p0.frame.x.map((v) => v * (q.left ? 1 : -1)), A0 = [p0.frame.v, p0.frame.v.map((v) => -v), p0.frame.u, p0.frame.u.map((v) => -v)].find((d) => q.of.get(row.ids[0]).ways?.some((w) => near(w, d))), its = A0 && steel(row.ids[0], A0, foot);
      for (const id of row.ids) { const e = q.of.get(id); ok(!e.unknown, name + ' ' + row.mark + ' ' + id + ': told'); if (!its) { ok(false, name + ' ' + row.mark + ': the first one'); break; } for (const d of e.ways || []) { n++; const f = x.built.byId.get(id).frame.x; ok([1, -1].some((s) => { const l = steel(id, d, f.map((v) => v * s)); return l.length === its.length && its.every((a) => { const i = l.findIndex((w) => far(w, a) < 3); if (i < 0) return false; l.splice(i, 1); return true; }); }), name + ' ' + row.mark + ' ' + id + ': the steel of the sheet, from ' + JSON.stringify(d)); } }
    }
  }
  ok(n > 30, 'looked at ' + n);
}
// ---- 4. sheets: in the frame in three languages, unticked as they were, issued ones stay, clouds, approval ----
{
  for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const name of ['shed', 'sample', 'shed, tapered', 'girders, sheartab']) for (const o of [{ paper: 'A4' }, { paper: 'letter' }, { paper: 'A3', layout: 'stacked' }, { paper: 'A1' }]) {
    const m = models[name]; put(m, { sheetGen: 2 }); const x = look(m), was = set(m, o, x); put(m, FACE); const now = set(m, o, look(m)), cols = new Set(x.marks.assemblies.filter((r) => F.columnFaces(x, r)).map((r) => r.mark));
    for (const s of now) { if (s.kind !== 'assembly') { eq(s.hash, was.find((q) => q.id === s.id)?.hash, name + ' ' + s.id + ': only the sheets of columns'); continue; } const mk = s.id.split(':')[1]; if (!cols.has(mk)) { eq(s.hash, was.find((q) => q.id === s.id)?.hash, name + ' ' + s.id + ': no column: the same'); continue; }
      for (const q of s.items) if (q.k === 'text' && !q.rot) { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; ok(x0 > 9.5 && x0 + w < s.w - 9.5 && q.y > 9.5, l + ' ' + name + ' ' + JSON.stringify(o) + ' ' + s.id + ': in the frame: ' + q.s.slice(0, 60)); } }
    if (l === 'en') for (const mk of cols) { const all = now.filter((s) => s.id.split(':')[1] === mk); ok(all.some((s) => words(s).some((w) => /FACE A$/.test(w))) && all.some((s) => words(s).some((w) => /^FACES OF THE COLUMN|have no letters/.test(w))), name + ' ' + JSON.stringify(o) + ' ' + mk + ': letters and what they mean'); }
    put(m, { sheetGen: 2, says: null }); eq(set(m, o).map((s) => s.id + s.hash), was.map((s) => s.id + s.hash), name + ': unticked, as it was'); put(m, { sheetGen: null });
  } } speak('en');
  const m = model((tx) => { column(tx, {}); column(tx, { at: [3000, 0, 0] }); }, { sheetGen: 2 }), issue = (d) => { const l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, m.state.issues || [], l.map((s) => s.id), { date: d, note: 'x' }))); }, keys = () => set(m).find((s) => s.id === 'assembly:C1').clouds.map((c) => c.key); issue('2026-12-25'); eq([...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), false, 'issued: as it was'); put(m, FACE); ok(keys().length > 0, 'ticked: shown as changed'); issue('2026-12-26'); eq([...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), false, 'and issued');
  const c = m.state.members.filter((k) => k.type === 'column')[1]; m.change('r', (tx) => Tr.transformRefs(tx, tx.s, m.state.members.filter((k) => k.id === c.id || k.attach === c.id).map((k) => ({ kind: 'member', id: k.id })), Tr.rotateXf([3000, 0, 0], 90))); ok([...sheetStatus(set(m), m.state.issues)].some(([k, q]) => k === 'assembly:C1' && q.changed) && keys().some((k) => /note/.test(k)), 'the second one turned on site: a cloud at where A looks: ' + keys());
}
// ---- 5. the file, an older program, undo, live ----
{
  const m = model((tx) => column(tx, {}), null), v = () => JSON.parse(m.toJSON()).version, plain = v(); put(m, { sheetGen: 2, says: ['side', 'spots', 'end'] }); const known = v(); put(m, FACE); eq([known, v(), Md.VERSION_FACE, Md.VERSION_FACE], [23, 29, 29, 29], 'only the new word asks for the new version'); ok(plain < 23, 'without any, the version it had');
  const read = (says) => { const j = JSON.parse(m.toJSON()), k = j.sheetSetup || j.state.sheetSetup; k.says = says; return Md.readModel(JSON.stringify(j)).state.sheetSetup?.says; }; eq(read(['face']), ['face'], 'read again'); eq(read(['face', 'face', 5, 'x<b>', 'FACE']), ['face'], 'cleaned');
  { const x = look(m), o = olderModel(m, x); ok(o.said && o.written && !Says.usesFace(o.model.state) && JSON.parse(o.model.toJSON()).version < 20, 'the copy for 0.10 has none of it'); } m.undo(); eq(v(), 23, 'undone'); ok(Says.usesFace({ sheetSetup: { says: 'face' } }) === false && Says.usesFace({}) === false && Says.usesFace(null) === false, 'bad values'); ok(Live.SCHEMA >= 24, 'live: ' + Live.SCHEMA);
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
