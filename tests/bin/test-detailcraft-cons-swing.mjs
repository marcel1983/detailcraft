#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cons-swing.mjs — can a beam be brought in between its supports (cons-swing.js): the figures worked out by hand, the same rule on whole models against lengths told another way, one line
 * for each mark, kept answers, and what is not looked at. Made-up models only. DOM-free.
 *   node bin/test-detailcraft-cons-swing.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')); I.init({ strings: words('en') }); await load('conn-all.js');
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), C = await load('constructability.js'), W = await load('cons-swing.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== undefined ? ': ' + JSON.stringify(x) : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, { got: a, want: b }), near = (a, b, m, tol = 0.02) => ok(Math.abs(a - b) <= tol, m, { got: a, want: b });

// ---- by hand: a box L long, w across and h high, between faces B apart
const box = (L, w, h) => ({ start: [[0, -w / 2, 0], [0, w / 2, 0], [0, -w / 2, h], [0, w / 2, h]], end: [[L, -w / 2, 0], [L, w / 2, 0], [L, -w / 2, h], [L, w / 2, h]] }), way = (how, B, L, w, h) => W.wayIn({ ...box(L, w, h), B, how }), find = (r) => r?.find ?? null, diag = (a, b) => Math.sqrt(a * a + b * b);
{
  let r = way('level', 5992.4, 5992, 210, 404); eq([find(r), r.D.toFixed(2), r.play.toFixed(1)], ['tight-turn', '5995.68', '0.4'], '5992 between beams: both in one');
  eq([find(way('level', 5992.4, 5985, 210, 404)), diag(5985, 210).toFixed(2)], [null, '5988.68'], '5985: nothing'); r = way('level', 5992.4, 5993, 210, 404); eq([find(r), r.play.toFixed(1)], ['long', '-0.6'], '5993: longer');
  r = way('tilted', 5992.4, 5985, 210, 404); eq([find(r), r.D.toFixed(2)], ['tilt', '5998.62'], '5985 between webs'); r = way('tilted', 5992.4, 5976, 210, 404); eq([find(r), r.D.toFixed(2)], ['tilt', '5989.64'], '5976: over 5989.4'); eq([find(way('tilted', 5992.4, 5975, 210, 404)), diag(5975, 404).toFixed(2)], [null, '5988.64'], '5975: under it');
  eq([find(way('tilted', 7270.75, 7239, 210, 508)), diag(7239, 508).toFixed(2)], [null, '7256.80'], "the manual's own example"); eq(find(way('side', 5992.4, 5985, 210, 404)), null, 'from the side: only its length'); eq(find(way('side', 5992.4, 5991, 210, 404)), 'tight', 'and its play'); eq(find(way('side', 5992.4, 5990.9, 210, 404)), null, '1.5 is enough');
}
// ---- whole models
const make = (fn) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return m; }, look = (m) => { const built = build(m.state); return { state: m.state, built, marks: markParts(built) }; };
const swing = (X, o = {}) => C.constructability(X.state, X.built, { marks: X.marks, rules: ['swing'], ...o }), P = (n) => getProfile(n);
const pair = (type, o = {}) => make((tx) => { for (let i = 0; i < (o.times || 1); i++) { const y = i * 5000, ids = [0, o.span || 6000].map((x) => (o.col ? tx.addMember({ type: 'column', profile: o.col, start: [x, y, 0], end: [x, y, 5000], rotation: o.turn || 0 }) : tx.addMember({ type: 'beam', profile: o.girder || 'W21x50', start: [x, y - 2000, 4000], end: [x, y + 2000, 4000], position: 'top' })));
  const b = tx.addMember({ type: 'beam', profile: o.beam || 'W14x22', start: [0, y, 4000], end: [o.span || 6000, y, 4000], position: 'top' }); for (const [end, c] of [['start', ids[0]], ['end', ids[1]]]) if (!o.one || end === 'start') tx.addConnection({ type, beam: b, end, column: c, params: o.params || {} }); o.more?.(tx, b, y); } });
/** The size of what is fixed to the beam, told from the boxes of its parts and not by the check: along x, across y and up z. */
const size = (X) => {
  const b = X.state.members.find((m) => m.type === 'beam' && m.end[0] - m.start[0] > 1000).id, all = [];
  for (const p of X.built.parts) if ((X.marks.asmOf.get(p.id) || p.id) === b) for (const d of [0, p.length]) {
    if (p.type === 'beam') { all.push(p.frame.o.map((q, k) => q + p.frame.x[k] * d + p.frame.v[k] * (p.voff || 0))); continue; }
    for (const u of [-1, 1]) for (const v of [-1, 1]) all.push(p.frame.o.map((q, k) => q + p.frame.x[k] * d + (p.frame.u[k] * u * p.profile.width) / 2 + p.frame.v[k] * ((v * p.profile.depth) / 2 + (p.voff || 0))));
  }
  return [0, 1, 2].map((k) => { const v = all.map((q) => q[k]); return Math.max(...v) - Math.min(...v); });
};
{
  const X = look(pair('clipangle')), [l, w] = size(X), B = 6000 - P('W21x50').tw, r = swing(X), v = r[0]?.msg.vars || {}; eq([r.length, r[0]?.severity, r[0]?.msg.key], [1, 'note', 'cons.prob.swing-tight-turn'], 'angles at both ends, right against the webs'); near(v.b, B, 'from web to web'); near(v.l, l, 'over the angles'); near(v.d, diag(l, w), 'corner to corner', 0.1); ok(v.d > v.b, 'longer than the room');
  const text = I.t(r[0].msg.key, r[0].msg.vars); ok(/^B\d+ \(/.test(text) && !/m\d|undefined|\{/.test(text), 'by its mark and place', text); eq(r[0].about.map((q) => q.kind), ['member'], 'about the beam');
}
{ const X = look(pair('sheartab')), l = size(X)[0], B = 6000 - P('W21x50').tw; ok(l < B - 5 && diag(l, P('W14x22').width) < B, 'plates on the girders: by hand it goes in', [l, B]); eq(swing(X), [], 'and nothing is said'); }
for (const [type, beam] of [['endplate', 'W12x26'], ['sheartab', 'W12x26'], ['sheartab', 'W16x36']]) {   // between the webs of two columns
  const X = look(pair(type, { col: 'W14x90', turn: 90, beam })), col = X.built.parts.find((p) => p.type === 'column'); if (Math.abs(col.frame.u[0]) < 0.99) { ok(false, 'the web looks at the beam', col.frame); continue; }
  const [l, , h] = size(X), H = Math.max(h, P(beam).depth), B = 6000 - P('W14x90').tw, D = diag(l, H), want = l > B - 1.5 ? (D > B - 3 ? 'tight-tilt' : 'tight') : D > B - 3 ? 'tilt' : null, r = swing(X), text = r[0] && I.t(r[0].msg.key, r[0].msg.vars); if (r[0]) ok(!/seat|angle/.test(text), type + ': no word of angles or of a seat it does not have', text); eq(r.map((p) => p.msg.key.replace('cons.prob.swing-', '').replace('-plain', '')), want ? [want] : [], `${type} ${beam} between webs`); if (r[0]?.msg.vars.d) { near(r[0].msg.vars.b, B, 'from web to web'); near(r[0].msg.vars.d, D, type + ': tilted, corner to corner', 0.1); }
}
{ const X = look(pair('endplate', { col: 'W14x90', beam: 'W12x26' })), r = swing(X); eq(r.map((p) => p.msg.key), ['cons.prob.swing-tight'], 'between flanges: it comes in from the side, only the play'); near(r[0].msg.vars.b, 6000 - P('W14x90').depth, 'from flange to flange'); }
// what the advice speaks of is there: the angles fixed to the beam, or the seat it sits on
{
  const say = (o, type = 'clipangle', girder = false) => swing(look(pair(type, { ...(girder ? {} : { col: 'W14x90', turn: 90, beam: 'W12x26' }), ...o }))).map((p) => [p.msg.key.replace('cons.prob.swing-', ''), I.t(p.msg.key, p.msg.vars)]);
  const a = say({}), s = say({ beam: 'W24x55', params: { seat: 1 } }), g = say({ more: (tx, b, y) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x700', start: [15, y, 3990], end: [5985, y, 3990], rotation: 0 }); tx.setAttach([p], b, 6); } }, 'sheartab', true);
  ok(a.length === 1 && /tilt$/.test(a[0][0]) && /loose the angles of one end/.test(a[0][1]) && !/seat/.test(a[0][1]), 'angles between webs', a); ok(s.length === 1 && /tilt-seat$/.test(s[0][0]) && /top angle of the seat/.test(s[0][1]) && !/angles/.test(s[0][1]), 'a seat between webs', s); ok(g.length === 1 && /turn-plain$/.test(g[0][0]) && !/angle/.test(g[0][1]), 'between beams, held by plates', g);
}
// something welded on that is too long
{ const over = (far) => look(pair('sheartab', { col: 'W14x90', beam: 'W12x26', more: (tx, b, y) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [5000, y, 4005], end: [far, y, 4005], rotation: 0 }); tx.setAttach([p], b, 6); } })), face = 6000 - P('W14x90').depth / 2, r = swing(over(face + 40)), v = r[0]?.msg.vars || {}, X = over(face + 40), own = size(X)[0], B = 6000 - P('W14x90').depth; eq([r.length, r[0]?.severity, r[0]?.msg.key], [1, 'warning', 'cons.prob.swing-long'], 'longer than the room: a warning'); near(v.play, own - B, 'by how much'); }
// ---- one line for each mark; kept answers hang on both supports
{
  const m = pair('clipangle', { times: 5 }), X = look(m), r = swing(X); eq([r.length, r[0].msg.vars.n, r[0].about.length], [1, 5, 5], 'five alike: one line'); const cache = new Map(); eq(swing(X, { cache }), swing(X, { cache }), 'kept, the same');
  const g = X.state.members.filter((q) => q.profile === 'W21x50').at(-1); m.change('w', (tx) => tx.updateMember(g.id, { profile: 'W24x94' })); const Y = look(m), a = swing(Y, { cache }), b = swing(Y); eq(a, b, 'another girder at the far end: worked out again'); ok(a.reduce((s, p) => s + p.msg.vars.n, 0) === 5, 'all five are there', a.map((p) => p.msg.vars));
  eq(r[0].id, 'cons:swing:' + X.state.members.find((q) => q.profile === 'W14x22').id + ':tight-turn', 'its name');
}
{ // beams with no more than too little play: one line for the whole job, with the tightest
  const m = pair('endplate', { col: 'W14x90', beam: 'W12x26', times: 3 }); m.change('one more', (tx) => tx.updateMember(m.state.members.filter((q) => q.type === 'beam').at(-1).id, { profile: 'W14x22' })); const X = look(m), r = swing(X); eq([r.length, r[0]?.id, r[0]?.msg.vars.n, r[0]?.msg.vars.marks?.split(', ').length], [1, 'cons:swing:tight', 3, 2], 'three beams of two marks'); ok(/^3 beams \(B/.test(I.t(r[0].msg.key, r[0].msg.vars)), 'said together', I.t(r[0].msg.key, r[0].msg.vars));
}
// ---- not looked at: an end that nothing holds, a beam that slopes or is at an angle
eq(swing(look(pair('clipangle', { one: true }))), [], 'one end free'); eq(swing(look((await sheetModels(load))['sloped beams'])), [], 'sloping');
// ---- the other rules say what they said, before it, and it can be asked for alone
for (const [name, m] of Object.entries(await sheetModels(load))) { const X = look(m), all = C.constructability(X.state, X.built, { marks: X.marks }), old = C.constructability(X.state, X.built, { marks: X.marks, rules: ['access', 'bolts', 'weld', 'weldaccess', 'water'] }); eq(all.slice(0, old.length), old, name + ': the others as they were'); ok(all.slice(old.length).every((p) => p.code === 'cons.swing'), name + ': then this one'); }
eq(C.CONS_DEFAULTS.rules.length, 6, 'six rules'); ok(/maxItems: 6, items: \{ description: 'A rule name.', type: 'string', enum: \['access', 'bolts', 'weld', 'weldaccess', 'water', 'swing'\]/.test(fs.readFileSync(path.join(APP, 'agents.js'), 'utf8')), 'an assistant can ask for it');
for (const l of ['es-MX', 'es-ES']) { const w = words(l), en = words('en'); for (const k of Object.keys(en).filter((q) => /^cons\.prob\.swing/.test(q))) ok(w[k] && JSON.stringify(w[k]) !== JSON.stringify(en[k]), l + ': ' + k); }
console.log(`cons-swing: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
