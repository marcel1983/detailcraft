#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-cc.mjs: the length between supports and the set-backs of beams (beam-ends.js, the word 'cc' of sheet-says.js). The figures are read back from the words of the sheet and laid against
 * where the supports' center lines and the ends of the steel are in the model, for every piece of every mark; and figures by hand.
 *   node tests/bin/test-detailcraft-says-cc.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), C = await load('beam-ends.js'), { rotationFor, worldCorners } = await load('plate.js'), { toWorld, dot } = await load('geom.js'), Ds = await load('dim-style.js');
const { partSolid } = await load('solidview.js'), { planIssue, sheetStatus } = await load('issues.js'), { textWidth } = await load('pdf.js'), { placeWords } = await load('place-words.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 60) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m + ': ' + a + ' not ' + b);
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, SAY = { sheetGen: 2, says: ['cc'] };
const model = (fn, setup = SAY) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, hash = (l) => createHash('sha256').update(JSON.stringify(l.map((s) => [s.id, s.items.filter((q) => !/^[0-9A-F]{8}$/.test(q.s || ''))]))).digest('hex');
const ext = (x, row) => D.assemblyGeometry(x.built, x.marks, row.ids[0]).ext[0], notes = (x, row) => C.spanNotes(x, row, ext(x, row)).notes;
const beam = (tx, a, b, profile = 'W14x22', o = {}) => tx.addMember({ type: 'beam', profile, start: a, end: b, position: 'middle', ...o }), column = (tx, x, y, profile = 'W14x68', o = {}) => tx.addMember({ type: 'column', profile, start: [x, y, 0], end: [x, y, 6000], ...o }), join = (tx, type, b, end, column, params = {}) => tx.addConnection({ type, beam: b, end, column, params });

/** The words of one piece: { left, right, cc } as numbers (null: not known), or its words. */
function readBack(x, row, l, id) {
  let s = l[0]; if (!s) return null; if (/by place:/.test(s)) { const at = placeWords(x, row, (q) => q).find((g) => g.ids[0] === id).at.split(' x')[0], hit = l.slice(1).find((q) => q.includes(at)); if (!hit) return null; s = hit.slice(hit.indexOf('): ') + 3); }
  const v = (re) => { const m = s.match(re); return m ? Math.abs(+m[1]) : null; }; return /not told|not usual/.test(s) ? { words: s } : { left: v(/(-?[\d.]+) at the left end/), right: v(/(-?[\d.]+) at the right end/), cc: v(/c-c ([\d.]+)/) };
}
/** The test's own measure, from the corners of the steel: how far each end of the steel of an assembly is from the line that its main part was drawn to, there where a joint holds it. drawn: the beam is drawn from center to center. */
function measure(x, id) {
  const p = x.built.byId.get(id), src = x.state.members.find((m) => m.id === id), X = p.frame.x, s = x.built.parts.filter((q) => (x.marks.asmOf.get(q.id) || q.id) === id).flatMap((q) => (q.profile.kind === 'L' ? partSolid(q).edges.flatMap((e) => [e.a, e.b]) : worldCorners(q))).map((c) => dot(c, X)), a = dot(src.start, X), b = dot(src.end, X), of = (end) => x.state.connections.some((c) => c.beam === id && c.end === end && ['endplate', 'sheartab', 'clipangle', 'moment', 'tee'].includes(c.type));
  return { start: of('start') ? Math.min(...s) - a : null, end: of('end') ? b - Math.max(...s) : null, cc: of('start') && of('end') ? b - a : null };
}
let looked = 0;
function right(name, m, only = () => true) {
  const x = look(m); for (const row of x.marks.assemblies) { const first = x.built.byId.get(row.ids[0]); if (first.type !== 'beam' || !only(first)) continue; const l = notes(x, row), e = ext(x, row); if (!l.length) continue;
    for (const id of row.ids) { const r = readBack(x, row, l, id), t = measure(x, id), tag = name + ' ' + row.mark + ' ' + id; if (!r) { ok(false, tag + ': no words: ' + l); continue; } if (r.words) { ok(Math.abs((t.start ?? -1) - (t.end ?? -1)) > 0.4, tag + ': ' + r.words); continue; } looked++;
      const like = (a, b) => (a === null) === (b === null) && Math.abs((a ?? 0) - (b ?? 0)) < 0.6; ok(like(r.left, t.start) && like(r.right, t.end) || like(r.left, t.end) && like(r.right, t.start), tag + ': ' + JSON.stringify([r, t])); ok(id !== row.ids[0] || first.frame.x[0] === undefined || like(r.left, t.start) && like(r.right, t.end), tag + ': the first one as its sheet lies: ' + JSON.stringify([r, t])); ok(like(r.cc, t.cc), tag + ': center to center ' + r.cc + ' ' + t.cc);
      if (r.cc !== null) near(r.left + (e[1] - e[0]) + r.right, r.cc, 0.6, tag + ': the three make the length between supports'); } } }

// ---- 1. every model there is whose beams are drawn from center to center, every piece ----
const models = await sheetModels(load); for (const [name, m] of Object.entries(models)) { put(m, SAY); if (name !== 'joint frame' && name !== 'shed') right(name, m); }
right('joint frame', models['joint frame'], (p) => !p.haunch && Math.abs(p.frame.x[2]) < 1e-6 && !models['joint frame'].state.connections.some((c) => c.beam === p.id && c.type === 'moment'));
// ---- 2. figures by hand ----
{
  const one = (fn) => { const x = look(model(fn)), row = x.marks.assemblies.find((r) => /^B/.test(r.mark) && x.built.byId.get(r.ids[0]).type === 'beam' && notes(x, r).length); return { x, row, q: row && readBack(x, row, notes(x, row), row.ids[0]), notes: row ? notes(x, row) : [] }; };
  const DW = 355.6 / 2, A = one((tx) => { const c = [column(tx, 0, 0), column(tx, 6000, 0)], b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); join(tx, 'endplate', b, 'start', c[0], { tp: 20 }); join(tx, 'endplate', b, 'end', c[1], { tp: 20 }); }), d = (() => { const p = A.x.built.parts.find((q) => q.type === 'column'); return p.profile.d / 2; })(); near(d, DW, 1, 'half a W14x68');
  near(A.q.left, d, 0.1, 'an end plate against the flange: half the depth of the column'); near(A.q.right, d, 0.1, 'and there'); eq(A.q.cc, 6000, 'center to center');
  const web = one((tx) => { const c = [0, 6000].map((v) => column(tx, v, 0, 'W14x68', { rotation: 90 })), b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); join(tx, 'clipangle', b, 'start', c[0]); join(tx, 'clipangle', b, 'end', c[1]); }), tw = web.x.built.parts.find((q) => q.type === 'column').profile.tw / 2; near(web.q.left, tw, 0.1, 'angles against the web: half the web'); near(web.q.right, tw, 0.1, 'and there');
  // the same beam twice, one drawn from its other end; the two ends are not alike: a tab here, an end plate there
  for (const lead of [0, 1]) { const t = look(model((tx) => { for (const k of [0, 1, 2, 3]) { const y = 5000 * k, back = (k + lead) % 2 > 0, east = k > 1, P = [[0, y, 4000], [6000, y, 4000]], c = [column(tx, 0, y), column(tx, 6000, y)], b = beam(tx, back ? P[1] : P[0], back ? P[0] : P[1], 'W14x22', { rotation: rotationFor(back ? P[1] : P[0], back ? P[0] : P[1], [0, 0, 1]) }), [s, e] = back ? ['end', 'start'] : ['start', 'end']; join(tx, 'sheartab', b, east ? e : s, c[east ? 1 : 0]); join(tx, 'endplate', b, east ? s : e, c[east ? 0 : 1]); } })), rows = t.marks.assemblies.filter((r) => t.built.byId.get(r.ids[0]).type === 'beam'); eq(rows.map((r) => r.count).reduce((a, b) => a + b, 0), 4, 'four beams'); for (const r of rows) { const l = notes(t, r); ok(l.length === 1, 'the same steel, the same figures, whichever way it was drawn: ' + l); const q = readBack(t, r, l, r.ids[0]), m = measure(t, r.ids[0]); near(q.left, m.start, 0.6, 'left'); near(q.right, m.end, 0.6, 'right'); ok(Math.abs(q.left - q.right) > 5, 'the two ends differ'); } }
  // one of a mark hangs between other supports: by place
  const P = one((tx) => { for (const [k, prof] of [[0, 'W14x68'], [1, 'W14x68'], [2, 'W12x50']]) { const y = 5000 * k, dd = k === 2 ? (355.6 - 309.88) / 2 : 0, c = [column(tx, dd, y, prof), column(tx, 6000 - dd, y, prof)], b = beam(tx, [dd, y, 4000], [6000 - dd, y, 4000]); join(tx, 'endplate', b, 'start', c[0]); join(tx, 'endplate', b, 'end', c[1]); } }); if (P.row.count === 3) ok(P.notes.length === 3 && /^2 at /.test(P.notes[1]) && /^1 at /.test(P.notes[2]), 'by place: ' + P.notes); else ok(P.row.count === 2, 'or they are two marks: ' + P.row.count);
  // no joint: nothing said; a wall or two supports at one end: not known; a support that is far: not usual
  eq(one((tx) => { column(tx, 0, 0); beam(tx, [0, 0, 4000], [6000, 0, 4000]); }).notes, [], 'no joint: nothing'); const F = one((tx) => { join(tx, 'endplate', beam(tx, [0, 0, 4000], [6000, 0, 4000]), 'start', column(tx, 0, 0)); }); eq([F.q.right, F.q.cc], [null, null], 'one support: no length between supports'); ok(/right end: support not known/.test(F.notes[0]), 'and it is said');
  // a sloping one, by the slope: 5142.5 = hypot(5000, 1200)
  const S = one((tx) => { const c = [column(tx, 0, 0), column(tx, 5000, 0)], b = beam(tx, [0, 0, 3000], [5000, 0, 4200]); join(tx, 'endplate', b, 'start', c[0]); join(tx, 'endplate', b, 'end', c[1]); }); near(S.q.cc, Math.hypot(5000, 1200), 0.6, 'along the slope'); ok(/along the slope\.$/.test(S.notes[0]), 'and it is said');
  // a column that leans: where its center line is at the height of the beam. Out of plumb 600 in 6000: at 4000 it has moved 400
  const L = one((tx) => { const c = [column(tx, 0, 0), tx.addMember({ type: 'column', profile: 'W14x68', start: [6000, 0, 0], end: [6600, 0, 6000] })], b = beam(tx, [0, 0, 4000], [6400, 0, 4000]); join(tx, 'sheartab', b, 'start', c[0]); join(tx, 'sheartab', b, 'end', c[1]); }); if (L.q?.cc) near(L.q.cc, 6400, 1, 'a leaning column'); else ok(true, 'or it is not told');
  // feet and inches, to 1/16 in.: 19'-11 3/8" is 6080.125
  Ds.withUnits({ units: 'ftin' }, () => { const q = C.spanWords({ left: 7.9375, right: 7.9375, cc: 6096 }); ok(/^-5\/16" at the left end; c-c 20'-0"; -5\/16" at the right end$/.test(q), 'in feet and inches: ' + q); near(6096 - 2 * 7.9375, 6080.125, 1e-9, 'by hand'); });
  eq([C.signOf(0), C.signOf(4), C.signOf(154.9)], ['0', '-4', '-154.9'], 'with its sign');
}
ok(looked > 15, 'pieces looked at: ' + looked);
// ---- 3. sheets: the three figures at the length line, or a note; clear of the rest; inside the frame; without the word as they were ----
{
  let drawn = 0, noted = 0; for (const name of ['sample', 'girders, clipangle', 'girders, sheartab', 'sloped beams', 'joint frame', 'shed']) { const m = models[name]; put(m, { sheetGen: null, says: null }); put(m, { sheetGen: 2 }); const was = hash(set(m)); put(m, { sheetGen: null, says: ['cc'] }); put(m, { says: null }); put(m, { sheetGen: 2 }); eq(hash(set(m)), was, name + ': without the word the same sheets'); put(m, SAY);
    for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const o of l === 'en' ? [{ paper: 'A4' }, { paper: 'letter' }] : [{ paper: 'A3' }, { paper: 'A3', layout: 'stacked' }, { paper: 'A1' }]) { const x = look(m), sheets = set(m, o, x), head = I.t('sheet.cc.note').slice(0, 20), sample = I.t('sheet.cc.label').split('{')[0];
      for (const r of x.marks.assemblies) { const want = notes(x, r).length > 0, mine = sheets.filter((s) => s.id === 'assembly:' + r.mark || s.id.startsWith('assembly:' + r.mark + ':')); if (!mine.length) continue; const T = mine.flatMap((s) => s.items.filter((q) => q.k === 'text').map((q) => ({ ...q, W: s.w }))), fig = T.filter((q) => /^\((-[\d.'"\/ -]+|0)\)$/.test(q.s) || q.s.startsWith('(' + sample) || q.s === '(' + I.t('sheet.cc.label-none') + ')'), note = T.some((q) => q.s.startsWith(head)); eq(!!(fig.length || note), want, [name, l, JSON.stringify(o), r.mark] + ': on its sheet'); ok(!(fig.length && note), r.mark + ': one of the two'); if (fig.length) drawn++; else if (note) noted++;
        const B = (q) => { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; return q.rot ? [q.x - q.h, q.y - w / 2, q.x + 0.3, q.y + w / 2] : [x0, q.y, x0 + w, q.y + q.h]; }; for (const f of fig) { const a = B(f), hit = T.find((q) => q.s !== f.s && !fig.includes(q) && ((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3])(B(q))); ok(!hit && a[0] > 10 && a[2] < f.W - 10, [name, l, JSON.stringify(o), r.mark] + ': ' + f.s + ' clear of ' + hit?.s); } } } } speak('en'); }
  ok(drawn > 20 && noted > 1, 'at the line ' + drawn + ', in a note ' + noted);
  const m = model((tx) => { const c = [column(tx, 0, 0), column(tx, 6000, 0)], b = beam(tx, [0, 0, 4000], [6000, 0, 4000]); join(tx, 'endplate', b, 'start', c[0]); join(tx, 'endplate', b, 'end', c[1]); }, { sheetGen: 2 }), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'issued: as it was'); put(m, { says: ['cc'] }); const now = set(m), ch = [...sheetStatus(now, m.state.issues)].filter(([, q]) => q.changed).map(([k]) => k); eq(ch, ['assembly:B1'], 'ticked: only the sheet of the beam differs');
  m.change('i', (tx) => tx.addIssues(planIssue(now, m.state.issues, now.map((s) => s.id), { date: '2026-12-26', note: 'y' }))); const c2 = m.state.members[1].id; m.change('mv', (tx) => { tx.updateMember(c2, { profile: 'W12x50' }); }); const b1 = set(m).find((s) => s.id === 'assembly:B1'); ok(!b1 || b1.clouds.length > 0, 'the support changed: a cloud: ' + b1?.clouds.map((c) => c.key)); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.state.sheetSetup, m.state.sheetSetup, 'saved and read back'); eq(JSON.parse(m.toJSON()).version, 23, 'the file version that has the words');
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed; ' + looked + ' pieces'); process.exit(fail ? 1 : 0);
