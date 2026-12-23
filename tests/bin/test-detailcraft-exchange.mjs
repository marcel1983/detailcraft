#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-exchange.mjs — steel to and from other programs (sdnf.js, cis2-write.js, cis2-read.js, xch-out.js, xch-in.js): random pieces turned, mirrored and sloping go
 * out and come back as the same steel; hand-written records with every cardinal point, mirrored sections and other units; sections never exchanged without a word; bad files. Made-up models.
 *   node bin/test-detailcraft-exchange.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { sampleModel } = await load('sample.js'), { getProfile } = await load('profiles.js'), { toWorld } = await load('geom.js');
const { outItems } = await load('xch-out.js'), { writeSdnf, readSdnf } = await load('sdnf.js'), { writeCis2 } = await load('cis2-write.js'), { readCis2 } = await load('cis2-read.js'), I = await load('xch-in.js');
let pass = 0, fail = 0; const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' / ' + JSON.stringify(b));
const code = (f) => { try { f(); return ''; } catch (e) { return e.code || 'crash: ' + e.message; } };

/** Reads the items into an empty model, saying yes to what is asked. */
function into(got, o = {}) {
  const T = I.sectionTable(got.items, o.custom || []), { go, out } = I.ready(got.items, T), plan = I.planItems(go, T, o.custom || [], o), m = new Model(); let r; m.change('in', (tx) => { r = I.placeItems(tx, plan, {}); }); return { m, r, T, out, plan, b: build(m.state) };
}
/** The steel of a part as points: the corners of its section at both ends, and its holes. */
function shape(p) {
  const l = p.profile.kind === 'CHS' ? [[0, 0]] : p.profile.loops[0], pts = p.outline ? p.outline.pts.map(([x, y]) => toWorld(p.frame, x, y, 0, p.voff)) : [0, p.length].flatMap((x) => l.map(([u, v]) => toWorld(p.frame, x, u, v, p.voff)));
  const h = (p.holes || []).map((q) => toWorld(p.frame, q.x, q.face === 'web' ? 0 : q.y, q.face === 'web' ? q.y : 0, p.voff)); return { pts, h };
}
const cloudApart = (a, b) => (a.length !== b.length ? 1e9 : a.length ? Math.max(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))))) : 0);
function apart(b1, b2, holes = true) {   // the farthest corner of any piece from its like in the other model
  let worst = 0, lost = 0; const by = new Map(); for (const q of b2.parts) { const k = q.profileName; if (!by.has(k)) by.set(k, []); by.get(k).push({ q, s: shape(q) }); }
  for (const p of b1.parts) { const s = shape(p), l = (by.get(p.profileName) || []).map((x) => ({ x, d: Math.max(cloudApart(s.pts, x.s.pts), holes && p.profile.kind === 'PL' ? cloudApart(s.h, x.s.h) : 0) })).sort((a, b) => a.d - b.d)[0]; if (!l || l.d > 1) { lost++; if (VERBOSE) console.log('    ', p.profileName, l?.d); } else worst = Math.max(worst, l.d); }
  return { worst, lost };
}
let seed = 1234; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
function random(n) {
  const names = ['W16x26', 'C10x20', 'MC12x31', 'L6x4x3/8', 'HSS6x4x1/4', 'HSS6.625x0.280', 'WT6x25', 'IPE300', 'UPN200', 'PL12x200', 'PL20x350'], m = new Model();
  m.change('x', (tx) => { for (let i = 0; i < n; i++) { const a = [rnd(-3e4, 3e4), rnd(-3e4, 3e4), rnd(0, 2e4)], L = rnd(400, 9000), kind = i % 4, d = kind === 0 ? [0, 0, 1] : kind === 1 ? [1, 0, 0] : [rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)], s = Math.hypot(...d), e = a.map((v, j) => v + d[j] / s * L), name = names[i % names.length], plate = name[0] === 'P', back = i % 3 === 0;
    const id = tx.addMember({ type: plate ? 'plate' : kind === 0 ? 'column' : 'beam', profile: name, material: 'A36', name: 'x' + i, start: back ? e : a, end: back ? a : e, rotation: rnd(-180, 180), position: plate ? 'middle' : ['top', 'middle', 'bottom'][i % 3] }); if (plate && L > 400) { tx.addHole(id, { face: 'plate', x: 100, y: 40, d: 22 }); tx.addHole(id, { face: 'plate', x: 250, y: -40, d: 26, slot: { run: 30, a: 90 } }); } } });
  return m;
}
const FORMATS = [['sdnf', (o, b, x) => writeSdnf(o.items, x).text, (t) => readSdnf(t)], ['cis2', (o, b, x) => writeCis2(o.items, b, x).data, (t) => readCis2(t)]];
for (const [name, write, read] of FORMATS) {
  { const m = random(132), b = build(m.state), o = outItems(b, markParts(b)), g = read(write(o, b, { name: 'P' })), r = into(g), d = apart(b, r.b, name === 'cis2'); ok(r.r.ids.length === 132 && !r.r.failed.length && !r.out.length, name + ': 132 random pieces come back', r.r.ids.length); ok(!d.lost && d.worst < 0.02, name + ': the same steel at the same place, turned the same way', JSON.stringify(d)); eq(r.T.filter((q) => q.how !== 'same').length, 0, name + ': under the same section names'); ok(I.alreadyThere(r.plan, m.state.members).size > 40, name + ': known as there already by their lines'); eq(I.alreadyThere(r.plan, [], o.items).size, 132, name + ': and all by the steel'); }
  { const m = sampleModel(), b = build(m.state), k = markParts(b), o = outItems(b, k), g = read(write(o, b, { name: 'Sample' })), r = into(g), w = (q) => q.parts.reduce((n, p) => n + p.weight, 0); ok(Math.abs(w(b) - w(r.b)) < 0.05, name + ': the sample weighs the same', w(b) + ' / ' + w(r.b)); eq(new Set(g.items.map((q) => q.mark)), new Set(b.parts.map((p) => k.partMark.get(p.id))), name + ': with its marks'); eq([...new Set(g.items.map((q) => q.grade))].sort(), [...new Set(b.parts.map((p) => p.material))].sort(), name + ': and grades'); ok(g.items.length === b.parts.length, name + ': every piece'); }
  { const m = sampleModel(), b = build(m.state), few = new Set(b.parts.slice(0, 4).map((p) => p.id)), k = markParts(b); eq(read(write(outItems(b, k, { ids: few }), b, {})).items.length, 4, name + ': the picked pieces alone'); const o = outItems(b, k, { sheets: false }); ok(o.left.sheets.length === 14 && read(write(o, b, {})).items.length === 11, name + ': without the plates of connections when asked'); const g = read(write(outItems(b, k), b, { names: (s) => (s === 'W12x50' ? 'SPECIAL 12' : s) })), T = I.sectionTable(g.items); ok(T.find((q) => q.name === 'SPECIAL 12')?.how === 'none', name + ': the name written is the one asked for'); eq(I.sectionTable(g.items, [], { 'SPECIAL 12': 'W12x50' }).find((q) => q.name === 'SPECIAL 12').to, 'W12x50', name + ': and read back by the names remembered'); }
}
{ // what they cannot hold is counted, and nothing else changes
  const m = new Model(); m.change('x', (tx) => { const a = tx.addMember({ type: 'beam', profile: 'W14x30', start: [0, 0, 0], end: [4000, 0, 0] }), c = tx.addMember({ type: 'beam', profile: 'W14x30', start: [0, 2000, 0], end: [4000, 2000, 0] }), q = tx.addMember({ type: 'plate', profile: 'PL12x300', start: [0, 4000, 0], end: [2000, 4000, 0] }); const by = (id) => tx.s.members.find((x) => x.id === id); by(a).curve = { rise: 200, axis: 'strong' }; by(c).cuts = [{ id: 'k900', kind: 'cope', end: 'start', side: 'top', length: 100, depth: 40, r: 10 }]; by(q).bends = [{ at: 800, angle: 90, r: 18 }]; tx.addMember({ type: 'beam', profile: 'W14x30', name: 'Una marca larguísima de más de veinticuatro letras', start: [0, 6000, 0], end: [4000, 6000, 0] }); });
  const b = build(m.state), o = outItems(b, markParts(b)); eq([o.left.rolled.length, o.left.bent.length, o.left.cuts.length, o.items.length], [1, 1, 1, 2], 'curved and bent steel stays out, copes are told'); const long = markParts(b); long.partMark.set(b.parts.at(-1).id, 'Una marca larguísima de más de 24 letras'); eq(writeSdnf(outItems(b, long).items, {}).report.trimmed, 1, 'a mark the format has no room for is told');
}

// ---- hand-written records
const sdnf = (rows, unit = 'feet', kind = 10) => ['Packet 00', '"SDNF Version 3.0"', '"x"', '""', '"P"', '"Job"', '"1/2/2026" "10:00"', '0 ""', '"aisc"', '""', 'Packet ' + kind, '"' + unit + '" ' + rows.length, ...rows.flat()].join('\n') + '\n';
const rec = ({ id = 1, cp = 5, type = 'beam', mark = 'B1', section = 'W16X26', grade = 'A992', rot = 0, mx = 0, my = 0, up = [0, 0, 1], a = [0, 0, 0], b = [10, 0, 0], off = '0 0 0 0 0 0' }) => [`${id} ${cp} 0 1 "${type}" "${mark}" 0`, `"${section}" "${grade}" ${rot} ${mx} ${my}`, [...up, ...a, ...b, 0, 0].join(' '), '0 0', off, '0 '.repeat(11) + '0', '0 "" 0 "" "" "" "" 0 0', '0 '.repeat(11) + '0', '0 0 0 0 0 0 0', '0 0 0 0 0 0'];
const box = (b, i = 0) => { const pts = shape(b.parts[i]).pts, r = (f, j) => Math.round(f(...pts.map((p) => p[j])) * 10) / 10; return [r(Math.min, 1), r(Math.max, 1), r(Math.min, 2), r(Math.max, 2)]; };
{
  const p = getProfile('W16x26'), w = p.width / 2, h = p.depth / 2, r1 = (v) => Math.round(v * 10) / 10 + 0;
  for (let cp = 1; cp <= 9; cp++) {   // seen from the end toward the start (x to the eye): z up, y to the right for a piece along x
    const r = into(readSdnf(sdnf([rec({ cp })]))), up = 1 - Math.floor((cp - 1) / 3), got = box(r.b); eq(got.slice(2), [r1(up * h - h), r1(up * h + h)], 'cardinal point ' + cp + ': up and down'); eq(Math.abs(got[0] + got[1]) < 0.2 ? 'middle' : 'side', (cp - 1) % 3 === 1 ? 'middle' : 'side', 'cardinal point ' + cp + ': across');
  }
  const a = box(into(readSdnf(sdnf([rec({ cp: 1 })]))).b), b = box(into(readSdnf(sdnf([rec({ cp: 1 })])), { fromStart: true }).b); eq([a[0], a[1]], [-b[1] + 0, -b[0] + 0], 'read as seen from the start, left is right');
  eq(box(into(readSdnf(sdnf([rec({ a: [0, 0, 1], b: [120, 0, 1] })], 'inches'))).b).slice(2), [r1(25.4 - h), r1(25.4 + h)], 'inches'); eq(box(into(readSdnf(sdnf([rec({ a: [0, 0, 100], b: [3000, 0, 100] })], 'mm'))).b).slice(2), [r1(100 - h), r1(100 + h)], 'millimeters');
  ok(box(into(readSdnf(sdnf([rec({ rot: 90 })]))).b).every((v, i) => Math.abs(v - [-h, h, -w, w][i]) < 0.11), 'turned a quarter'); const side = (o) => { const q = into(readSdnf(sdnf([rec({ section: 'C10X20', ...o })]))).b.parts[0], pts = shape(q).pts; return Math.sign(pts.reduce((s, v) => s + v[1], 0) / pts.length); };
  ok(side({}) !== 0 && side({ my: 1 }) !== side({}) && side({ mx: 1 }) === side({}) && side({ rot: 180 }) !== side({}), 'a mirrored channel faces the other way, and so does one turned half round'); eq(readSdnf(sdnf([rec({ mx: 1 })])).notes.map((n) => n.key), ['mirror'], 'a mirrored one is told');
  eq(readSdnf(sdnf([rec({ cp: 12 })])).notes.map((n) => n.key), ['cp'], 'an unknown cardinal point is told'); const flat = into(readSdnf(sdnf([rec({ up: [1, 0, 0] })]))); ok(flat.plan[0].unsure === true, 'a piece whose turn is not said is marked');
  eq(into(readSdnf(sdnf([rec({ type: 'column', b: [0, 0, 10], up: [0, 1, 0] })]))).m.state.members[0].type, 'column', 'a column by the word of the file'); eq(into(readSdnf(sdnf([rec({ type: '', b: [6, 0, 8], up: [0, 1, 0] })]))).m.state.members[0].type, 'brace', 'a sloping one without a word is a brace');
}

// ---- sections: never another one without a word
{
  const T = (section, dims, kept) => I.sectionTable([{ kind: 'member', section, dims }], [], kept)[0]; eq([T('W16X26').how, T('w16x26').to], ['same', 'W16x26'], 'the same name in other letters'); eq([T('TS4X4X0.25').how, T('TS4X4X0.25').to], ['like', 'HSS4x4x1/4'], 'written another way: it waits for a yes'); eq([T('W16X27').how, T('W16X27').to], ['none', ''], 'one that is not there is not made into the next one');
  const it = { kind: 'member', section: 'TS4X4X0.25', start: [0, 0, 0], end: [1000, 0, 0] }, t = I.sectionTable([it]); eq(I.ready([it], t).out.map((q) => q.why), ['like'], 'and stays out until then'); t[0].how = 'kept'; eq(I.ready([it], t).go.length, 1, 'a yes lets it in'); ok(T('W16X26', { kind: 'I', d: 500 }).differs.length === 1 && !T('W16X26', { kind: 'I', d: 399 }).differs.length, 'sizes that are not those of the catalog are told');
  const own = I.ownFrom('BUILT 500', { kind: 'I', d: 500, bf: 200, tw: 10, tf: 16 }); ok(own?.name === 'BUILT 500' && !I.ownFrom('X', { kind: 'I', d: 500 }) && !I.ownFrom('X', null), 'a section from the sizes in the file, only when they are all there');
  const item = { kind: 'member', section: 'BUILT 500', start: [0, 0, 0], end: [3000, 0, 0], up: [0, 0, 1], cp: 5 }, tt = I.sectionTable([item]); Object.assign(tt[0], { to: own.name, how: 'own', own }); const m = new Model(), before = m.toJSON(); let r; m.change('in', (tx) => { r = I.placeItems(tx, I.planItems([item], tt, [own]), { custom: [own] }); }); eq([r.ids.length, m.state.profiles.length, m.member(r.ids[0]).profile], [1, 1, 'BUILT 500'], 'it goes into the model with the piece'); m.undo(); eq(JSON.parse(m.toJSON()).members, JSON.parse(before).members, 'and one undo takes all of it back'); eq(m.state.profiles.length, 0, 'the section too');
  const far = I.ready([{ kind: 'member', section: 'W16x26', start: [2e7, 0, 0], end: [2e7, 5e3, 0] }, { kind: 'member', section: 'W16x26', start: [0, 0, 0], end: [0, 0, 0] }, { kind: 'member', section: 'W16x26', start: [NaN, 0, 0], end: [0, 0, 5] }], I.sectionTable([{ kind: 'member', section: 'W16x26' }])); eq(far.out.map((q) => q.why), ['far', 'short', 'far'], 'far away, without length, without a place');
}

// ---- bad files
{
  const good = sdnf([rec({}), rec({ id: 2 })]); eq(code(() => readSdnf('hello')), 'kind', 'no such file'); eq(code(() => readSdnf('')), 'kind', 'an empty one'); eq(code(() => readSdnf(good.replace('"feet"', '"cubits"'))), 'units', 'an unknown unit');
  const cut = readSdnf(good.slice(0, good.length * 0.65)); ok(cut.items.length === 1 && cut.notes.some((n) => ['broken', 'count'].includes(n.key)), 'cut short: what is whole is read, the rest told', JSON.stringify(cut.notes)); ok(readSdnf(good.replace('"feet" 2', '"feet" 900000000')).items.length === 2, 'a count that is not true');
  for (const x of ['1e999', 'nan', '-', '"'.repeat(3)]) { const w = code(() => { const g = readSdnf(good.replace('10 0 0 0 0', x + ' 0 0 0 0')); I.ready(g.items, I.sectionTable(g.items)); }); ok(!/crash/.test(w), 'a number that is none: ' + x, w); }
  let t = Date.now(); readSdnf('Packet 00\n' + '"'.repeat(2e6) + '\n' + 'Packet 10\n"feet" 5\n' + '1 '.repeat(1e6)); ok(Date.now() - t < 4000, 'long odd lines in time', Date.now() - t + ' ms');
  const m = sampleModel(), b = build(m.state), txt = new TextDecoder().decode(writeCis2(outItems(b, markParts(b)).items, b, { name: 'P' }).data), by = (s) => new TextEncoder().encode(s); ok(/^[\x20-\x7e\r\n]*$/.test(txt) && !/NaN|undefined/.test(txt), 'CIS/2: plain letters and numbers'); eq(code(() => readCis2(by('hello'))), 'broken', 'no such file');
  eq(code(() => readCis2(by(txt.replace(/STRUCTURAL_FRAME_SCHEMA/g, 'AUTOMOTIVE_DESIGN')))), 'kind', 'a STEP file of solids is not one'); for (const f of [0.2, 0.5, 0.9]) ok(!/crash/.test(code(() => readCis2(by(txt.slice(0, txt.length * f))))), 'cut at ' + f);
  let odd = 0; for (let i = 0; i < 60; i++) { const s = txt.replace(/#(\d+)/g, (q, n) => (rnd() < 0.01 ? '#' + Math.floor(rnd(1, 900)) : q)); if (/crash/.test(code(() => { const g = readCis2(by(s)); const T = I.sectionTable(g.items), { go } = I.ready(g.items, T); I.planItems(go, T); }))) odd++; } eq(odd, 0, 'references that lead nowhere or in a circle are no crash');
}
{ // a large one in time
  const m = new Model(); m.change('x', (tx) => { for (let i = 0; i < 4000; i++) tx.addMember({ type: 'beam', profile: 'W16x26', start: [i % 100 * 3000, Math.floor(i / 100) * 3000, 0], end: [i % 100 * 3000 + 2500, Math.floor(i / 100) * 3000, 0] }); }); const b = build(m.state), k = markParts(b), o = outItems(b, k);
  for (const [name, write, read] of FORMATS) { const s = Date.now(), r = into(read(write(o, b, {}))); ok(r.r.ids.length === 4000 && Date.now() - s < 15000, name + ': 4,000 pieces out and in', Date.now() - s + ' ms'); }
}
console.log(`\ntest-detailcraft-exchange: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
