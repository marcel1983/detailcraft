#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gen-purlins.mjs: purlins and girts on steel the model already has (gen-stand.js, gen-purlins.js, purlins-check.js): on frames made by hand and by the portal form they are the
 * rows that form makes; what they stand on is found, read again when it changes, and left as it was; what cannot be stood on is refused in words.   node tests/bin/test-detailcraft-gen-purlins.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, readModel, VERSION_PURLINS } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { standSets } = await load('gen-stand.js');
const { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js'), C = await load('clipboard.js'), { trial } = await load('gen-view.js'), { olderModel } = await load('older-copy.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const profileOf = (n) => getProfile(n, []), J = (m) => JSON.stringify({ ...m.state, seq: 0 }), holes = (m) => m.state.members.reduce((s, q) => s + (q.holes || []).length, 0);
/** Frames of the portal form, let go of: ordinary steel. */
const frames = (rec) => { const m = new Model(starterState()); m.change('f', (tx) => { const r = putGen(tx, { rec: { kind: 'portal', purlin: '', girt: '', ...rec }, tr }); dropGen(tx, r.id, { steel: false }); }); return m; };
const put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { kind: 'purlins', hosts: standSets(m.state)[0]?.hosts, ...rec }, tr, ...more })), said = (m, rec) => { const r = cleanRec({ kind: 'purlins', hosts: standSets(m.state)[0]?.hosts || [], ...rec }); return buildGen(r, buildOpts(m.state, r)); };
const CS = { purlin: '8CS2.5x070', girt: '8CS2.5x070' };

// ---- on every kind of frame: sound, no clash, taken away without a trace ----
const CASES = { plain: [{ bays: '2x6000' }, {}], 'turned, lapped, all the rods': [{ bays: '2x6000', angle: 30, origin: [1000, 2000, 500] }, { sag: 2, sagW: 1, sagDiag: true, sagRidge: true, run: 'lap', origin: [0, 0, 500] }], 'bolted supports, fly braces': [{ bays: '2x5000' }, { clip: 'bolt', fly: '2' }], haunched: [{ bays: '5000', haunchD: 400 }, {}], 'two spans': [{ spans: '15000 18000', bays: '5000' }, { sag: 1, sagRidge: true }], 'two spans, one ridge': [{ spans: '2x15000', roof: 'gable', bays: '5000' }, {}],
  'one slope': [{ roof: 'mono', spans: '12000', slope: 5, bays: '5000' }, {}], 'in one length': [{ bays: '2x5000' }, { run: 'through', purlin: 'C8x11.5', girt: 'C8x11.5', over: 150 }], 'a door': [{ bays: '2x6000' }, { ...CS, doors: 'L1 2500x2600' }], 'along y, welded': [{ bays: '2x6000', angle: 270 }, { hold: 'weld' }] };
for (const [name, [f, p]] of Object.entries(CASES)) {
  const m = frames(f), was = J(m), h0 = holes(m); let r; try { r = put(m, p); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!r.notes.length && !b.problems.length, name + ': every weld and bolt found its place: ' + [...r.notes, ...b.problems.map((q) => q.text)].slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160)); ok(markParts(b).parts, name + ': numbered');
  const s = J(m), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(!q.added && !q.removed && J(m) === s, name + ': made again it is the same, numbers and all'); ok(!genLosses(m.state, m.gen(r.id)).changed.length, name + ': nothing changed by hand');
  if (p.clip === 'bolt') ok(holes(m) > h0 + 100, name + ': the frames have holes for the supports');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(J(m) === was, name + ': taken away, the frames are as they were');
}
{ // the same rows as the form of portal frames makes on its own frames
  const spots = (m) => m.state.members.filter((q) => ['Purlin', 'Girt'].includes(q.name)).map((q) => [...q.start, ...q.end].map((v) => Math.round(v)).join()).sort().join(' '), own = new Model(starterState()); own.change('g', (tx) => putGen(tx, { rec: { kind: 'portal', bays: '2x6000' }, tr })); const m = frames({ bays: '2x6000' }); put(m, {}); ok(spots(own) && spots(own) === spots(m), 'where the portal form puts them');
}

// ---- frames made by hand: other sections, beams set by their top, ones that stop short ----
{
  const m = new Model(starterState()), ids = []; m.change('h', (tx) => ['W12x26', 'W16x31', 'W12x26'].forEach((profile, i) => { const d = profileOf(profile).depth; const z = i ? 4000 : 4000 - d / 2; ids.push(tx.addMember({ type: 'beam', profile, position: i ? 'top' : 'middle', start: [0, i * 5000, z], end: [8000, i * 5000, z] })); }));
  const r = put(m, { hosts: ids, girt: '', fly: '2' }), b = build(m.state), low = Math.min(...m.state.members.filter((q) => q.name === 'Purlin').map((q) => q.start[2])); ok(!clashCheck(m.state, b).clashes.length && !r.notes.length, 'beams of two depths with their tops level: ' + r.notes); near(low, 4000 + profileOf('8ZS2.75x070').depth / 2, 0.01, 'the purlins lie on them');
  const lugs = m.state.members.filter((q) => /^z\d+:f2\.F.*p$/.test(q.gen)).map((q) => q.outline.pts.length); ok(lugs.length === 2, 'fly braces at the middle beam, by its own depth');
  m.change('x', (tx) => tx.updateMember(ids[1], { start: [0, 5000, 3900], end: [8000, 5000, 3900] })); ok(said(m, { hosts: ids, girt: '' }).problems.some((q) => q.hard && q.code === 'stand-uneven'), 'one that is lower than the others is no longer in their plane');
}
{ // the frames move, get longer and go: the form reads them again
  const m = frames({ bays: '2x6000' }), r = put(m, { clip: 'bolt' }), hosts = m.gen(r.id).rec.hosts, n = m.state.members.length, h = holes(m);
  const last = hosts.filter((id) => Math.abs(m.member(id).start[1] - 12000) < 1);
  m.change('longer', (tx) => { for (const id of last) { const q = m.member(id); tx.updateMember(id, { start: [q.start[0], 13000, q.start[2]], end: [q.end[0], 13000, q.end[2]] }); } }); put(m, m.gen(r.id).rec, { id: r.id, keep: true });
  ok(m.state.members.length === n && holes(m) === h && m.state.members.filter((q) => q.name === 'Purlin').some((q) => Math.max(q.start[1], q.end[1]) > 12900), 'a bay made longer: the purlins follow, no hole twice');
  m.change('gone', (tx) => tx.removeMembers([last[0]])); ok(said(m, m.gen(r.id).rec).problems.some((q) => q.hard && q.code === 'stand-gone' && q.fills.n === 1), 'a piece taken out is missed');
}
{ // copied with its frames it stands on the copy
  const m = frames({ bays: '6000' }); put(m, { clip: 'bolt' }); const all = m.state.members.map((q) => q.id), { clip } = C.copyClip(m.state, all.map((id) => ({ kind: 'member', id })), { connections: true }); m.change('paste', (tx) => C.pasteInto(tx, clip, [0, 20000, 0]));
  const g = m.state.gens[1]; ok(g && g.rec.hosts.length === m.state.gens[0].rec.hosts.length && g.rec.hosts.every((id) => !all.includes(id) && m.member(id)), 'the copy stands on the copied frames'); const h = holes(m); put(m, g.rec, { id: g.id, keep: true }); ok(holes(m) === h && !clashCheck(m.state, build(m.state)).clashes.length, 'and made again it uses the holes that are there: ' + [h, holes(m)]);
}

// ---- what is found, and what is refused ----
{
  const m = frames({ bays: '3x6000', strut: 'W8x18' }), S = standSets(m.state); ok(S[0].frames === 4 && S[0].beams === 8 && S[0].cols === 8 && S[0].angle === 0, 'the frames, not the struts along the building: ' + JSON.stringify(S.map((s) => [s.angle, s.frames, s.beams, s.cols])));
  const [one] = S, beam = one.hosts.find((id) => m.member(id).type === 'beam'), code = (hosts, more = {}) => said(m, { hosts, ...more }).problems.filter((p) => p.hard).map((p) => p.code).join(), strut = m.state.members.find((q) => q.profile === 'W8x18').id, at = (y) => one.hosts.filter((id) => Math.abs(m.member(id).start[1] - y) < 1);
  ok(code([]) === 'stand-none' && code(at(0)) === 'stand-one' && code([...one.hosts, strut]) === 'stand-turned' && code(one.hosts.filter((id) => id !== beam)) === 'stand-uneven', 'nothing, one frame, a strut among them, a beam short'); ok(code(one.hosts.filter((id) => m.member(id).type === 'beam'), { purlin: '' }) === 'stand-nothing' && code(one.hosts, { walls: 'left' }) === '', 'no columns for girts; one wall');
  ok(code(one.hosts.filter((id) => id !== at(0).find((k) => m.member(k).type === 'column'))) === '' && said(m, { hosts: one.hosts.filter((id) => id !== at(0).find((k) => m.member(k).type === 'column')) }).problems.some((p) => p.code === 'wall-lack'), 'a column not chosen: said, the roof is made'); const none = new Model(starterState()); ok(!standSets(none.state).length && said(none, {}).problems[0].code === 'stand-none', 'an empty model');
  for (const p of said(m, { hosts: at(0) }).problems) ok(!/\{|gen\./.test(tr('gen.prob.' + p.code, p.fills)), 'in words');
  const was = J(m), t = trial(m.state, { rec: cleanRec({ kind: 'purlins', hosts: one.hosts }), tr, profileOf }); ok(t.ok && J(m) === was && t.under.length === one.hosts.length && t.parts.every((p) => !one.hosts.includes(p.member)), 'the picture has the frames under them, and leaves the model alone');
}
{ // tubes
  const m = new Model(starterState()), ids = []; m.change('h', (tx) => [0, 5000].forEach((y) => ids.push(tx.addMember({ type: 'beam', profile: 'HSS8x4x1/4', start: [0, y, 3000], end: [6000, y, 3000] })))); const r = put(m, { hosts: ids, girt: '' }); ok(!r.notes.length && !clashCheck(m.state, build(m.state)).clashes.length, 'on tubes, welded supports'); ok(said(m, { hosts: ids, girt: '', clip: 'bolt' }).problems.some((p) => p.hard && p.code === 'clip-tube'), 'no bolts into a tube');
}

// ---- a door by a row of the same height: on these frames and on those of the portal form ----
{
  const { lookInto } = await load('gen-clash.js'), m = frames({ bays: '3x6000' }), hosts = standSets(m.state)[0].hosts, look = (rec, on) => { const T = trial((on || new Model(starterState())).state, { rec: cleanRec(rec), tr, profileOf }); if (!T.ok) return T.error; const g = lookInto(T); let r; do r = g.next(); while (!r.done); return r.value.n; };
  for (const [kind, more, on] of [['portal', { bays: '3x6000' }, null], ['purlins', { hosts }, m]]) {
    const at = (x) => look({ kind, ...more, girt: '8CS2.5x070', ...x }, on);
    ok([2700, 2950, 3000, 3150, 3400].every((h) => at({ doors: 'L2 3000x' + h }) === 0), kind + ': welded supports, any height'); ok([2700, 2950, 3000, 3150, 3400].every((h) => at({ girt: 'C8x11.5', run: 'lap', doors: 'L2 3000x' + h }) === 0), kind + ': lapped channels: the header does not lap, nor the row that stops there');
    ok(at({ clip: 'bolt', doors: 'L2 3000x2800' }) === 0 && at({ clip: 'bolt', doors: 'L2 3000x3160' }) === 0 && [2830, 3000, 3130].every((h) => /no room on the column/.test(at({ clip: 'bolt', doors: 'L2 3000x' + h }))), kind + ': angles: clear of each other, or refused with the heights that do');
  }
}

// ---- the file, the older copy, the sheet ----
{
  const m = frames({ bays: '2x6000' }), v0 = JSON.parse(m.toJSON()).version, r = put(m, { sag: 1, sagDiag: true }), file = JSON.parse(m.toJSON()), back = readModel(file); ok(v0 < VERSION_PURLINS && file.version === VERSION_PURLINS && !back.warnings.length && JSON.stringify([back.state.gens, back.state.members]) === JSON.stringify([m.state.gens, m.state.members]), 'the file says its version and comes back the same');
  const b = build(m.state), mk = markParts(b), old = olderModel(m, { built: b, marks: mk }); ok(!old.why && !old.model?.state.gens, 'the copy for an older build has the steel and no form: ' + old.why);
  const { drawingSet } = await load('drawings.js'), set = drawingSet(m.state, b, mk), s = set.sheets.find((q) => q.id === 'gen:' + r.id), text = s?.items.filter((i) => i.k === 'text').map((i) => i.s).join(' ') || ''; ok(s?.number.startsWith('PU-') && /NOT CHECKED/.test(text) && !/sheet\.|gen\.|\{/.test(text), 'its setting-out sheet: ' + s?.number + ' ' + text.slice(0, 200));
  const { formLines, looseNuts } = await load('gen-shop.js'), rods = b.parts.filter((p) => m.member(p.id)?.name === 'Sag rod'), askew = rods.filter((p) => /:SD/.test(m.member(p.id).gen)); ok(askew.length === 8 && looseNuts(b)[0].count === rods.length * 4, 'nuts for every rod, the askew ones too: ' + [askew.length, rods.length, looseNuts(b)[0]?.count]); ok(/beveled/.test(formLines(b, askew).join()) && !/beveled/.test(formLines(b, rods.filter((p) => !askew.includes(p))).join()), 'and wedge washers for those');
}

// ---- strength: as the portal form tells it for the same rows ----
{
  const { checkPurlins, proposePurlins } = await load('purlins-check.js'), { checkPortal } = await load('portal-check.js'), R = await load('portal-check-report.js'), set = { dead: 0.25, wall: 0.1, live: 1, snow: 0, sheet: 'screwed', wind: { v: 45, exp: 'C' }, seis: false }, m = frames({ bays: '4x6000' });
  for (const p of [{}, { run: 'lap' }]) {
    const rec = cleanRec({ kind: 'purlins', hosts: standSets(m.state)[0].hosts, check: set, ...p }), a = checkPurlins(rec, rec.check, buildOpts(m.state, rec)), f = cleanRec({ kind: 'portal', bays: '4x6000', check: set, ...p }), q = checkPortal(f, f.check, { profileOf }).rows.filter((r) => /purlin|girt/.test(r.role));
    ok(a.rows.length === 2 && a.rows.every((r, i) => r.role === q[i].role && Math.abs(r.util - q[i].util) < 1e-5 && r.id === q[i].id), 'the same use: ' + a.rows.map((r) => r.util.toFixed(3))); ok(a.open.includes('under') && a.status === 'over', 'the frames are said not to be checked');
    const N = await proposePurlins(rec, rec.check, { ...buildOpts(m.state, rec), cold: ['8ZS2.75x085', '8ZS2.75x105', '10ZS2.75x085', '10ZS2.75x105'] }); ok(N.changes.length === 1 && N.res.status !== 'over', 'a larger one is found: ' + JSON.stringify(N.changes));
    const t = R.portalTables({ rec, res: a, t: tr, name: 'z1' }), say = JSON.stringify(t); ok(t.length >= 5 && !/gen\.chk|undefined|NaN|\{\w+\}/.test(say), 'its report is whole: ' + (say.match(/.{30}(gen\.chk|undefined|NaN|\{\w+\}).{30}/) || [''])[0]);
  }
  const bare = cleanRec({ kind: 'purlins', hosts: standSets(m.state)[0].hosts, check: {} }), e = checkPurlins(bare, bare.check, buildOpts(m.state, bare)); ok(e.status === 'open' && ['dead', 'live', 'snow', 'wind', 'sheet'].every((k) => e.missing.includes(k)), 'no loads: not complete, and which are missing: ' + e.missing);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
