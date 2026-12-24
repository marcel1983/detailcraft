#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-drawings.mjs — the drawings of rolled members: the figures a piece is rolled and checked by, its view as rolled on the part and the assembly drawing, the radius, chord and
 * rise on plans and elevations, what a project says of them, and the files made of the sheets.
 *   node bin/test-detailcraft-curve-drawings.mjs
 *
 * The figures are held against the geometry of circles worked out here, not against the engine: an arc of radius R and half angle h has the chord 2 R sin h and the rise R (1 − cos h).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js'), speak = (l) => I18n.init({ strings: { ...words('en'), ...(l === 'en' ? {} : words(l)) } }); speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), Rd = await load('roll-data.js'), Cd = await load('curve-dims.js'), Rv = await load('roll-view.js');
const D = await load('drawings.js'), Sh = await load('shop.js'), Dw = await load('dwgout.js'), Pdf = await load('pdf.js'), Pa = await load('paper.js'), Rs = await load('roll-set.js'), St = await load('dim-style.js'), Ss = await load('sheet-state.js'), { olderModel } = await load('older-copy.js');
const { partSolid, viewOf } = await load('solidview.js'), Is = await load('issue-copies.js'), { textWidth } = Pdf;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const RAD = Math.PI / 180;
const runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });
const put = (tx, profile, c, at = [0, 0, 4000], o = {}) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, [1, 0, 0]) : Sp.placeAt(c, at, [1, 0, 0], [0, 0, 1])), curve: c, ...o });
const arc = (tx, profile, rise, axis, y = 0, L = 8000) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', start: [0, y, 4000], end: [L, y, 4000], curve: { rise, axis } });
const model = (f) => { const m = new Md.Model(); let out; m.change('x', (tx) => { out = f(tx); }); return { m, out }; };
const figures = (f, o) => { const { m, out } = model(f), p = build(m.state).byId.get(out); return { p, d: Rd.rollFigures(p, o) }; };
const texts = (s) => s.items.filter((i) => i.k === 'text'), says = (s) => texts(s).map((i) => i.s).join('\n');
const INFO = { date: '2026-01-01', paper: 'A3' };
const setOf = (m, o = {}) => { const b = build(m.state), k = markParts(b), i = { ...INFO, state: m.state, ...o }; return [...D.drawingSet(m.state, b, k, i).sheets, ...Sh.shopSet(b, k, { ...i, model: 'Made-up' }).sheets]; };

const S1 = runs({ L: 1000 }, bend(3000, 60), bend(2000, 80, 'weak', -1), { L: 500 }), V1 = runs({ L: 700 }, bend(4000, 40, 'strong'), { L: 500 }, bend(5000, 30, 'weak', -1)), H1 = helix(1500, 200, 2400);
const G1 = runs({ L: 1200 }, bend(9000, 45), { L: 1200 });
/** A made-up model with one of each: a girder in plan with four beams on tabs, an S, one in two planes, a channel in a helix, a cambered arc with holes and a cope, one in plan, a ring. */
function sample() {
  const m = new Md.Model(), id = {};
  m.change('x', (tx) => {
    id.g = put(tx, 'W16x26', G1); id.s = put(tx, 'HSS6x6x3/8', S1, [0, -3000, 4000]); id.v = put(tx, 'W16x26', V1, [0, 12000, 4000]); id.h = put(tx, 'C10x20', H1, [13000, 0, 0]);
    id.a = arc(tx, 'W12x26', 400, 'strong', 16000); id.w = arc(tx, 'W12x26', -900, 'weak', 18000); id.c = put(tx, 'HSS6x6x3/8', runs(bend(1500, 300, 'strong')), [13000, 12000, 4000]);
    tx.addHole(id.a, { face: 'web', x: 1000, y: 0, d: 22 }); tx.addHole(id.g, { face: 'web', x: 5000, y: 50, d: 22 });
    tx.updateMember(id.a, { cuts: [{ kind: 'cope', end: 'start', side: 'top', length: 150, depth: 40 }] });
  });
  m.change('l', (tx) => (tx.setLevels || tx.setLevel).call(tx, [{ name: 'A', z: 3000 }, { name: 'B', z: 1500 }]));
  const g = build(m.state).byId.get(id.g);
  m.change('y', (tx) => { [0.12, 0.35, 0.55, 0.8].forEach((k, i) => { const q = Rd.placeAlong(g, g.length * k), beam = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: q.p, end: q.p.map((v, j) => v + q.u[j] * (i % 2 ? 3000 : -3000)) }); tx.addConnection({ type: 'sheartab', beam, end: 'start', column: id.g }); }); });
  return { m, id };
}

console.log('the figures');
for (const profile of ['W16x26', 'HSS6x6x3/8', 'C10x20', 'WT7x21.5']) for (const [axis, side] of [['strong', 1], ['strong', -1], ['weak', 1], ['weak', -1]]) {
  const c = 8000, r = 400, R = (c * c / 4 + r * r) / (2 * r), h = Math.asin(c / 2 / R), say = profile + ' ' + axis + ' ' + side, { p, d } = figures((tx) => arc(tx, profile, side * r, axis));
  near(d.chord, c, 0.01, say + ': chord'); near(d.rise, r, 0.01, say + ': rise'); near(d.dev, 2 * R * h, 0.01, say + ': developed length'); near(d.runs[0].R, R, 0.01, say + ': radius'); near(d.runs[0].angle, 2 * h / RAD, 1e-3, say + ': angle');
  near(d.runs[0].outer - d.runs[0].inner, axis === 'strong' ? p.profile.depth : p.profile.width, 0.01, say + ': its two faces'); eq([d.kind, d.axis, d.side], ['flat', axis, side], say + ': how it is bent');
  // a string between the corners of the inside face: a circle of its own
  const Ri = d.runs[0].inner, half = Ri * Math.sin(h), foot = Ri * Math.cos(h); eq([d.check.mode, d.check.face, d.check.both], ['string', 'in', false], say + ': checked with a string'); near(d.check.len, 2 * half, 0.02, say + ': the string');
  ok(d.check.rows.length % 2 === 1 && d.check.rows.every((q) => Math.abs(q.y - (Math.sqrt(Ri * Ri - (q.x - half) ** 2) - foot)) < 0.05), say + ': its offsets');
  const xs = d.check.rows.map((q) => q.x); ok(xs.every((x, i) => Math.abs(x - i * d.check.len / (xs.length - 1)) < 0.01), say + ': at even distances');
}
{
  const { d } = figures((tx) => put(tx, 'W16x26', G1)); eq(d.runs.map((r) => [Math.round(r.a), Math.round(r.b), r.R]), [[0, 1200, null], [1200, 8269, 9000], [8269, 9469, null]], 'runs and points of tangency'); eq(d.joints.map(Math.round), [1200, 8269], 'where they meet');
  near(d.chord, 2 * (9000 * Math.sin(22.5 * RAD) + 1200 * Math.cos(22.5 * RAD)), 0.05, 'the chord over straight ends'); near(d.rise, 9000 * (1 - Math.cos(22.5 * RAD)) + 1200 * Math.sin(22.5 * RAD), 0.05, 'and the rise');
  const s = figures((tx) => put(tx, 'HSS6x6x3/8', S1)).d; ok(s.check.both && s.check.rows.some((q) => q.y > 1) && s.check.rows.some((q) => q.y < -1), 'an S goes to both sides of the string');
  const v = figures((tx) => put(tx, 'W16x26', V1)).d; eq([v.kind, v.views.map((q) => q.key), v.check.face], ['space', ['elevation', 'plan'], 'center'], 'bent in two planes: two views, checked at its center line');
  ok(v.check.rows.every((q) => { const [a, b] = v.check.ends, l = Math.hypot(...b.map((x, i) => x - a[i])), e = b.map((x, i) => (x - a[i]) / l), w = q.p.map((x, i) => x - a[i]), k = w.reduce((n, x, i) => n + x * e[i], 0), off = Math.hypot(...w.map((x, i) => x - e[i] * k)); return Math.abs(k - q.x) < 0.01 && Math.abs(off - Math.hypot(q.y, q.z)) < 0.01; }), 'its two offsets are what it is off the line');
  const h = figures((tx) => put(tx, 'C10x20', H1)).d, L = 1500 * 200 * RAD; near(h.dev, Math.hypot(L, 2400), 0.05, 'a helix: its length'); near(h.helix.plan, L, 0.05, 'in plan'); near(h.helix.pitch, 2400 * 360 / 200, 0.05, 'its rise in a turn'); near(h.helix.climb, Math.atan(2400 / L) / RAD, 1e-3, 'its slope');
  near(h.helix.bar, 1500 / Math.cos(Math.atan(2400 / L)) ** 2, 0.1, 'the radius of the bar'); near(Math.abs(h.helix.twist), h.dev * Math.sin(2 * h.helix.climb * RAD) / 2 / 1500 / RAD, 0.05, 'its twist'); ok(h.helix.right && !figures((tx) => put(tx, 'C10x20', helix(1500, -200, 2400))).d.helix.right, 'and its hand');
  ok(h.check.rows.every((q) => Math.abs(Math.hypot(q.x, q.y) - 1500) < 0.02 && Math.abs(q.z - 2400 * q.turn / 200) < 0.02), 'its points are on the cylinder');
  const c = figures((tx) => put(tx, 'HSS6x6x3/8', runs(bend(1500, 300, 'strong')))).d; ok(c.check.mode === 'along', 'one that comes back over itself is measured along the piece');
  eq([3, 9, 10, 21, 99, 0].map((n) => Rd.pointsFor(8000, n)), [3, 9, 11, 21, 21, 11], 'as many points as asked, odd, or worked out'); eq(figures((tx) => arc(tx, 'W16x26', 400, 'strong'), { offsets: 7 }).d.check.rows.length, 7, 'seven when seven are asked for');
  ok(Rd.rollFigures(build(model((tx) => tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: [0, 0, 0], end: [5000, 0, 0] })).m.state).parts[0]) === null, 'none for a straight one');
}
{
  // a cope of a rolled member is in its solid, so in every view made of it
  const lines = (cuts) => { const { p } = figures((tx) => { const id = arc(tx, 'W12x26', 400, 'strong'); if (cuts) tx.updateMember(id, { cuts }); return id; }), d = Rd.rollFigures(p), v = d.views[0], pts = partSolid(p).edges.filter((e) => e.sharp).flatMap((e) => [e.a, e.b]).map((q) => Rd.spotOn(p, q)); return { p, pts, v }; };
  const cope = lines([{ kind: 'cope', end: 'start', side: 'top', length: 150, depth: 40 }]), bare = lines(null), dp = cope.p.profile.depth / 2, most = (q, s) => Math.max(...q.pts.filter((x) => x.s < s).map((x) => x.v));
  near(most(bare, 100), dp, 1, 'without a cope it is as deep as its section'); near(most(cope, 100), dp - 40, 1.5, 'with it 40 less at the start'); near(Math.max(...cope.pts.map((x) => x.v)), dp, 1, 'and whole past it');
}

console.log('the view as rolled');
const { m, id } = sample(), all = setOf(m), by = new Map(all.map((s) => [s.id, s])), b0 = build(m.state), k0 = markParts(b0);
{
  const shop = (q) => 'shop:' + k0.partMark.get(q), asm = (q) => 'assembly:' + k0.asmMark.get(q);
  for (const [name, q] of Object.entries(id)) for (const [kind, base] of [['part', shop(q)], ['assembly', asm(q)]]) {
    const own = by.get(base), on = by.get(base + ':r1'), s = on || own, D0 = Rd.rollFigures(b0.byId.get(q)), say = name + ' ' + kind;
    ok(own && s.items.some((i) => i.vw === 'rolled'), say + ': drawn as rolled, here or on its own sheet'); if (!own) continue;
    if (on) ok(on.number.endsWith(' R') && says(own).replace(/\s+/g, ' ').includes('sheet ' + on.number), say + ': the drawing says which sheet');
    ok(!/undefined|NaN|roll\./.test(says(s) + says(own)) && s.items.every((i) => i.k !== 'path' || i.pts.every((p) => p.every(Number.isFinite))), say + ': no holes in its words or lines');
    // undistorted, at the scale it says: the steel is as wide and as high as the piece
    const n = Number(/1:([\d.]+)/.exec(texts(s).find((i) => i.vw === 'rolled' && /^AS ROLLED/.test(i.s)).s)[1]), P = s.items.filter((i) => i.vw === 'rolled' && i.k === 'path' && i.w === 0.35 && i.pts.length > 1 && !i.dim).flatMap((i) => i.pts), V = D0.views[0];
    const want = [V.R, V.U].map((d) => { const x = partSolid(b0.byId.get(q)).edges.flatMap((e) => [e.a, e.b]).map((p) => p.reduce((t, c, i) => t + c * d[i], 0)); return (Math.max(...x) - Math.min(...x)) / n; }), got = [0, 1].map((i) => Math.max(...P.map((p) => p[i])) - Math.min(...P.map((p) => p[i])));
    ok(got.every((g, i) => Math.abs(g - want[i]) < 6 + 0.02 * want[i] && g > want[i] - 0.6), say + ': to scale: ' + got.map((g) => g.toFixed(1)) + ' of ' + want.map((g) => g.toFixed(1)));
    const t0 = says(s), len = St.lenText; ok(t0.includes(len(D0.dev)) && (D0.helix ? t0.includes('THE HELIX') && /bender has to confirm/.test(t0 + says(own)) : t0.includes(len(D0.chord)) && D0.runs.filter((r) => r.R).every((r) => [r.R, r.inner, r.outer].every((v) => t0.includes(len(v))))), say + ': radii, chord and developed length are on it');
    const row = texts(s).filter((i) => i.vw === 'rolled:tables').map((i) => i.s); ok(D0.check.rows.every((r) => row.includes(len(r.x)) && row.includes(len(r.y))), say + ': and every offset');
  }
  // what is welded to it: along the piece and off the string
  const s = by.get(asm(id.g) + ':r1') || by.get(asm(id.g)), g = b0.byId.get(id.g), D0 = Rd.rollFigures(g), tabs = b0.parts.filter((p) => p.kind !== 'member' && p.conn), row = texts(s).filter((i) => i.vw === 'rolled:tables').map((i) => i.s);
  ok(tabs.length === 4 && tabs.every((p) => { const c = partSolid(p).ends.flatMap((e) => e.loops[0]), mid = c[0].map((_, i) => c.reduce((n, q) => n + q[i], 0) / c.length), at = Rd.spotOn(g, mid); return [0, 1, -1].some((e) => row.includes(St.lenText(Math.round(at.s) + e))); }), 'each tab where it is along the piece');
  eq(new Set(s.marks.filter((q) => q.kind === 'mark' && tabs.some((p) => p.id === q.id)).map((q) => q.id)).size, 4, 'each tab has its mark in the view'); ok(s.marks.some((q) => q.kind === 'weld' && q.view === 'rolled'), 'and its weld');
  ok(!all.some((q) => /3D view shows/.test(says(q))), 'no sheet sends the reader to the 3D view'); ok(by.get(asm(id.g)).items.some((i) => i.k === 'text' && i.s.includes('these views show it as cut')), 'the other views say they show it as cut');
  const pl = { ...g, id: 'x' }; ok(Rv.rolledOf({ part: { ...pl, curve: null } }, D.KIT || {}) === null, 'nothing of a straight one');
}
{
  // on every size of paper, the title block in the corner and down the side, in three languages: inside the frame, no word on another
  const box = (i) => { if (i.k === 'circle') return [i.c[0] - i.r, i.c[1] - i.r, i.c[0] + i.r, i.c[1] + i.r]; const w = i.k === 'text' && textWidth(i.s, i.h, i.bold), dx = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0), q = i.k === 'path' ? i.pts : [[dx, 0], [dx + w, 0], [dx + w, i.h * 0.7], [dx, i.h * 0.7]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]); return [Math.min(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[0])), Math.max(...q.map((p) => p[1]))]; };
  const bad = []; let n = 0, there = 0;
  for (const [block, l, sizes] of [['corner', 'en', Pa.PAPER_KEYS], ['side', 'es-MX', ['A3', 'A1', 'ANSI-D']], ['corner', 'es-MX', ['A4', 'A3', 'A1']], ['corner', 'es-ES', ['A3', 'ANSI-B']]]) { speak(l); for (const paper of sizes) {
    const p = Pa.paperOf(paper);
    for (const s of setOf(m, { paper, block })) {
      if (!s.items.some((i) => /^rolled/.test(i.vw || ''))) continue; n++;
      const at = [l, block, paper, s.id].join(' '), mine = s.items.filter((i) => /^rolled/.test(i.vw || '')), t0 = mine.filter((i) => i.k === 'text'); there++;
      if (mine.map(box).some((q) => q[0] < 9.9 || q[1] < 9.9 || q[2] > p.w - 9.9 || q[3] > p.h - 9.9)) bad.push(at + ' out of the frame');
      const w = texts(s).map((i) => [box(i), i]); for (const i of t0) { const a = box(i); for (const [q, j] of w) if (j !== i && a[0] < q[2] - 0.3 && a[2] > q[0] + 0.3 && a[1] < q[3] - 0.3 && a[3] > q[1] + 0.3) bad.push(at + ': ' + i.s + ' on ' + j.s); }
    }
  } }
  speak('en'); ok(n > 200 && !bad.length, 'every size, side and language: ' + n + ' sheets; ' + bad.length + ' ' + [...new Set(bad)].slice(0, 12).join(' | '));
}

{
  // each is issued on its own, and nothing is written on its table of revisions
  const { m: q } = sample(), Iss = await load('issues.js'), sheets = () => setOf(q, { issues: q.state.issues }), roll = sheets().filter((s) => s.id.endsWith(':r1')), one = roll.find((s) => s.id.startsWith('shop:')), base = one.id.replace(':r1', '');
  const issue = (ids, force) => { const s = sheets(); q.change('i', (tx) => tx.addIssues(Iss.planIssue(s, q.state.issues, ids(s), { date: '2026-12-21', note: 'Issued for fabrication', force }))); };
  issue(() => [one.id]); let now = sheets(), a = now.find((s) => s.id === one.id), b = now.find((s) => s.id === base); ok(a.rev === 'A' && !b.rev && /A/.test(texts(a).filter((i) => !i.vw).map((i) => i.s).join(' ')), 'issued alone it is rev A, its part drawing is not issued'); ok(a.hash === one.hash, 'and it is the same drawing');
  for (let i = 0; i < 4; i++) issue((s) => s.filter((x) => /^(shop|assembly):/.test(x.id)).map((x) => x.id), true); now = sheets();
  const box = (i) => { const w = textWidth(i.s, i.h, i.bold), x = i.align === 'center' ? i.x - w / 2 : i.align === 'right' ? i.x - w : i.x; return i.rot ? null : [x, i.y, x + w, i.y + 0.7 * i.h]; }, bad = [];
  for (const s of now.filter((x) => x.items.some((i) => /^rolled/.test(i.vw || '')))) { const w = texts(s).map((i) => [box(i), i]).filter((x) => x[0]); for (const [c, i] of w) if (/^rolled/.test(i.vw || '')) for (const [d, j] of w) if (i !== j && c[0] < d[2] - 0.3 && c[2] > d[0] + 0.3 && c[1] < d[3] - 0.3 && c[3] > d[1] + 0.3) bad.push(s.id + ': ' + i.s + ' on ' + j.s); }
  ok(now.filter((s) => s.id.endsWith(':r1')).every((s) => s.rev && s.rev !== 'A') && !bad.length, 'issued five times, no word is on the table of revisions: ' + bad.slice(0, 6).join(' | '));
}

console.log('plans and elevations');
{
  const val = (s, vw) => s.dims.map((d) => d.value), plan = all.find((s) => s.id.startsWith('plan:')), t0 = says(plan);
  const g = Rd.rollFigures(b0.byId.get(id.g)), w = Rd.rollFigures(b0.byId.get(id.w)), a = Rd.rollFigures(b0.byId.get(id.a)); ok(plan, 'there is a plan');
  for (const [name, q] of [['the girder', g], ['the arc in plan', w]]) ok(val(plan).includes(Math.round(q.chord)) && val(plan).includes(Math.round(q.rise)) && t0.includes('R ' + St.lenText(q.runs.find((r) => r.R).R)), name + ': chord, rise and radius in plan');
  ok(t0.includes('R ' + St.lenText(a.runs[0].R) + ', RISE 400, L ' + St.lenText(a.dev)), 'one that rises is told in words there'); ok(all.some((s) => /^(plan|elevation):/.test(s.id) && /HELIX R 1500, TURN 200°, H 2400, L \d+/.test(says(s))), 'and the helix');
  const none = setOf(m, { dims: { ...St.DIM_DEFAULTS, curves: false } }).find((s) => s.id === plan.id); ok(!none.dims.some((d) => d.value === Math.round(w.chord) && d.dir === 'h') && says(none).includes('RISE 900, L ' + St.lenText(w.dev)), 'switched off: in words only');
  // a dimension along a slope: the length between its ends is what it says, square to itself when it is moved
  const slope = plan.items.filter((i) => i.dimRec?.dir === 'a'); ok(slope.length >= 2, 'some run along a slope');
  const sc = Number(/1:(\d+)/.exec(plan.scale)[1]); ok(slope.every((i) => { const l = Math.hypot(i.pts[1][0] - i.pts[0][0], i.pts[1][1] - i.pts[0][1]) * sc; return plan.dims.some((d) => Math.abs(d.value - l) < 1.5); }), 'each as long as it says');
  const grp = plan.adjust.groups.filter((q) => q.dir === 'a'); ok(grp.length === slope.length && grp.every((q) => q.n && Math.abs(Math.hypot(...q.n) - 1) < 1e-9), 'each can be taken hold of');
  const e = grp[0], starts = (s) => s.items.filter((i) => i.dimRec?.dir === 'a').map((i) => i.pts[0]), edit = (x) => { m.change('d', (tx) => tx.setDimEdit({ sheet: plan.id, key: e.key, ...x })); return setOf(m).find((s) => s.id === plan.id); };
  const was = starts(plan), s1 = edit({ shift: 7 }), at = starts(s1), gone = at.filter((q) => !was.some((w) => Math.hypot(q[0] - w[0], q[1] - w[1]) < 0.01));
  ok(gone.length === 1 && was.some((w) => [0, 1].every((i) => Math.abs(gone[0][i] - w[i] - 7 * e.n[i]) < 0.02)), 'moved 7 it is 7 off, square to itself'); eq(s1.dims.map((d) => d.value).sort(), plan.dims.map((d) => d.value).sort(), 'its figure stays');
  for (const q of plan.adjust.groups.filter((x) => x.dir === 'a' || x.sig === 'd900')) { const s4 = (m.change('d', (tx) => { tx.clearDimEdits(); tx.setDimEdit({ sheet: plan.id, key: q.key, shift: -9 }); }), setOf(m).find((s) => s.id === plan.id)); ok(!s4.adjust.lost.length && s4.hash !== plan.hash, q.key + ': can be moved'); }
  m.change('d', (tx) => tx.clearDimEdits());
  const s2 = edit({ hide: true }); eq(s2.dims.length, plan.dims.length - 1, 'hidden it is gone'); ok(s2.adjust.groups.some((q) => q.hidden && q.key === e.key), 'and can be shown again');
  m.change('d', (tx) => tx.clearDimEdits()); eq(setOf(m).find((s) => s.id === plan.id).hash, plan.hash, 'back in its place the sheet is as it was');
  const mk = plan.marks.find((q) => /:R1$/.test(q.id)); ok(mk, 'the radius is a mark of its own'); m.change('h', (tx) => tx.setSheetRecord('sheetEdits', { sheet: plan.id, kind: 'mark', key: mk.key, hide: true })); const s3 = setOf(m).find((s) => s.id === plan.id); ok(!s3.marks.some((q) => q.key === mk.key) && !s3.orphans?.length, 'which can be hidden'); m.change('h', (tx) => tx.dropSheetRecords('sheetEdits', m.state.sheetEdits.map((r) => r.id)));
  // twenty of them: each shape is dimensioned once
  const many = model((tx) => { for (let i = 0; i < 20; i++) arc(tx, 'W12x26', 900, 'weak', i * 1500); }).m, ps = setOf(many).find((s) => s.id.startsWith('plan:')); ok(ps && ps.dims.filter((d) => d.value === 8000).length <= 2, 'twenty alike are dimensioned once, not twenty times: ' + ps?.dims.filter((d) => d.value === 8000).length);
}
ok(typeof Cd.curveWords(Rd.rollFigures(b0.byId.get(id.g))) === 'string', 'its words');

console.log('what the project says of them');
{
  const bad = Ss.cleanSetup ? Ss.cleanSetup({ rollNote: '  ', dims: { curves: 'no', offsets: 8 } }) : null; ok(!Rs.usesRollSet({ sheetSetup: bad || {} }), 'a value that is not one is left out');
  const { m: q, id: at } = sample(), text = q.toJSON(), file = JSON.parse(text); eq(file.version, 14, 'runs and helices: the newest file');
  const plainArc = () => model((tx) => arc(tx, 'W12x26', 400, 'strong')).m, old = plainArc(), v0 = JSON.parse(old.toJSON()).version, f0 = old.toJSON(); ok(v0 < 14, 'an arc alone: the same file as before, ' + v0);
  for (const [what, set] of [['a tolerance', { rollNote: 'Within 6 mm of the curve' }], ['the points', { dims: { offsets: 7 } }], ['words instead of dimensions', { dimRules: { plan: { curves: false } } }]]) {
    const o = plainArc(); o.change('s', (tx) => tx.setSheetSetup(set)); const j = o.toJSON(), back = Md.readModel(j); eq(JSON.parse(j).version, 14, what + ': the newest file'); eq(back.state.sheetSetup, o.state.sheetSetup, what + ': read back'); eq(back.warnings, [], what + ': without a warning');
    ok(Rs.usesRollSet(o.state), what + ': seen'); const b = build(o.state), c = olderModel(o, { built: b, marks: markParts(b) }); ok(c.rolls && !c.model.state.sheetSetup && JSON.parse(c.model.toJSON()).version === v0, what + ': stays out of a copy for 0.10, said');
    o.undo(); ok(!o.state.sheetSetup || !Rs.usesRollSet(o.state), what + ': undone'); eq(JSON.parse(o.toJSON()).version, v0, what + ': and the file is the old one'); if (what === 'a tolerance') { o.redo(); const s = setOf(o); ok(s.filter((x) => says(x).includes('Within 6 mm of the curve')).length >= 2, 'the tolerance is written on the part and the assembly drawing'); }
  }
  const bare = (x) => x.replace(/"uid": "\w+"/, ''); eq(bare(plainArc().toJSON()), bare(f0), 'nothing of this is in the file of a model that does not use it'); ok(!Rs.withoutRollSet(old.state), 'and nothing to leave out');
  q.change('s', (tx) => tx.setSheetSetup({ dims: { offsets: 7 } })); const s = setOf(q, { dims: q.state.sheetSetup.dims }).find((x) => x.id.startsWith('shop:' + markParts(build(q.state)).partMark.get(at.a)) && x.items.some((i) => i.vw === 'rolled')); ok(texts(s).filter((i) => i.vw === 'rolled:tables').some((i) => i.s === '7') && !texts(s).filter((i) => i.vw === 'rolled:tables').some((i) => i.s === '11'), 'seven points when the project asks for seven');
  const evil = Md.readModel(JSON.stringify({ ...file, sheetSetup: { rollNote: '<img src=x onerror=1>'.repeat(5000), dims: { offsets: 1e9, curves: {} } } })); ok((evil.state.sheetSetup?.rollNote || '').length <= 200 && !Rs.usesRollSet({ sheetSetup: { dims: evil.state.sheetSetup?.dims } }), 'a file cannot bring in more than 200 letters or a count that is not one');
}

{
  // two people in one session: one writes the tolerance, the other asks for seven points; both stay, on every side
  const L = await load('live.js'), m = model((tx) => arc(tx, 'W12x26', 400, 'strong')).m, base = JSON.parse(m.toJSON()), st = () => Md.readModel(base).state, one = st(), two = st(), mine = (s, x) => Ss.cleanSetup({ ...s.sheetSetup, ...x });
  const a1 = { ...one, sheetSetup: mine(one, { rollNote: 'Within 6 mm of the curve' }) }, b1 = { ...two, sheetSetup: mine(two, { dims: { offsets: 7 } }) }, A = L.stepsBetween(one, a1), B = L.stepsBetween(two, b1); ok(A.length && B.length, 'the steps of each');
  const x = structuredClone(a1), y = structuredClone(b1); L.putSteps(x, structuredClone(B)); L.putSteps(y, structuredClone(A)); eq(Ss.cleanSetup(x.sheetSetup), Ss.cleanSetup(y.sheetSetup), 'live: both sides the same'); ok(x.sheetSetup.rollNote && x.sheetSetup.dims.offsets === 7, 'live: neither is lost');
}

console.log('a set that was issued; the files');
{
  const plain = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x26', position: 'middle', start: [0, 0, 4000], end: [6000, 0, 4000] }); }).m; ok(!setOf(plain).some((s) => s.id.endsWith(':r1') || s.items.some((i) => /^rolled/.test(i.vw || ''))), 'a model without one has none of this');
  const plan = all.find((s) => s.id.startsWith('plan:')), shop = all.filter((s) => s.id.endsWith(':r1'));
  for (const s of [plan, ...shop]) { const x = Dw.sheetDxf(s), d = Dw.sheetModel(s); ok((x.text || x).length > 2000 && !/NaN|undefined/.test(x.text || JSON.stringify(x)), s.id + ': DXF'); ok(d && !/null,null/.test(JSON.stringify(d.entities || d).slice(0, 4e5)), s.id + ': DWG'); }
  const dims = (Dw.sheetModel(plan).entities || []).filter((e) => /dim/i.test(e.type)), tilt = dims.filter((e) => { const a = Math.abs(((e.angle ?? e.rotation ?? 0) % Math.PI)); return a > 0.05 && Math.abs(a - Math.PI / 2) > 0.05; }); ok(!dims.length || tilt.length >= 2, 'a dimension along a slope is one in DWG: ' + tilt.length + ' of ' + dims.length);
  const r = await Pdf.toPdf([plan, ...shop], { title: 'x' }), bytes = r.bytes || r; ok(bytes.length > 5000, 'and a PDF');
}

console.log((fail ? 'FAIL' : 'ok') + ' ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
