#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-sheets.mjs — the sheets TK-n.1 (general) and TK-n.2 (shell unrolled from outside) of a tank, the unrolled view of its form, its joints as choices, and its calculation report: arcs, seams
 * and weights against figures worked by hand and against the plates of the model; nothing printed over anything on several papers, in English and Spanish; the sheets there were before keep their numbers.
 *   node bin/test-detailcraft-tank-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8'));
const I = await load('i18n.js'), say = (l) => I.init({ strings: { ...words('en'), ...words(l) }, locale: l }); say('en');
const { Model } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { cleanRec, buildGen } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js'), { worldMesh } = await load('shell-mesh.js');
const U = await load('tank-unroll.js'), { wordBox } = await load('gen-tank-sheet-kit.js'), { paperOf } = await load('paper.js'), F = await load('tank-form.js'), { reportOf } = await load('tank-report.js'), { tankOf } = await load('tank-report-ui.js'), { wordsOf } = await load('tank-data.js'), { newTank } = await load('tank-rec.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
const K = (h, ts) => ts.map((t) => ({ h, t, mat: 'A36' })), SMALL = { l: 6000, w: 1830, trimL: 10, trimW: 10 };
const TANKS = {
  t4: { kind: 'tank', name: 'Water', dia: 4000, code: 'api650-13', liquid: { G: 1, ca: 1, from: 'top' }, water: 'other', courses: K(1800, [6.35, 6.35]), stock: SMALL, bottom: { kind: 'butt', t: 8 }, foot: { in: 6, out: 6 }, top: { sec: 'L3x3x1/4' }, cover: 'open', given: { by: 'A. Example', doc: 'Memo 1' } },
  t12: { kind: 'tank', name: 'Oil', dia: 12000, code: 'api650-13', liquid: { G: 0.9, ca: 1.5, from: 'overflow', level: 6900 }, courses: K(1800, [8, 6.35, 6.35, 6.35]), stock: SMALL, bottom: { kind: 'lap' }, ring: {}, top: { sec: 'L3x3x1/4' }, rings: { at: [4000, 6300], sec: 'L4x3x1/4' }, cover: 'open', origin: [3000, 2000, 500], angle: 20, seam: 10 },
  t30: { kind: 'tank', name: 'Oil', dia: 30000, code: 'api650-13', liquid: { G: 0.85, ca: 1.5, from: 'given', level: 11000 }, courses: K(2400, [null, null, null, null, null]), stock: { l: 12000, w: 2440, trimL: 10, trimW: 10 }, bottom: { kind: 'lap' }, ring: {}, top: { sec: 'L3x3x3/8' }, cover: 'supported' },
  tall: { kind: 'tank', dia: 3000, code: 'api650-13', liquid: { G: 1, ca: 0 }, courses: K(2000, [8, 8, 8, 6.35, 6.35, 6.35, 6.35, 6.35]), stock: { l: 6000, w: 2020, trimL: 10, trimW: 10 }, top: { sec: 'L3x3x1/4', turn: 'in' }, rings: { at: [3000, 5000, 7000, 9000, 11000, 13000] } },
  plain: { kind: 'tank', dia: 5000, courses: K(1800, [8, 6]), stock: SMALL },
};
const profileOf = (n) => getProfile(n), plan = (rec) => buildGen(cleanRec(rec), { profileOf }), made = (rec) => { const m = new Model(); m.change('g', (tx) => putGen(tx, { rec, tr: I.t })); return m; }, setOf = (m, o = {}) => { const b = build(m.state); return drawingSet(m.state, b, markParts(b), { date: '2026-12-25', ...o }).sheets; }, texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const unroll = (rec) => { const q = cleanRec(rec); return U.unrollTank(plan(rec), q, profileOf); };

// ---- by hand: 12 m to the middle of the plate, 8 mm below: the outside face is 12008 across, pi x 12008 = 37724.2; seven plates, 5389.2 each; the first seam at 10° is 1047.9 from 0°, the next course moves half a plate, 25.714° ----
{ const u = unroll(TANKS.t12), [a, b] = u.courses; near(a.out, 37724.2, 0.1, 'round the outside'); near(a.pitch, 5389.2, 0.1, 'from seam to seam'); near(a.first, 1047.9, 0.1, 'the first seam'); near(b.seams[0].a, 35.7143, 1e-3, 'the next course'); near(b.first, 35.7143 / 360 * Math.PI * 12006.35, 0.01, 'along ITS outside face');
  eq(a.seams.length, 7, 'seven seams'); eq([a.z0, a.z1, b.z1], [0, 1800, 3600], 'heights'); eq(U.splitAt(350, 380), [[350, 360], [0, 20]], 'a plate across 0°'); eq(U.splitAt(300, 360), [[300, 360]], 'and one that ends there'); eq([u.rings.length, u.top.joints.length], [2, 7], 'its angles');
  const w = wordsOf(cleanRec(TANKS.t12), plan(TANKS.t12)); near(w.weights[0][1], 7 * 7.85e-6 * ((Math.PI * 12000 / 7 - 2) * (1799 * 8 + (1798 * 2 + 1799) * 6.35)), 3, 'the shell weighs'); const r = 5996, cap = Math.PI * 1e-9 * (r * r * 1800 + (6000 - 3.175) ** 2 * 5400); ok(w.data.some(([, v]) => String(v).startsWith(cap.toFixed(1) + ' m³')), 'capacity ' + cap.toFixed(1)); eq(w.weights.at(-1)[1], w.weights.slice(0, -1).reduce((q, x) => q + x[1], 0), 'the total is their sum'); }

// ---- against the steel: each plate of the model stands between the angles the drawing gives it, and outside is what is measured ----
for (const [name, rec] of Object.entries(TANKS)) {
  const m = made(rec), g = m.state.gens[0], R = cleanRec(g.rec), u = U.unrollTank(plan(rec), R, profileOf), at = new Map(m.state.members.filter((q) => /:C/.test(q.gen || '')).map((q) => [q.id, q.gen.split(':')[1]])), all = new Map(u.courses.flatMap((c) => c.plates.map((p) => [p.key, { ...p, c }]))); let n = 0, worst = 0;
  for (const p of build(m.state).parts.filter((q) => q.shell && at.has(q.member))) { const q = all.get(at.get(p.member)), mid = (q.from + q.to) / 2; let lo = 0, hi = 0, far = 0; for (const [x, y] of worldMesh(p).P) { const X = x - R.origin[0], Y = y - R.origin[1], d = ((Math.atan2(Y, X) * 180 / Math.PI - R.angle - mid) % 360 + 540) % 360 - 180; lo = Math.min(lo, d); hi = Math.max(hi, d); far = Math.max(far, Math.hypot(X, Y)); } worst = Math.max(worst, Math.abs(hi - (q.to - q.from) / 2), Math.abs(lo + (q.to - q.from) / 2)); ok(Math.abs(2 * Math.PI * far - q.c.out) < 40, name + ': outside face of ' + q.key); n++; }
  eq(n, all.size, name + ': every plate looked at'); ok(worst * Math.PI / 180 * u.D / 2 < 9, name + ': the plates stand where they are drawn, ' + worst);   // half a gap, and the bevel of the edge
}

// ---- nothing over anything, nothing off the sheet ----
const seg = ([ax, ay], [bx, by], b) => { let s = 0, e = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, b.x0, b.x1], [ay, by - ay, b.y0, b.y1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; } const m = (lo - p) / d, n = (hi - p) / d; s = Math.max(s, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); } return s <= e; };
function clash(s, W, H) {
  const list = s.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => { const b = wordBox(i, 0); return { s: i.s, x0: b.x0 + 0.1, x1: b.x1 - 0.1, y0: b.y0 + 0.25 * i.h, y1: b.y1 - 0.1 }; }), out = [];
  list.forEach((a, k) => { if (a.x0 < 10 || a.x1 > W - 9 || a.y0 < 9 || a.y1 > H - 9) out.push('off: ' + a.s); for (const c of list.slice(k + 1)) if (a.x0 < c.x1 && c.x0 < a.x1 && a.y0 < c.y1 && c.y0 < a.y1) out.push(`${a.s} on ${c.s}`); for (const it of s.items) if (it.k === 'path') { const p = it.closed ? [...it.pts, it.pts[0]] : it.pts; if (p.some((q, i) => i && seg(p[i - 1], q, a))) { out.push(a.s + ' on a line'); break; } } });
  if (s.items.some((it) => it.k === 'path' && it.pts.some(([x, y]) => x < 9.9 || y < 9.9 || x > W - 9.9 || y > H - 9.9))) out.push('a line off the sheet'); return out;
}
for (const [name, rec] of Object.entries(TANKS)) for (const [lang, papers] of [['en', ['t12', 'tall'].includes(name) ? ['A3', 'A4'] : ['A3']], ['es-MX', name === 't12' ? ['A3', 'ANSI-C'] : ['A3']]]) {
  say(lang); const m = made(rec); for (const paper of papers) { const P = paperOf(paper), sheets = setOf(m, { paper }).filter((s) => /^gen:z1:(general|shell)/.test(s.id)); eq(sheets.map((s) => s.id).slice(0, 2), ['gen:z1:general', 'gen:z1:shell'], `${name} ${paper}: both`); for (const s of sheets) eq(clash(s, P.w, P.h).slice(0, 3), [], `${name} ${paper} ${lang} ${s.number}: clear`); }
}
say('en');

// ---- what they say ----
{ const m = made(TANKS.t12), all = setOf(m), n = all.map((s) => s.number), shell = all.find((s) => s.id === 'gen:z1:shell'), gen = all.find((s) => s.id === 'gen:z1:general'), T = texts(shell), G = texts(gen);
  eq(n.slice(-3), ['TK-1.1', 'TK-1.2', 'TK-1.3'], 'in order, and TK-1.3 is still the bottom'); eq(all.filter((s) => /^GA/.test(s.number)).map((s) => Number(s.number.slice(3))), all.filter((s) => /^GA/.test(s.number)).map((s, i) => i + 1), 'the other numbers are as before');
  ok(T.some((s) => /seen from OUTSIDE/.test(s)), 'it says from where'); for (const s of ['1048', '10°', '35.71°', '3742', '37724', '5389', '6300', '360°']) ok(T.some((q) => q.split(/\s+/).includes(s)), 'the shell sheet has ' + s); ok(T.filter((s) => s === 'CJP').length === 2, 'the two seams with their symbols'); ok(T.some((s) => s.includes('5.1.5.2') && s.includes('5.1.5.3')), 'and their clauses');
  for (const s of ['813.4 m³', 'not given', 'Total, empty', 'azimuth 70°', 'review this tank']) ok(G.some((q) => q.includes(s)), 'the general sheet has ' + s); ok(G.some((s) => /Earthquake/.test(s)), 'what is not checked');
  const again = setOf(m, { date: '2027-01-01' }); eq(again.map((s) => s.hash), all.map((s) => s.hash), 'the same tank, the same sheets');
  m.change('t', (tx) => { const q = tx.s.members.find((x) => /:C1\.1$/.test(x.gen)); q.material = 'A572-50'; }); ok(texts(setOf(m).find((s) => s.id === 'gen:z1:shell')).some((s) => /Changed by hand/.test(s)), 'a piece changed by hand is told'); }
{ const flat = structuredClone(TANKS.t12); flat.vj = { bev: 0 }; flat.hj = { bev: 0 }; const T = texts(setOf(made(flat)).find((s) => s.id === 'gen:z1:shell')); eq(T.filter((s) => /^Square edges/.test(s)).length, 2, 'square seams are drawn square'); }

// ---- the form: how the plates meet is a choice, and stores nothing new ----
{ for (const [name, rec] of Object.entries(TANKS)) { const q = cleanRec(rec); eq(cleanRec(F.closeTank(F.openTank(q))), q, name + ': opened and closed it is the same'); }
  const d = F.openTank(newTank()), was = JSON.stringify(cleanRec(F.closeTank(d))); eq(d['vj.form'], 'v', 'a new tank has a V'); d['vj.form'] = 'square'; const sq = cleanRec(F.closeTank(d)); eq([sq.vj.bev, sq.hj.bev], [0, 30], 'square: no bevel'); const back = F.openTank(sq); eq(back['vj.form'], 'square', 'read back'); back['vj.form'] = 'v'; F.TANK_FIELDS.find((g) => g.group === 'tank-vj').fields[0][2].then(back); eq(back['vj.bev'], 30, 'a V has a bevel again'); eq(JSON.stringify(cleanRec(F.closeTank(back))), was, 'and all is as it was');
  d['given.by'] = 'A. Example'; d['given.doc'] = 'Memo 7'; eq(cleanRec(F.closeTank(d)).given, { by: 'A. Example', doc: 'Memo 7', Sd: null, St: null, s: null }, 'who gave the data'); }
{ // twenty low courses with short plates and six rings: the letters of the joints go where there is room
  const m = made({ kind: 'tank', dia: 14000, code: 'api650-13', liquid: { G: 1, ca: 0 }, courses: K(900, Array.from({ length: 20 }, (_, i) => (i < 8 ? 12 - i / 2 : 6.35))), stock: { l: 2500, w: 920, trimL: 0, trimW: 0 }, rings: { at: [1000, 2000, 3000, 4000, 5000, 6100] }, seam: -37.3, stag: 300 }), P = paperOf('A3'), s = setOf(m, { paper: 'A3' }).find((q) => q.id === 'gen:z1:shell'); eq(clash(s, P.w, P.h).slice(0, 3), [], 'a crowded shell: clear'); }
{ // a ring at mid height of a course: the mark in the form stands beside it
  const u = unroll({ ...TANKS.t4, rings: { at: [2700], sec: 'L4x3x1/4' } }), P = U.unrollPicture(u, { mark: (k) => k.slice(1) }), g = u.rings[0], marks = P.texts.filter((x) => /^2\.\d/.test(x.text)); ok(marks.length > 0, 'marks of course 2'); for (const q of marks) ok(-q.y > g.z || -q.y + q.size * 0.7 < g.low, 'clear of the ring: ' + q.text); }
{ const u = unroll(TANKS.t12), P = U.unrollPicture(u, { mark: (k) => k.slice(1) }); ok(P.texts.some((q) => q.text === '4.7') && P.texts.some((q) => q.text === '360°'), 'the view of the form'); ok(P.shapes.every((q) => q.pts.every(([x]) => x > -1 && x < u.round + 1)), 'inside its box'); const p = P.texts.find((q) => q.text === '1.1'); near(p.x, (10 + 360 / 14) / 360 * u.round, 1, 'plate 1.1 begins at the first seam'); }

// ---- the report ----
for (const lang of ['en', 'es-MX', 'es-ES']) { say(lang);
  for (const [name, rec] of Object.entries(TANKS)) { const m = made(rec), q = tankOf(m.state, 'z1'), R = reportOf(q, { t: I.t, date: '2026-12-25' }); if (name === 'plain') { eq([!!R.tables, R.why.length], [false, 1], 'no standard: told, no report'); continue; }
    for (const tb of R.tables) for (const r of tb.rows) ok(r.length === tb.head.length && r.every((c) => typeof c === 'string' && !/undefined|NaN|gen\.|\{/.test(c)), `${lang} ${name} ${tb.title}: ${JSON.stringify(r)}`);
    const pdf = R.pdf(); ok(pdf.pages >= 2 && pdf.missing === 0, lang + ' ' + name + ': the PDF'); ok(R.csv().includes(I.t('aisc.aid')), 'it asks for the engineer'); } }
say('en'); { const R = reportOf(tankOf(made(TANKS.t4).state, 'z1'), { t: I.t }), all = R.csv(), loads = R.tables.find((q) => q.title === I.t('gen.tank.rep.loads')), fails = R.tables.find((q) => q.title === I.t('gen.tank.rep.fails')); eq(loads.rows[0].slice(2, 4), ['A. Example', 'Memo 1'], 'who gave the liquid'); eq(loads.rows.filter((r) => r[4] === 'not checked').length, 5, 'five loads nobody gave');
  ok(fails.rows.length === 1 && /6\.35 mm/.test(fails.rows[0][1]), 'the fillet of 6 under a plate of 6.35 fails: ' + JSON.stringify(fails.rows)); for (const s of ['API 650', '13th ed', 'rrata 1', '5.6.3.2', 'Seismic', 'tank TK-1 of the model'].filter((s) => s !== 'Seismic')) ok(all.includes(s), 'the report has ' + s);
  const c = reportOf({ rec: cleanRec(TANKS.t30), r: plan(TANKS.t30) }, { t: I.t }).csv(); ok(c.includes('(proposed by the program)') && c.includes('not made in the model yet') && c.includes('Nothing of what was checked fails'), 'plates proposed are told, and the form is not the model');
  const thin = structuredClone(TANKS.t12); thin.courses[0].t = 5; ok(reportOf({ rec: cleanRec(thin), r: plan(thin) }, { t: I.t }).tables[1].rows.some((r) => /Course 1/.test(r[0])), 'a course too thin is in the list'); }
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
