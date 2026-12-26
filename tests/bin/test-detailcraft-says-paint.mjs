#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-paint.mjs: areas without paint (paint-notes.js, the word 'paint' of sheet-says.js). What the notes say is read back from their text and laid against a measure of the test's own, made
 * from holes, bolts and corners in the model, for every piece of every mark: a contact face that no words cover, or words that no contact face backs, is a failure. Also figures by hand.
 *   node tests/bin/test-detailcraft-says-paint.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), Sh = await load('shop.js'), P = await load('paint-notes.js'), { placeWords } = await load('place-words.js'), { rotationFor, worldCorners } = await load('plate.js');
const { toWorld, dot, cross } = await load('geom.js'), { slipCritical } = await load('conn-slots.js'), Ds = await load('dim-style.js'), { planIssue, sheetStatus } = await load('issues.js'), { textWidth } = await load('pdf.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 60) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, SAY = { sheetGen: 2, says: ['paint'] };
const model = (fn, setup = SAY) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, shop = (m, x = look(m), paper = 'A3') => Sh.shopSet(x.built, x.marks, { state: m.state, paper, date: '2026-12-25', model: 'x' }).sheets;
const hash = (l) => createHash('sha256').update(JSON.stringify(l.map((s) => [s.id, s.items.filter((q) => !/^[0-9A-F]{8}$/.test(q.s || ''))]))).digest('hex'), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), tight = (m, types = /./) => m.change('t', (tx) => { for (const c of tx.s.connections) if (types.test(c.type)) c.params.shTight = 3; });

// ---- the measure of the test's own: contact faces from the holes that a bolt goes through, and how each piece lies on the first one from its corners and holes ----
/** What a hole goes through. */
const thick = ({ p: { profile: k }, h }) => (['I', 'C', 'T'].includes(k.kind) ? (h.face === 'web' ? k.tw : k.tf) : k.t);
/** Every contact face: { part, at: middle of the hole on that face, n: the way it looks }. */
function faces(x) {
  const hard = new Set(x.state.connections.filter(slipCritical).map((c) => c.id)), out = [], holes = x.built.parts.filter((p) => !p.washer && p.holes.length).flatMap((p) => p.holes.map((h) => ({ p, h, ...D.holeGeom(p, h) })));
  for (const b of x.built.bolts) {
    if (b.kind !== 'BOLT' || !(hard.has(b.conn) || hard.has(b.also))) continue;
    const on = holes.map((q) => { const d = q.c.map((v, i) => v - b.head[i]), a = dot(d, b.axis), reach = q.h.slot ? q.h.slot.L ?? q.h.slot.length ?? 60 : 3; return { ...q, a, off: Math.sqrt(Math.max(0, dot(d, d) - a * a)), reach }; }).filter((q) => q.off <= Math.max(q.reach / 2, 4) && Math.abs(dot(q.axis, b.axis)) > 0.99 && q.a > -80 && q.a < b.length + 20).sort((q, r) => q.a - r.a);
    const one = []; for (const q of on) { const had = one.find((r) => r.p === q.p && Math.abs(r.a - q.a) < 1); if (!had) one.push(q); else if (q.off < had.off) one[one.indexOf(had)] = q; }
    for (let i = 0; i + 1 < one.length; i++) { const [q, r] = [one[i], one[i + 1]]; if (q.p === r.p) continue; out.push({ part: q.p, at: q.c.map((v, k) => v + b.axis[k] * thick(q) / 2), n: b.axis, d: b.d }, { part: r.p, at: r.c.map((v, k) => v - b.axis[k] * thick(r) / 2), n: b.axis.map((v) => -v), d: b.d }); }
  }
  return out;
}
const local = (p, w) => { const o = toWorld(p.frame, 0, 0, 0, p.voff || 0), d = w.map((v, i) => v - o[i]); return [dot(d, p.frame.x), dot(d, p.frame.u), dot(d, p.frame.v)]; }, turned = (p, n) => [dot(n, p.frame.x), dot(n, p.frame.u), dot(n, p.frame.v)];
const TURNS = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], turnPt = (s, L, q) => [s[0] < 0 ? L - q[0] : q[0], s[1] * q[1], s[2] * q[2]], turnDir = (s, q) => q.map((v, i) => v * s[i]);
const things = (x, id, alone) => { const p = x.built.byId.get(id), l = alone ? [p] : x.built.parts.filter((q) => (x.marks.asmOf.get(q.id) || q.id) === id); return l.filter((q) => !q.curve && !q.bends && !q.shell).flatMap((q) => [...(q === p ? [] : q.profile.kind === 'CHS' ? [toWorld(q.frame, 0, 0, 0, q.voff || 0), toWorld(q.frame, q.length, 0, 0, q.voff || 0)] : worldCorners(q)), ...q.holes.map((h) => D.holeGeom(q, h).c)]).map((w) => local(p, w)); };
/** The half turns that lay a piece on the first one so that every corner and hole falls in place. */
function layings(x, first, id, alone = false) {
  const a = things(x, first, alone), b = things(x, id, alone), L = x.built.byId.get(id).length;
  return TURNS.filter((s) => { const l = b.map((q) => turnPt(s, L, q)); return l.length === a.length && a.every((q) => { const i = l.findIndex((w) => far(w, q) < 3); if (i < 0) return false; l.splice(i, 1); return true; }); });
}
/** The words of one piece out of the notes of its mark, that begin as `head` asks: [{ mark, el, side, spans }], and are both ways said. */
function readBack(x, row, notes, id, head) {
  const i = notes.findIndex((n) => head.test(n)); if (i < 0) return null; let s = notes[i].slice(notes[i].match(head)[0].length);
  if (/^by place, below\.$/.test(s)) { const at = placeWords(x, row, (q) => q).find((g) => g.ids[0] === id).at; let k = i + 1, hit = null; while (k < notes.length && /^\d+ at /.test(notes[k])) { if (notes[k].includes(at.split(' x')[0])) hit = notes[k]; k++; } if (!hit) return { list: null, line: '' }; s = hit.slice(hit.indexOf('): ') + 3); }
  const either = /It goes in either way round/.test(s), list = s.replace(/\. It goes in either way round.*$/, '').replace(/\.$/, '').split('; ').map((w) => {
    const spans = [...w.matchAll(/from (-?\d+) to (-?\d+)|at (-?\d+)/g)].map((m) => (m[3] !== undefined ? [+m[3], +m[3]] : [+m[1], +m[2]])), rest = w.replace(/(, )?(from -?\d+ to -?\d+|at -?\d+)/g, '');
    const q = { spans, mark: '', el: '', side: '' }; for (const v of rest.split(', ')) if (/^(web|flange|top flange|bottom flange)$/.test(v)) q.el = v; else if (/(side|face|faces|sides|end|steel)$/.test(v) || /^one face/.test(v)) q.side ||= v; else if (/^[a-z]+\d+$/.test(v)) q.mark = v; return q; });
  return { list, either, line: s };
}
const SIDE = (d, face) => { const s = face ? [d[0], -d[2], d[1]] : d; const top = Math.max(...s.map(Math.abs)); return Math.abs(s[0]) === top ? (s[0] > 0 ? 'right face' : 'left face') : Math.abs(s[1]) === top ? (s[1] > 0 ? 'far side' : 'near side') : s[2] > 0 ? 'upper face' : 'lower face'; };
const takes = (said, is) => said === is || (/^both sides$/.test(said) && /side$/.test(is)) || /^(both faces|on each its face|one face, either one)/.test(said);
let looked = 0, seen = new Set();
/** Every contact face of every piece of every mark in words, and every word of them on a contact face. */
function slipIsRight(name, m) {
  const x = look(m), all = faces(x);
  for (const row of x.marks.assemblies) {
    const first = x.built.byId.get(row.ids[0]), face = first.profile.kind === 'PL' && row.members.length < 2, notes = P.paintNotes(x, row), HEAD = /^(If it is painted: )?NO PAINT or overspray .*?slip-critical joints: /; if (first.curve || first.bends || first.shell) continue;
    for (const id of row.ids) {
      const p = x.built.byId.get(id), mine = all.filter((f) => (x.marks.asmOf.get(f.part.id) || f.part.id) === id), tag = name + ' ' + row.mark + ' ' + id, r = readBack(x, row, notes, id, HEAD);
      if (!mine.length) { ok(!r || r.line === '' || /^none/.test(r.line), tag + ': nothing to leave bare, and nothing said: ' + r?.line); continue; }
      if (!r?.list) { ok(false, tag + ': ' + mine.length + ' contact faces and no word: ' + notes); continue; }
      looked++; const ways = layings(x, row.ids[0], id); ok(ways.length > 0, tag + ': the measure lays it on the first one');
      const used = new Set(), at = (s) => mine.map((f) => { const own = f.part === p && ['I', 'C'].includes(p.profile.kind), q = turnPt(s, p.length, local(p, f.at)), n = turnDir(s, turned(p, f.n)), fl = own && Math.abs(turned(p, f.n)[2]) > 0.9; return { x: q[0], mark: f.part === p ? '' : x.marks.partMark.get(f.part.id), el: own ? (fl ? (q[2] > 0 ? 'top flange' : 'bottom flange') : 'web') : '', side: fl ? (n[2] * q[2] > 0 ? 'outer face' : 'inner face') : SIDE(n, face) }; });
      const covers = (f) => { let hit = false; r.list.forEach((w, i) => w.spans.forEach(([a, b], k) => { if (w.mark === f.mark && w.el === f.el && takes(w.side, f.side) && f.x > a - 2.1 && f.x < b + 2.1) { hit = true; if (Math.abs(f.x - a) < 2.1) used.add(i + ':' + k + 'a'); if (Math.abs(f.x - b) < 2.1) used.add(i + ':' + k + 'b'); seen.add((w.el || w.mark && 'plate') + ' ' + w.side.slice(0, 9)); } })); return hit; };
      const full = ways.filter((s) => at(s).every(covers)); ok(full.length > 0, tag + ': every contact face has its words: ' + r.line + ' <> ' + JSON.stringify(ways.map((s) => at(s).filter((f) => !covers(f)))));
      const mirror = ways.filter((s) => s[2] > 0); if (mirror.length > 1) ok(mirror.every((s) => at(s).every(covers)), tag + ': goes in two ways with the same side up, and the words are good for both: ' + r.line);
      ok(r.list.every((w, i) => w.spans.every((_, k) => used.has(i + ':' + k + 'a') && used.has(i + ':' + k + 'b'))), tag + ': nothing more than the contact faces: ' + r.line + ' used ' + [...used]);
      const edge = Math.max(...mine.map((f) => Math.max(f.d, 25.4))); ok(notes.some((n) => n.includes(Math.ceil(edge - 1e-6) + ' mm around the edge')), tag + ': ' + edge + ' from the edge of the hole');
    }
  }
}

// ---- 1. every model there is, all its joints slip critical, every piece ----
const models = await sheetModels(load);
for (const [name, m] of Object.entries(models)) { put(m, SAY); tight(m); slipIsRight(name, m); }
ok(looked > 30, 'pieces looked at: ' + looked); 
// ---- 2. the same steel drawn every way: a beam with a tab at one end and angles at the other, a splice with both its plates, in four directions ----
for (const lead of [0, 1, 2, 3]) for (const type of ['sheartab', 'clipangle', 'splice']) {
  const m = model((tx) => { for (let k = 0; k < 8; k++) {
    const w = (k + lead) % 4, back = w % 2 > 0, over = w > 1, a = k * Math.PI / 4, X = [Math.cos(a), Math.sin(a)], o = [0, 0, 3000 + 1500 * k], at = (s) => [o[0] + s * X[0], o[1] + s * X[1], o[2]], ends = (p, q) => { const [s, e] = back ? [q, p] : [p, q]; return { start: s, end: e, rotation: rotationFor(s, e, over ? [0, 0, -1] : [0, 0, 1]) }; };
    if (type === 'splice') { const p = tx.addMember({ type: 'beam', profile: 'W16x36', position: 'middle', ...ends(at(0), at(3000)) }), q = tx.addMember({ type: 'beam', profile: 'W16x36', position: 'middle', ...ends(at(3000), at(7000)) }); tx.addConnection({ type, a: p, aEnd: back ? 'start' : 'end', b: q, params: { shTight: 3 } }); continue; }
    const g = tx.addMember({ type: 'beam', profile: 'W21x50', position: 'middle', start: [o[0] - 1500 * X[1], o[1] + 1500 * X[0], o[2]], end: [o[0] + 1500 * X[1], o[1] - 1500 * X[0], o[2]] }), b = tx.addMember({ type: 'beam', profile: 'W14x22', position: 'middle', ...ends(at(0), at(4000)) }); tx.addHole(b, { face: 'web', x: back ? 500 : 3500, y: over ? -40 : 40, d: 22 });
    tx.addConnection({ type, beam: b, end: back ? 'end' : 'start', column: g, params: { shTight: 3 } });
  } }); slipIsRight(type + ' drawn every way, ' + lead, m); const x = look(m); ok(x.marks.assemblies.some((r) => r.count > 3), type + ': some of them are one mark: ' + x.marks.assemblies.map((r) => r.mark + 'x' + r.count));
}
for (const w of ['web', 'top flang', 'bottom fl', 'plate']) ok([...seen].some((s) => s.startsWith(w)), 'met: ' + w + ' in ' + [...seen]);
// ---- 3. figures by hand ----
{
  eq([19.05, 20, 25.4, 28.575, 30].map((d) => P.bareEdge(d)), [26, 26, 26, 29, 30], 'a bolt\'s diameter, 1 in. at least, up to whole millimeters'); Ds.withUnits({ units: 'ftin' }, () => eq([19.05, 25.4, 28.575].map((d) => Math.round(P.bareEdge(d) / 25.4 * 16)), [16, 16, 18], 'and to 1/16 in.: 1", 1", 1 1/8"'));
  const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W14x22', start: [0, 0, 3000], end: [4000, 0, 3000], position: 'middle' }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { shTight: 3 } }); }), x = look(m), n = (y) => y.marks.assemblies.flatMap((r) => P.paintNotes(y, r)), l = n(x); ok(l.filter((s) => /NO PAINT or overspray/.test(s)).length === 2, 'both pieces of the joint, the column too: ' + l);
  for (const [k, said] of [[0, 0], [1, 0], [2, 0]]) { m.change('t', (tx) => { tx.s.connections[0].params.shTight = k; }); eq(n(look(m)).length, said, 'tightening ' + k + ': a joint in bearing may be painted, nothing said'); } m.undo(); m.undo(); m.undo(); eq(n(look(m)), l, 'undo');
  // galvanized: no wire brush; both finishes in one assembly: both sentences
  m.change('f', (tx) => { for (const q of tx.s.members) q.finish = 'Hot-dip galvanized'; }); const z = n(look(m)); ok(z.every((s) => !/NO PAINT/.test(s)) && z.filter((s) => /DO NOT WIRE BRUSH/.test(s) && /Hot-dip galvanized/.test(s)).length >= 1, 'galvanized: ' + z); m.undo();
  m.change('f', (tx) => { for (const q of tx.s.members) q.finish = 'Shop primer'; }); const pr = n(look(m)); ok(pr.filter((s) => /^NO PAINT or overspray/.test(s)).length === 2, 'it is painted: without the if: ' + pr);
}
// ---- 4. welds made on site: every piece that has one says so, none that has none, and the place is where the two pieces are ----
{
  let n = 0, pieces = 0; for (const [name, m] of Object.entries(models)) {
    const x = look(m), asm = (id) => x.marks.asmOf.get(id) || id, ship = x.built.welds.filter((w) => w.field || new Set(w.between.map(asm)).size > 1); n += ship.length;
    for (const row of x.marks.assemblies) { const notes = P.paintNotes(x, row), first = x.built.byId.get(row.ids[0]);
      for (const id of row.ids) { const w = ship.filter((q) => q.between.some((k) => asm(k) === id)), r = readBack(x, row, notes, id, /^(If it is painted: )?NO PAINT within 50 mm .*?both sides of it: /); eq(!!(r?.list && !/^none/.test(r.line)), w.length > 0, name + ' ' + row.mark + ' ' + id + ': ' + w.length + ' welds on site'); if (!w.length || !r?.list) continue; pieces++;
        for (const q of w) for (const k of q.between.filter((v) => asm(v) === id && v !== id)) ok(r.list.some((v) => v.mark === x.marks.partMark.get(k)), name + ' ' + row.mark + ': the part ' + x.marks.partMark.get(k) + ' that is welded is named: ' + r.line);
        if (row.ids.length > 1 || first.curve || first.bends || !['column', 'beam'].includes(first.type)) continue; const L = first.length;   // of the main part: along where the other one is
        for (const q of w.filter((v) => v.between.includes(id))) { const o = x.built.byId.get(q.between.find((v) => v !== id)); if (!o || o.shell || o.curve || o.bends || o.profile.kind === 'CHS' || first.profile.kind === 'CHS') continue; const s = worldCorners(o).map((c) => local(first, c)[0]), lo = Math.min(...s) - 12, hi = Math.max(...s) + 12, own = r.list.filter((v) => !v.mark);
          ok(own.some((v) => (/left end/.test(v.side) ? lo < 40 : /right end/.test(v.side) ? hi > L - 40 : v.spans.some(([a, b]) => a >= Math.max(0, lo) - 9 && b <= Math.min(L, hi) + 9))), name + ' ' + row.mark + ': where the other piece is, ' + [lo, hi].map(Math.round) + ' of ' + Math.round(L) + ': ' + r.line); } } } }
  ok(n > 100 && pieces > 30, n + ' welds made on site, on ' + pieces + ' pieces');
}
// ---- 5. studs put on at the site; the mirror image; a part's own sheet ----
{
  const studs = (where) => model((tx) => { const b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'top' }); tx.updateMember(b, { studs: { d: 19.05, length: 100, spacing: 300, rows: 1, where } }); }), said = (w) => { const x = look(studs(w)); return [x.built.studs?.size ?? (x.built.studs || []).length, x.marks.assemblies.flatMap((r) => P.paintNotes(x, r))]; };
  const [n, f] = said('field'), [, s] = said('shop'); if (n) { ok(f.length === 1 && /shear studs are welded on site: top flange\.$/.test(f[0]), 'studs on site: ' + f); eq(s, [], 'studs at the shop: nothing'); } else ok(false, 'no studs made');
  const m = models['girders, sheartab'], x = look(m), sheets = shop(m, x), tab = x.marks.parts.find((r) => r.ids.some((id) => x.built.byId.get(id).attachTo)), beam = x.marks.parts.find((r) => x.built.byId.get(r.ids[0]).profileName === 'W14x22' || /W14x22/.test(JSON.stringify(x.built.byId.get(r.ids[0]).profile)));
  ok(words(sheets.find((q) => q.id === 'shop:' + tab.mark)).some((w) => /^Areas without paint: see the sheet of B\d/.test(w)), 'a plate that is welded on: which sheet to see'); if (beam) ok(words(sheets.find((q) => q.id === 'shop:' + beam.mark)).some((w) => /NO PAINT or overspray/.test(w)), 'a beam that goes by itself: on its own sheet too');
}
// ---- 6. a piece that is not the one of its sheet: said, not guessed ----
{ const m = models['girders, sheartab'], x = look(m), row = x.marks.assemblies.find((r) => r.count > 1), odd = row.ids.at(-1), X = { ...x, marks: { ...x.marks, lies: (id, a) => { const q = x.marks.lies(id, a); return id === odd ? { ...q, form: 'another' } : q; } } }, n = P.paintNotes(X, row); ok(n.some((s) => /not told: the piece differs/.test(s) && /^1 at /.test(s)), 'said by its place: ' + n); }
// ---- 7. sheets: without the word as they were; inside the frame in three languages; issued ones as they are until told ----
{
  for (const name of ['joint frame', 'girders, clipangle', 'spiral stair']) {
    const m = models[name]; for (const setup of [{ sheetGen: 2, says: null }, { sheetGen: null, says: ['paint'] }]) { put(m, { sheetGen: null, says: null }); if (setup.sheetGen) put(m, { sheetGen: 2 }); const was = [hash(set(m)), hash(shop(m))]; put(m, setup); eq([hash(set(m)), hash(shop(m))], was, name + ': the same sheets, ' + JSON.stringify(setup)); }
    put(m, { sheetGen: null, says: null }); put(m, SAY);
    for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const o of l === 'en' ? [{ paper: 'A4' }, { paper: 'letter' }] : [{ paper: 'A3' }, { paper: 'A3', layout: 'stacked' }, { paper: 'A1' }]) {
      const x = look(m), key = I.t('sheet.paint.weld').slice(0, 9); let n = 0; for (const s of set(m, o, x)) for (const q of s.items) if (q.k === 'text' && !q.rot) { if (q.s.includes(key)) n++; const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; if (/PAINT|PINTURA|sin pintura|without paint/.test(q.s)) ok(x0 > 10 && x0 + w < s.w - 9.5 && q.y > 10, [l, name, JSON.stringify(o), s.id] + ': inside the frame: ' + q.s.slice(0, 50)); } ok(n > 0 || o.paper === 'A4', [l, name, JSON.stringify(o)] + ': on the sheets'); } } speak('en');
    const x = look(m), l = set(m, {}, x), said = (r) => l.filter((s) => s.id === 'assembly:' + r.mark || s.id.startsWith('assembly:' + r.mark + ':')).some((s) => words(s).some((w) => /NO PAINT|DO NOT WIRE BRUSH/.test(w))); for (const r of x.marks.assemblies) if (l.some((s) => s.id === 'assembly:' + r.mark)) eq(said(r), P.paintNotes(x, r).some((w) => /NO PAINT/.test(w)), name + ' ' + r.mark + ': the sheet has what the notes say');
  }
  const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }), b = tx.addMember({ type: 'beam', profile: 'W14x22', start: [0, 0, 3000], end: [4000, 0, 3000], position: 'middle' }); tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: { shTight: 3 } }); }, { sheetGen: 2 }), v = m.toJSON(), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'issued: as it was');
  put(m, { says: ['paint'] }); const ch = [...sheetStatus(set(m), m.state.issues)].filter(([, q]) => q.changed).map(([k]) => k); ok(ch.length === 2 && ch.every((k) => k.startsWith('assembly:')), 'ticked: the two assembly sheets differ, no other: ' + ch); ok(!v.includes('paint'), 'a file without the word says nothing of it'); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.state.sheetSetup.says, ['paint'], 'saved and read back'); eq(JSON.parse(m.toJSON()).version, 23, 'the file version that has the words'); eq(hash(set(back)), hash(set(m)), 'the same sheets'); m.undo(); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'undone: as issued');
}
{ // the three stacked views count from the cut end, not from the end plate, and name the view that the sides are of
  const m = model((tx) => { const c = [0, 6000].map((x) => tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 6000] })), b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'middle' }); for (const [k, end] of [[0, 'start'], [1, 'end']]) tx.addConnection({ type: 'endplate', beam: b, end, column: c[k], params: { tp: 20, shTight: 3 } }); }), of = (o) => words(set(m, { paper: 'A1', ...o }).find((s) => s.id === 'assembly:B1')).join(' '), L = Math.round(look(m).built.parts.find((p) => p.type === 'beam').length), a = of({}), b = of({ layout: 'stacked' });
  ok(new RegExp('left face, at 0;').test(a) && a.includes('at ' + (L + 40)) && /distances from the left end of this sheet/.test(a), 'the usual sheet, the faces themselves: 0 and ' + (L + 40) + ': ' + a.slice(-900)); ok(/left face, at -20[;.]/.test(b) && b.includes('at ' + (L + 20)) && /distances from the cut start, 0, .*as seen in WEB VIEW\./.test(b), 'stacked: -20 and ' + (L + 20) + ': ' + b.slice(-900));
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed; ' + looked + ' pieces, ' + [...seen].join(' · ')); process.exit(fail ? 1 : 0);
