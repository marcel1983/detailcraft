#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-lean-view.mjs — what the sheets say of the newer joints: an end plate that leans seen square to itself (app/lean-view.js), the angle its slots run at, where a filler
 * and a shim go and how thick they are, the studs of an embedded plate and its lower edge; and that a number out of range is refused with its own name.
 *   node bin/test-detailcraft-lean-view.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') }); await load('conn-all.js');
const [M, B, Mk, D, Sh, C] = await Promise.all(['model.js', 'build.js', 'marks.js', 'drawings.js', 'shop.js', 'conn-kinds.js'].map(load));
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ': ' + JSON.stringify(x) : '')); } }, R = Math.PI / 180;
function sheets(make) {
  const m = new M.Model(M.starterState('Example')); m.change('m', make); const b = B.build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() });
  return { m, b, k, asm: D.drawingSet(m.state, b, k, { date: '2026-01-05' }).sheets, shop: Sh.shopSet(b, k, { state: m.state, issues: m.state.issues }).sheets };
}
const text = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), all = (l) => l.flatMap(text);
const plate = (slope, skew, params = {}, end = 'start') => (tx) => { const far = [5000 * Math.cos(skew * R), 5000 * Math.sin(skew * R), 3000 + 5000 * Math.tan(slope * R)], c = tx.addMember({ type: 'column', profile: 'W14x90', material: 'A992', start: [0, 0, 0], end: [0, 0, 6000] }), b = tx.addMember({ type: 'beam', profile: 'W16x40', material: 'A992', start: end === 'start' ? [0, 0, 3000] : far, end: end === 'start' ? far : [0, 0, 3000], position: 'middle' }); tx.addConnection({ type: 'endplate', beam: b, end, column: c, params: { width: 220, ...params } }); };
const SQUARE = /seen square to it/;
for (const [what, slope, skew, params, want] of [['both ways', 12, 20, {}, 1], ['both ways, down', -12, -20, {}, 1], ['sloped with slots', 12, 0, { shKind: 3, shTight: 3 }, 1], ['sloped over a haunch', 12, 0, { hnTurn: 1, haunchD: 250, haunchL: 500 }, 1], ['level', 0, 0, { shKind: 3, shTight: 3 }, 0], ['only sloped, as it always was', 12, 0, {}, 0], ['only at an angle, as it always was', 0, 20, {}, 0]]) for (const end of ['start', 'end']) {
  const x = sheets(plate(slope, skew, params, end)), at = what + ', ' + end, s = x.asm.filter((q) => text(q).some((w) => SQUARE.test(w))); ok(s.length === want, at + ': the view', s.map((q) => q.title)); if (!want || !s.length) continue;
  const p = x.b.parts.find((q) => q.id.endsWith('.plate')), t = text(s[0]), mine = s[0].items.filter((i) => i.k === 'circle' && Math.abs(i.r - p.holes[0].d / 2 / 10) < 0.5); ok(t.includes(String(Math.round(p.length))), at + ': the true height of the plate is on it', Math.round(p.length));
  if (!params.shKind) ok(mine.length >= p.holes.length, at + ': its holes are circles there', mine.length); const box = s[0].items.flatMap((i) => (i.pts || []).map((q) => q)); ok(box.every(([a, b]) => a > 5 && b > 5 && a < s[0].w - 5 && b < s[0].h - 5), at + ': on the paper');
}
{ // on a small sheet without room for it: a sheet of its own, never left out
  const m = new M.Model(M.starterState('Example')); m.change('m', plate(12, 20)); const b = B.build(m.state), k = Object.assign(Mk.markParts(b), { footingMark: new Map() }); for (const size of ['A4', 'A3', 'A1']) { const l = D.drawingSet(m.state, b, k, { date: '2026-01-05', sheet: { size }, size, paper: size }).sheets; ok(l.some((q) => text(q).some((w) => SQUARE.test(w))), size + ': the view is there'); }
}
// slots that run neither along the plate nor across it: at what angle
{ const gusset = (params) => (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 5000] }), r = tx.addMember({ type: 'brace', profile: 'L4x4x3/8', start: [0, 0, 500], end: [4000, 0, 3500] }); tx.addConnection({ type: 'gusset', brace: r, end: 'start', support: c, params }); };
  const x = sheets(gusset({ shKind: 3, shTight: 3 })), p = x.b.parts.find((q) => q.id.endsWith('.gusset')), said = all(x.shop).filter((s) => /they run at/.test(s)), a = p.holes[0].slot.a; ok(said.length === 1 && said[0].includes((a > 90 ? 180 - a : a).toFixed(1) + '°'), 'the angle of the slots', [said, a]); ok(!all(sheets(gusset({})).shop).some((s) => /they run at/.test(s)), 'round holes: nothing said'); ok(!all(x.asm).some((s) => /^1 holes/.test(s)), 'one hole in a washer, not 1 holes', all(x.asm).filter((s) => /^1 hole/.test(s)));
}
// two sizes: where the filler and the shim go, and how thick they are
{ const x = sheets((tx) => { const a = tx.addMember({ type: 'beam', profile: 'W16x50', material: 'A992', start: [0, 0, 3000], end: [3000, 0, 3000], position: 'middle' }), b = tx.addMember({ type: 'beam', profile: 'W16x36', material: 'A992', start: [3000, 0, 3000], end: [6000, 0, 3000], position: 'middle' }); tx.addConnection({ type: 'splice', a, aEnd: 'end', b, params: { spWay: 3, spStep: 1 } }); }), t = all(x.asm), s = all(x.shop);
  for (const id of ['asm', 'field']) { const l = x.asm.filter((q) => (id === 'asm' ? q.kind === 'assembly' : q.kind === 'field')).flatMap(text); ok(l.some((w) => /shim, under the bottom flange of the W16x36/.test(w)) && l.some((w) => /filler, on the web of the W16x36/.test(w)), id + ': where they go', l.filter((w) => /shim|filler/.test(w))); }
  ok(s.includes('t = 5.1') && s.includes('t = 1.1'), 'as thick as they are', s.filter((w) => /^t = /.test(w))); ok(![...t, ...s].some((w) => /\d\.\d{5,}/.test(w)), 'no number with a tail'); }
// inch sizes: no tail of a fraction, on the sheets and in the lists
{ const x = sheets(plate(0, 0, { boltD: 25.4, hole: 25.4 * 17 / 16 + 4e-15, tp: 15.875 })); ok(![...all(x.asm), ...all(x.shop)].some((w) => /\d\.\d{5,}/.test(w)), 'inch holes', [...all(x.asm), ...all(x.shop)].filter((w) => /\d\.\d{5,}/.test(w))); }
// an embedded plate: rows one above another, and which edge is the lower one
{ const x = sheets((tx) => { const beam = tx.addMember({ type: 'beam', profile: 'W12X26', start: [0, 0, 3000], end: [4000, 0, 3000] }); tx.addConnection({ type: 'embed', beam, end: 'start', params: {} }); }), t = all(x.asm).join(' ').replace(/\s+/g, ' '); ok(/2 rows one above another, 200 apart, of 2 side by side, 120 apart/.test(t), 'the studs’ rows'); ok(/lower edge of the plate in the concrete/.test(t), 'which edge is the lower one'); }
// a number out of range is refused by the name it has in the window, with the numbers it may be
{ const m = new M.Model(M.starterState('Example')); m.change('m', plate(0, 0)); const id = m.state.connections[0].id, tell = (k, v) => { const was = m.toJSON(); try { m.change('x', (tx) => tx.updateConnection(id, { [k]: v })); return ''; } catch (e) { ok(m.toJSON() === was, k + ': nothing changed'); return e.message; } };
  ok(/Haunch length.* from 0 to 10000/.test(tell('haunchL', 20000)), 'too long a haunch', tell('haunchL', 20000)); ok(/^Plate thickness must be .* mm\.$/.test(tell('tp', NaN)) && /^Bolt diameter: enter a number/.test(tell('boltD', NaN)), 'not a number', tell('tp', NaN));
  const n = new M.Model(M.starterState('Example')); n.change('m', (tx) => { const c = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 5000] }); tx.addConnection({ type: 'baseplate', column: c, params: {} }); }); const bp = n.state.connections[0].id; let e = ''; try { n.change('x', (tx) => tx.updateConnection(bp, { shbL: 600 })); } catch (q) { e = q.message; } ok(/from 0 to 500/.test(e), 'slots longer than there are', e);
  n.change('x', (tx) => tx.updateConnection(bp, { rodD: 36, hole: 30 })); ok(B.build(n.state).problems.some((q) => /do not go in/.test(q.text)), 'rods larger than their holes'); }
for (const l of ['es-MX', 'es-ES']) { const w = words(l), en = words('en'); for (const k of Object.keys(en).filter((q) => /^(sheet\.lean|slot\.note\.slant|sj\.place|embed\.note|stiff\.note)/.test(q))) ok(w[k] && w[k] !== en[k], l + ': ' + k); }
console.log(`lean-view: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
