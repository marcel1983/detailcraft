#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-disc.mjs: a round plate rolled to a cylinder (shell-disc.js, shell.js rim), as the pad round a pipe: its pattern, its solid, its weight and middle against figures worked out
 * apart from the program, its files for cutting, its mark, mirror, turn, undo, and what is refused. DOM-free.   node tests/bin/test-detailcraft-shell-disc.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8')); I.init({ strings: words('en') });
const { cleanShell, shellOf } = await load('shell.js'), { meshOf, volumeOf } = await load('shell-mesh.js'), { discShell } = await load('shell-disc.js'), { layoutOf } = await load('shell-flat.js'), { mirrorShell, shellLines } = await load('shell-part.js');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { plateDxf } = await load('cutfile.js'), { writeNc1 } = await load('nc1.js'), { flatOf } = await load('pnest-parts.js'), { shopDrawing } = await load('shop.js'), { olderModel } = await load('older-copy.js'), { clashCheck } = await load('clash.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)?.slice(0, 300)} against ${JSON.stringify(b)?.slice(0, 300)}`), near = (a, b, m, by) => ok(Math.abs(a - b) <= by, `${m}: ${a} against ${b}`);
const disc = (r, d, hole = 0, t = 12) => { const q = discShell({ r, d, ops: hole ? [{ along: 0, up: 0, d: hole, aim: 'level' }, { along: (d + hole) / 4, up: 0, d: 6 }] : [] }), rec = cleanShell(q.shell); return { ...q, rec, V: shellOf(rec, q.H, t) }; };

// ---- the pattern and the solid ----
for (const [r, d, hole] of [[3012, 1055, 524], [3012, 585, 300], [15000, 220, 100], [3012, 600, 0], [500, 900, 300], [6007, 1000, 0]]) {
  const { rec, V, H } = disc(r, d, hole), say = `${d} on ${r}`; ok(rec && !V.bad, say + ': it can be made ' + JSON.stringify(V.bad)); if (V.bad) continue; near(V.L, d, say + ': as long', 1e-3); near(V.w, d, say + ': and as wide', 1e-3);
  const m = meshOf(V), area = Math.PI * d * d / 4, cut = V.ops.reduce((s, o) => s + (o.aim === 'flat' ? 9 * Math.PI : 0), 0); ok(m.edges.every((e) => e.f.length === 2), say + ': a closed solid'); near(volumeOf(m) / 12, V.area, say + ': its volume is its pattern by its thickness', V.area * 0.002);
  if (!hole) near(V.area, area, say + ': the area of a circle', 1); else { const w = V.ops[0].width, h = V.ops[0].height; near(h, hole, say + ': the hole is as high as the pipe', 0.02); ok(w >= 2 * r * Math.asin(hole / 2 / (r + 6)) - 0.3 && w < hole * 1.05, `${say}: and wider along the plate ${w}`); near(V.area, area - cut - Math.PI / 4 * w * h, say + ': less its holes', area * 1e-3); }
  // the far points of the rim, on the formed plate: up and down half a diameter, to the sides the arc of half a diameter
  const up = V.at(V.L / 2, V.w / 2), side = V.at(V.L, 0); near(up[2], H / 2 + d / 2, say + ': its top', 0.01); near(Math.hypot(up[0], up[1]), r, say + ': on the cylinder', 0.01); near(Math.abs(Math.atan2(side[1], side[0])) * r, d / 2, say + ': its side, along the arc', 0.02); near(side[2], H / 2, say + ': level', 0.01);
  if (!hole) { let s = 0, all = 0; for (let i = 0; i < 4000; i++) { const x = -d / 2 + d * (i + 0.5) / 4000, q = Math.sqrt(d * d / 4 - x * x); all += q; s += q * r * Math.cos(x / r); } near(V.c[0], s / all, say + ': its middle', 0.01); near(V.c[2], H / 2, say + ': half way up', 0.01); }
  const L = layoutOf(V).rows; ok(L.slice(1, -1).every((q) => Math.abs(q.a[0] - q.b[0]) < 1e-6 && Math.abs(q.len - 2 * Math.sqrt(d * d / 4 - (q.a[0] - d / 2) ** 2)) < 0.05), say + ': its lines to roll go from rim to rim'); ok(L[0].len < 0.01 && L.at(-1).len < 0.01, say + ': the first and the last are points');
}
{ const q = disc(6007, 1000).V, a = q.at(0, 0), b = q.at(q.L, 0); near(Math.hypot(...a.map((v, i) => v - b[i])), 2 * 6007 * Math.sin(500 / 6007), 'the same circle has a chord of', 0.02); }

// ---- the record ----
{
  const { shell, rec, H } = disc(3012, 685, 340); eq(cleanShell(JSON.parse(JSON.stringify(rec))), rec, 'cleaned twice it is the same'); eq(Object.keys(rec).at(-1), 'rim', 'the key is the last one');
  for (const [what, ch] of [['another kind', { rim: { ...shell.rim, kind: 'oval' } }], ['no size', { rim: { kind: 'round', at: 0, z: 5 } }], ['a text', { rim: 'round' }], ['true', { rim: true }], ['a list', { rim: [1] }], ['too large', { rim: { ...shell.rim, d: 1e9 } }], ['on a cone', { s1: { r: 2000 } }], ['with a gap', { gap: 2 }], ['with a bevel', { bev: { a: 30, face: 2 } }], ['with a cut end', { cut1: { tilt: 20, dir: 0 } }], ['off the axis', { off: [10, 0] }], ['on a square', { s0: { a: 6024, b: 6024, r: 20 } }]]) eq(cleanShell({ ...shell, ...ch }), null, what + ': not taken, nor made four-sided');
  eq(cleanShell({ ...shell, rim: undefined }).rim, undefined, 'without one it is a plate as before'); eq(shellOf(cleanShell({ ...rec, rim: { ...rec.rim, z: 100 } }), H, 12).bad?.code, 'rim-off', 'one that goes past the plate'); eq(shellOf(cleanShell({ ...rec, rim: { ...rec.rim, at: 90 } }), H, 12).bad?.code, 'rim-off', 'or is elsewhere'); eq(shellOf(cleanShell({ ...rec, ops: [{ at: 0, z: H / 2, d: 684, aim: 'flat' }] }), H, 12).bad?.code, 'op-edge', 'a hole too near its rim'); eq(discShell({ r: 100, d: 600 }), null, 'one that would go all round');
  const twice = mirrorShell(mirrorShell(rec)); eq([twice.rim, twice.ops, twice.to - twice.from], [rec.rim, rec.ops, rec.to - rec.from], 'mirrored twice it is the same');
}

// ---- in a model ----
const pad = (tx, o = {}) => { const q = o.rec || disc(3012, 685, 340).shell, H = disc(3012, 685, 340).H, id = tx.addMember({ type: 'plate', profile: 'PL12x100', material: 'A36', start: [0, 0, o.z || 0], end: [0, 0, (o.z || 0) + H], shell: structuredClone(q) }); return id; };
{
  const m = new Md.Model(); let a, b; m.change('x', (tx) => { a = pad(tx); b = pad(tx, { z: 2000 }); }); const text = m.toJSON(), B = build(m.state), p = B.parts.find((q) => q.member === a); eq(B.problems.map((q) => q.text), [], 'it builds'); eq([JSON.parse(text).version, Md.VERSION_OPEN], [48, 48], 'its file has the version of its own');
  const r = new Md.Model(); r.load(text); ok(r.toJSON() === text, 'opened and saved the same'); for (const v of [...Md.NOT_HERE, Md.VERSION_LAST + 1]) { let no = ''; try { Md.readModel({ ...JSON.parse(text), version: v }); } catch (e) { no = e.message; } ok(no, `a file of version ${v} is refused`); }
  { const j = JSON.parse(text); j.members[0].shell.rim.d = 'big'; const x = Md.readModel(JSON.stringify(j)); ok(!x.state.members.find((q) => q.id === a)?.shell && x.warnings.length, 'a file with a bad one: not taken, and told'); }
  { const n = new Md.Model(); n.change('x', (tx) => tx.addMember({ type: 'plate', profile: 'PL12x100', material: 'A36', start: [0, 0, 0], end: [0, 0, 500], shell: { kind: 'cone', s0: { r: 500 }, s1: { r: 500 }, from: 0, to: 90 } })); eq(JSON.parse(n.toJSON()).version, Md.VERSION_SCOPE, 'a rolled plate without one is written as before'); }
  near(p.weight, p.shell.area * 12 * 7.85e-6, 'its weight', 0.01); const k = markParts(B); eq(k.partMark.get(a), k.partMark.get(b), 'the same pad twice has one mark'); ok(olderModel(m, { built: B, marks: k }).why, 'there is no copy for 0.10');
  const was = JSON.stringify(m.state); m.change('d', (tx) => tx.updateMember(a, { shell: { ...m.member(a).shell, rim: { ...m.member(a).shell.rim, d: 600 } } })); near(build(m.state).parts.find((q) => q.member === a).shell.L, 600, 'made smaller', 1e-3); m.undo(); ok(JSON.stringify(m.state) === was, 'and back');
  // the mirror of a pad with its telltale on the level line is the same pad turned half round; with the hole up and to the side it is another
  const F = await load('shell-part.js'), partOf = (rec) => { const n = new Md.Model(); let id; n.change('x', (tx) => { id = pad(tx, { rec }); }); return build(n.state).parts.find((q) => q.member === id); }, sig = (rec) => F.shellForm(partOf(rec), 1).sig, s0 = disc(3012, 685, 340).rec, H = disc(3012, 685, 340).H, odd = cleanShell(discShell({ r: 3012, d: 685, ops: [{ along: 0, up: 0, d: 340, aim: 'level' }, { along: 200, up: 0, d: 6 }, { along: 60, up: 200, d: 20 }] }).shell);
  eq(sig(mirrorShell(s0)), sig(s0), 'the mirror image is the same piece'); ok(sig(mirrorShell(odd)) !== sig(odd), 'with two holes out of the middle it is another hand'); const up = cleanShell(discShell({ r: 3012, d: 685, ops: [{ along: 0, up: 0, d: 340, aim: 'level' }, { along: 0, up: 256.25, d: 6 }] }).shell); ok(sig(up) !== sig(s0), 'and with its small hole above instead of beside, it is rolled the other way: another piece');
  // the files for the machines
  const dxf = plateDxf(p, 'P1').split('\r\n'), at = (w) => dxf.filter((q) => q === w).length; ok(at('CUTOUTS') > 2 && at('FORMING') > 2, 'the cutting file has its holes and its lines to roll'); const bulges = dxf.flatMap((q, i) => (q === ' 42' ? [Number(dxf[i + 1])] : [])); eq(bulges.slice(0, 4).map((q) => q.toFixed(6)), Array(4).fill((Math.SQRT2 - 1).toFixed(6)), 'its rim is four quarters of a circle');
  const nc = writeNc1(p, { order: 'T', mark: 'P1', count: 1 }).split(/\r?\n/), ak = nc.slice(nc.indexOf('AK') + 1, nc.indexOf('AK') + 6).map((q) => q.trim().replace(/^v\s*/, '').split(/\s+/).map(Number)); ok(ak.slice(0, 4).every((q) => Math.abs(q[2] - 342.5) < 0.01), 'the machine file has its radius ' + JSON.stringify(ak)); ok(nc.filter((q) => q === 'IK').length === 2, 'and two cutouts');
  const f = flatOf(p); eq([f.L, f.W, f.shape.o.length, f.shape.i.length], [685, 685, 4, 2], 'it can be laid on a sheet');
  eq([...new Set(shellLines(p).map((q) => q.tag))], ['R+', 'R-', 'op+', 'op-'], 'the lines a weld can follow'); ok(shellLines(p, 'R-').length === 1 && Math.abs(shellLines(p, 'R-')[0].line.slice(1).reduce((s, q, i) => s + Math.hypot(...q.map((v, j) => v - shellLines(p, 'R-')[0].line[i][j])), 0) - Math.PI * 685 * (1 - 6 / 3012 / 2)) < 2, 'all round it, on the face toward the shell');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: { ...words('en'), ...words(l) }, locale: l }); const D = JSON.stringify(shopDrawing(p, { mark: 'P1', count: 2 }).items); ok(D.includes(words(l)['shell.is.disc'].split('{')[0].slice(0, 24)), l + ': its sheet says that it is round'); ok(!/undefined|NaN|shell\.\w+\.\w+|\{\w\}/.test(D), l + ': whole words ' + (D.match(/.{20}(undefined|NaN|shell\.\w+\.\w+|\{\w\}).{10}/) || [''])[0]); } I.init({ strings: words('en') });
}
{ // on the shell it lies on: touching is no clash, one that is rolled to another radius is
  const m = new Md.Model(), put = (r) => { m.change('x', (tx) => { tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [0, 0, -500], end: [0, 0, 1500], shell: { kind: 'cone', s0: { r: 3001 }, s1: { r: 3001 }, from: 330, to: 390 } }); const q = discShell({ r, d: 685 }); tx.addMember({ type: 'plate', profile: 'PL12x100', material: 'A36', start: [0, 0, 0], end: [0, 0, q.H], shell: q.shell }); }); const n = clashCheck(m.state, build(m.state)).clashes.length; m.undo(); return n; }; eq([put(3012), put(3006) > 0], [0, true], 'it lies on the shell without going into it');
}
console.log(`shell-disc: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
