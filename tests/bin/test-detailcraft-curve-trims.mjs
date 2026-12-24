#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-trims.mjs — what a shop and an erector read off the sheets of rolled members with sloped ends, narrow or long shapes: the trims after rolling, one chord on one sheet,
 * words beside what they name, the true outline in plans and elevations, a mark clear of the steel, marks in the check, and helices with cuts as STEP solids.
 *   node bin/test-detailcraft-curve-trims.mjs
 * The figures are worked out here from circles and planes, not taken from the engine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js'), speak = (l) => I18n.init({ strings: { ...words('en'), ...(l === 'en' ? {} : words(l)) } }); speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), Rd = await load('roll-data.js'), C = await load('curve.js'), V = await load('curve-view.js');
const D = await load('drawings.js'), Sh = await load('shop.js'), { textWidth } = await load('pdf.js'), { partBrep } = await load('step-part.js'), { nc1 } = await load('nc1.js').then((m) => ({ nc1: m }));
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ': ' + x : '')); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m, a + ', not ' + b);
/** A part of this file that throws is a failure of its own: the rest still runs. */
const part = async (name, fn) => { console.log(name); try { await fn(); } catch (e) { ok(false, name + ' stopped', String(e.message).slice(0, 160)); } };
const RAD = Math.PI / 180, runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });
const put = (tx, profile, c, at = [0, 0, 1000]) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, [1, 0, 0]) : Sp.placeAt(c, at, [1, 0, 0], [0, 0, 1])), curve: c });
const model = (f) => { const m = new Md.Model(); let id; m.change('x', (tx) => { id = f(tx); }); const b = build(m.state); return { m, id, b, p: b.byId.get(id) }; };
const setOf = ({ m, b }, paper = 'A3') => { const k = markParts(b), i = { paper, date: '2026-01-01', state: m.state }; return [...D.drawingSet(m.state, b, k, i).sheets, ...Sh.shopSet(b, k, { ...i, model: 'Made-up' }).sheets]; };
const texts = (s) => s.items.filter((i) => i.k === 'text'), says = (s) => texts(s).map((i) => i.s).join('\n').replace(/\n\s*/g, ' ');
const boxOf = (i) => { const w = textWidth(i.s, i.h, i.bold), x0 = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, c = Math.cos(i.rot || 0), s = Math.sin(i.rot || 0), P = [[x0, 0], [x0 + w, 0], [x0 + w, i.h * 0.72], [x0, i.h * 0.72]].map(([x, y]) => [i.x + x * c - y * s, i.y + x * s + y * c]); return { x0: Math.min(...P.map((q) => q[0])), x1: Math.max(...P.map((q) => q[0])), y0: Math.min(...P.map((q) => q[1])), y1: Math.max(...P.map((q) => q[1])), P }; };
const meet = (a, b, g = 0) => a.x0 < b.x1 - g && b.x0 < a.x1 - g && a.y0 < b.y1 - g && b.y0 < a.y1 - g;
const inside = (l, p) => { let c = false; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }); return c; };
const plumb = (tx, id) => { for (const end of ['start', 'end']) tx.addCut(id, { kind: 'plumb', end, back: 0 }); return id; };

await part('an end trimmed after rolling: its angle and place on every sheet', () => {
  const q = model((tx) => plumb(tx, put(tx, 'C10x15.3', helix(1500, 270, 3600), [0, 0, 0]))), climb = Math.atan(3600 / (1500 * 270 * RAD)) / RAD, all = setOf(q), shop = all.filter((s) => s.id.startsWith('shop:'));
  // the web is on the line of the bend: a plumb cut leaves tan(climb) x depth between its top and its bottom
  const off = Math.round(254 * Math.tan(climb * RAD)), a = climb.toFixed(1);
  ok(says(shop[0]).includes(a), 'the part sheet has the angle', a); ok([off - 3, off - 2, off - 1, off, off + 1, off + 2, off + 3].some((v) => new RegExp('\\b' + v + '\\b').test(says(shop[0]))), 'and what is short at a corner, about ' + off);
  const R = all.filter((s) => s.id.endsWith(':r1')); ok(R.length === 2, 'both have a view as rolled', R.length); for (const s of R) ok(/TRIM AFTER ROLLING/.test(says(s)) && new RegExp('\\b' + String(Math.round(climb * 10) / 10) + '°').test(says(s)), s.id + ': a table of the trims');
  ok(R.every((s) => /before its ends are trimmed/.test(says(s))), 'the helix sheets say what their points are of');
  for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); const w = I18n.t('nc1.roll.trim', { ends: 'START 27.0D, END 27.0D' }); ok(!/\{/.test(w), l + ': NC words', w); for (const paper of ['A3', 'A4']) for (const s of setOf(q, paper)) for (const i of texts(s)) { const b = boxOf(i); if (b.y0 < 9 || b.x0 < 9 || b.x1 > s.w - 8 || b.y1 > s.h - 8) ok(false, l + ' ' + paper + ' ' + s.id + ': a word out of the frame', i.s); } } speak('en'); ok(true, 'frames');
});

await part('ends square to the chord: one chord, that of the piece as it is left', () => {
  const q = model((tx) => put(tx, 'HSS8x4x1/4', { ...runs(bend(6025, 2 * Math.asin(3000 / 6025) / RAD, 'strong')), chordCut: 'both' })), d = Rd.rollFigures(q.p);
  near(d.chord, 6000, 0.6, 'the chord'); for (const s of setOf(q).filter((x) => /^(shop|assembly):/.test(x.id))) { const w = says(s), bad = [...w.matchAll(/\b(6\d{3}) CHORD|[Cc]hord (6\d{3})/g)].map((x) => +(x[1] || x[2])).filter((v) => v !== 6000); ok(!bad.length, s.id + ': no other chord', bad.join()); }
});

await part('a narrow U: each word beside its own leg', () => {
  for (const [R, L] of [[150, 900], [200, 1000]]) for (const paper of ['A3', 'A4']) {
    const q = model((tx) => put(tx, 'PIPE2STD', runs({ L }, bend(R, 180), { L }))), s = setOf(q, paper).find((x) => x.id.startsWith('shop:') && x.id.endsWith(':r1')) || setOf(q, paper).find((x) => x.id.startsWith('shop:'));
    const at = (re) => { const i = texts(s).find((x) => re.test(x.s)); return i && boxOf(i); }, one = at(/^1: /), three = at(/^3: /), t1 = at(new RegExp('^T ' + L + '$')), arc = at(/^2: R/), say = 'R' + R + ' ' + paper;
    ok(one && three && t1 && arc, say + ': all said'); if (!one || !three || !t1) continue; const mid = (b) => (b.x0 + b.x1) / 2, c = (mid(one) + mid(three)) / 2;
    ok(mid(one) < c && mid(three) > c && mid(t1) < c, say + ': on its own side'); const lone = texts(s).map(boxOf).filter((b) => b.y0 > one.y0 - 5 && b.y1 < one.y1 + 60); ok(!lone.some((b, i) => lone.some((e, j) => j > i && meet(b, e, 0.3))), say + ': no word on another');
    ok(+(/1:(\d+)/.exec(says(s).slice(says(s).indexOf('AS ROLLED'))) || [])[1] <= 20, say + ': large enough to read');
  }
});

await part('views of helices: nothing on the title or a note', () => {
  for (const [pr, c] of [['C10x15.3', helix(4000, 60, 1500)], ['W8x18', helix(2500, 120, 2000, 'strong')], ['C12x20.7', helix(1400, -540, 5200)], ['C10x15.3', helix(1500, 270, 3600)]]) for (const l of ['en', 'es-MX']) for (const paper of ['A3', 'A4']) {
    speak(l); const q = model((tx) => put(tx, pr, c, [0, 0, 0])), s = setOf(q, paper).filter((x) => x.id.endsWith(':r1')), say = c.turn + ' ' + l + ' ' + paper;
    for (const x of s) { const heads = texts(x).filter((i) => i.h > 2.3 && i.h < 3.6 && i.y > x.h - 60 && i.s.length > 12).map(boxOf), ends = texts(x).filter((i) => [I18n.t('roll.start'), I18n.t('roll.end')].includes(i.s)).map(boxOf); ok(ends.length >= 4 && !ends.some((e) => heads.some((h) => meet(e, h))), say + ' ' + x.id + ': START and END clear of the headings', ends.length);
      const lines = x.items.filter((i) => i.k === 'path').flatMap((i) => i.pts.slice(1).map((p, k) => [i.pts[k], p])); ok(!lines.some(([a, b]) => { for (let k = 0; k <= 20; k++) { const p = [a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20]; if (heads.some((h) => p[0] > h.x0 && p[0] < h.x1 && p[1] > h.y0 && p[1] < h.y1)) return true; } return false; }), say + ' ' + x.id + ': no line through them'); }
  } speak('en');
});

await part('a long helix beside a straight beam', () => {
  const q = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x40', material: 'A992', start: [0, 0, 0], end: [6000, 0, 0] }); return put(tx, 'HSS4.000x0.250', helix(1000, 5040, 21000), [9000, 0, 0]); });
  const s = setOf(q); ok(s.length > 5 && s.some((x) => x.id.endsWith(':r1')), 'every sheet is made', s.length);
});

await part('check points on every crest', () => {
  const R = 1200, a = 35, q = model((tx) => put(tx, 'PIPE1-1/2STD', runs({ L: 700 }, bend(R, a), { L: 210 }, bend(R, a, 'weak', -1), { L: 700 }))), d = Rd.rollFigures(q.p), rows = d.check.rows;
  const true_ = []; for (let i = 0; i <= 4000; i++) true_.push(Rd.placeAlong(q.p, q.p.length * i / 4000).p); const A = true_[0], B = true_.at(-1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), h = true_.map((p) => ((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) / l);
  const span = Math.max(...h) - Math.min(...h), got = Math.max(...rows.map((r) => r.y)) - Math.min(...rows.map((r) => r.y)); near(got, span, 3, 'the lowest and the highest offset together');
});

await part('plans and elevations: the outline seen along the plane of the bend, and the mark clear of it', () => {
  const q = model((tx) => put(tx, 'PIPE2STD', runs({ L: 900 }, bend(150, 180), { L: 900 }))), xs = C.stations(q.p.curve, 0, q.p.length), od = q.p.profile.depth, band = V.bandOf(q.p, xs, (w) => [w[1], w[2]]), loop = (band.loops || [band.loop])[0];
  const wide = (z) => { const X = []; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; if ((a[1] > z) !== (b[1] > z)) X.push(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); }); return Math.max(...X) - Math.min(...X); };
  near(wide(1000), 300 + od, 1, 'its width at the middle'); near(wide(1000 + od * 0.45), wide(1000 - od * 0.45), 0.5, 'as wide at the top as at the bottom');
  const ring = model((tx) => put(tx, 'HSS6x4x1/4', runs(bend(2000, 350)))), rx = C.stations(ring.p.curve, 0, ring.p.length), rl = V.bandOf(ring.p, rx, (w) => [w[0], w[2]]).loops || [V.bandOf(ring.p, rx, (w) => [w[0], w[2]]).loop]; const X = rl[0].map((p) => p[0]); near(Math.max(...X) - Math.min(...X), 4000 + ring.p.profile.width, 3, 'a ring seen from the side');
  let n = 0;
  for (const [pr, c] of [['W8x31', runs({ L: 1000 }, bend(6000, 20, 'strong'), { L: 500 }, bend(5000, 25, 'weak'), { L: 1000 })], ['W12x40', runs(bend(5450, 64, 'strong'))], ['HSS6x4x1/4', runs({ L: 1000 }, bend(3000, 60, 'strong'), { L: 1500 })]]) for (const paper of ['A3', 'A4']) {
    const r = model((tx) => { tx.setGrid?.({ x: [{ name: '1', at: 0 }, { name: '2', at: 6000 }], y: [{ name: 'A', at: 0 }] }); return put(tx, pr, c, [0, 0, 3000]); });
    for (const s of setOf(r, paper).filter((x) => /^(plan|elevation):/.test(x.id))) { const mark = texts(s).filter((i) => /^B1\b/.test(i.s)), solid = s.items.filter((i) => i.k === 'path' && i.closed && i.pts.length > 6); for (const i of mark) { const b = boxOf(i), pts = Array.from({ length: 41 }, (_, k) => [0, 1].map((j) => (b.P[0][j] + b.P[3][j]) / 2 + ((b.P[1][j] + b.P[2][j]) / 2 - (b.P[0][j] + b.P[3][j]) / 2) * k / 40)); n++; ok(!solid.some((o) => pts.some((p) => inside(o.pts, p))), pr + ' ' + paper + ' ' + s.id + ': the mark is not on the steel'); } }
  }
  ok(n >= 6, 'marks looked at', n);
  let rises = 0, looked = 0;
  for (const rise of [300, 380, 500, 900]) for (const paper of ['A3', 'A4']) { const L = 8000, r = model((tx) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [0, 0, 3000], end: [L, 0, 3000], curve: { rise, axis: 'strong' } })), s = setOf(r, paper).find((x) => x.id.startsWith('elevation:y'));
    const steel = s ? s.items.filter((i) => i.k === 'path' && i.closed && i.pts.length > 20) : []; for (const i of s ? texts(s).filter((x) => x.s === String(rise)) : []) { const b = boxOf(i), mid = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; rises++; looked += steel.length ? 1 : 0; ok(!steel.some((o) => [mid, ...b.P].some((p) => inside(o.pts, p))), rise + ' ' + paper + ': the rise is not written on the steel'); } }
  ok(rises >= 3 && looked >= 3, 'rises looked at', rises + ' ' + looked);
});

await part('the check of rolled members names them as the drawings do', async () => {
  const U = await load('curve-check-ui.js'), q = model((tx) => { put(tx, 'W12x40', runs(bend(6000, 40, 'strong')), [0, 3000, 0]); put(tx, 'W12x40', runs(bend(6000, 40, 'strong')), [0, 6000, 0]); return put(tx, 'W10x26', runs(bend(6000, 40, 'strong'))); }), list = q.m.state.members, k = markParts(q.b), name = U.namesOf(list, k), said = list.map(name);
  ok(new Set(said).size === 3, 'each by its own name', said.join()); ok(said.every((s) => /^B\d/.test(s)) && said[2] === k.asmMark.get(k.asmOf.get(list[2].id)) && said[0].includes(list[0].id), 'its mark, with its number where two have the same one', said.join()); ok(U.namesOf(list.map((m) => ({ ...m, name: 'Arch ' + m.id })), k)(list[0]) === 'Arch ' + list[0].id, 'a name of its own comes first');
});

await part('helices with a cope or a hole as STEP solids', () => {
  const cope = { kind: 'cope', end: 'end', side: 'top', length: 150, depth: 40 };
  for (const [pr, c, cut] of [['W16x26', helix(1000, -270, 500), cope], ['C12x20.7', helix(1500, 180, 500, 'strong'), cope], ['HSS4.000x0.250', helix(2500, 180, 500, 'strong'), null]]) { let why = ''; const q = model((tx) => { const id = put(tx, pr, c, [0, 0, 0]); if (cut) tx.addCut(id, cut); else tx.addHole(id, { face: 'web', x: 500, y: 0, d: 18 }); return id; }); try { partBrep(q.p); } catch (e) { why = e.message; } ok(!why, pr + ' is a closed solid', why); }
});

console.log((fail ? 'FAIL' : 'ok') + ' ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
