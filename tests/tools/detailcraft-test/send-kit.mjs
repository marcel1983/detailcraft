/* SPDX-License-Identifier: Apache-2.0 */
/** send-kit.mjs — what the tests of "Send to production" share: made-up models of a few beams, and the model built, marked, drawn and issued as the windows do it. No DOM. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const APP = process.env.DC_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
export const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
export const I18n = await load('i18n.js'); I18n.init({ strings: strings('en') });
export const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Mr = await load('mark-rules.js'), Is = await load('issues.js'), Co = await load('issue-copies.js'), Km = await load('kept-marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), St = await load('prod-state.js'), Part = await load('prod-part.js');

export const tally = { pass: 0, fail: 0 };
export const ok = (c, m, extra = '') => { if (c) tally.pass++; else { tally.fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + String(extra).slice(0, 700) : '')); } };
export const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, `${JSON.stringify(a)?.slice(0, 330)} vs ${JSON.stringify(b)?.slice(0, 330)}`);
export const throws = (fn, m, re = /./) => { try { fn(); ok(false, m, 'nothing said'); } catch (e) { ok(re.test(e.message) && !/^[a-z]+\.[a-z.-]+$/.test(e.message), m, e.message); } };
export const done = (name) => { console.log(`${name}: ${tally.pass} passed, ${tally.fail} failed`); process.exit(tally.fail ? 1 : 0); };

/** Six beams W16x26 of 6 m, one beside the other, and one of 5 m: B1 x6, B2 x1. */
export function six({ n = 6, more = true } = {}) {
  const m = new Md.Model(Md.emptyState('Six beams')), ids = [];
  m.change('beams', (tx) => { for (let i = 0; i < n; i++) ids.push(tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, i * 1000, 3000], end: [6000, i * 1000, 3000] })); if (more) ids.push(tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 9000, 3000], end: [5000, 9000, 3000] })); });
  return { m, ids };
}
/** A model as the windows see it. */
export function full(m) {
  const state = m.state || m, built = build(state), o = Mr.markOpts(state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(state.footings, o);
  const pieces = St.piecesOf(state, built, marks), revs = St.revsOf(state);
  return { state, built, marks, pieces, revs, prog: St.progress(state, pieces, revs, marks), homes: Part.boltHomes(state, built, pieces) };
}
export const asmQty = (c) => c.marks.assemblies.map((a) => a.mark + ' x' + a.count).sort(), partQty = (c) => c.marks.parts.map((a) => a.mark + ' x' + a.count).sort();
export const dwgOf = (state, c, o = {}) => Dw.drawingSet(state, c.built, c.marks, { date: '2026-12-25', ...o });
export const shopOf = (state, c, o = {}) => Sh.shopSet(c.built, c.marks, { state, model: state.name, date: '2026-12-25', issues: state.issues, ...o });
/** Issues these sheets of a set, or all that need it, with their copies. */
export async function issue(m, of, only = () => true) {
  const c = full(m), set = of(m.state, c), sheets = set.sheets.filter(only), list = Is.planIssue(set.sheets, m.state.issues, sheets.map((s) => s.id), { date: '2026-12-25', note: '', plain: set.plain() }), kept = Km.keptFrom(c.marks, m.state.footings, sheets);
  const now = of(Md.issuedState(m.state, list, kept), c), { copies, pictures } = await Co.makeCopies(now.sheets, list); for (const p of pictures) m.issueCopies.put(p);
  for (const x of list) if (copies.has(x.sheet)) x.copy = m.issueCopies.put(copies.get(x.sheet));
  m.change('issue', (tx) => { tx.addIssues(list); tx.keepMarks(kept); }); return list;
}
export const statusOf = (m, of, id) => { const c = full(m), s = of(m.state, c).sheets; return Is.sheetStatus(s, m.state.issues).get(id); };
/** A sending written straight into the model, for what looks only at the marks (send-plan.js makes the real ones). */
export const Sr = await load('send-rec.js');
export function rawSend(m, ids, more = {}) {
  const c = full(m), mk = c.marks, set = new Set(ids), rows = (of, map, all, print) => { const by = new Map(); for (const id of all) { const k = map.get(id); (by.get(k) || by.set(k, []).get(k)).push(id); } return [...by].map(([k, l]) => ({ m: k, s: mk.print(print, l[0]), ids: l, ...(of === 'asm' && mk.byRule?.no ? { n: l.map((id) => mk.byRule.no.get(id)) } : {}) })); };
  const left = new Set(c.marks.assemblies.filter((a) => a.ids.some((id) => set.has(id))).flatMap((a) => a.ids).filter((id) => !set.has(id))), l = m.state.sendings || [], rec = { id: 'sn-' + (l.length + 1), no: l.length + 1, name: '', at: '2026-12-25', eq: 0, rev: 'A', asm: rows('asm', mk.asmMark, ids, 'assembly'), part: rows('part', mk.partMark, c.built.parts.filter((p) => set.has(mk.asmOf.get(p.id))).map((p) => p.id), 'shop'), sheets: [], file: '', ...more };
  m.change('send', (tx) => Sr.putSendings(tx, [...l, { id: rec.id, ...Sr.cleanSending(rec).rec }]));
  const n = full(m).marks; if (left.size && rec.eq < 2) m.change('kept', (tx) => tx.keepMarks(Km.keptFrom({ ...n, assemblies: n.assemblies.filter((a) => a.ids.some((id) => left.has(id))), parts: n.parts.filter((a) => a.ids.some((id) => left.has(id))) }, [])));
  return rec;
}

/** Sending as the window does it. */
export const Sp = await load('send-plan.js'), Sf = await load('send-files.js');
const Lx = await load('lists-xlsx.js'), { ncSet } = await load('nc-set.js'), { nestBars, piecesFromMarks } = await load('nest.js'), { rehome } = await load('sheet-anchor.js');
export const CLOCK = [2026, 12, 25, 9, 30, 0];
export function world(m) {
  const c = full(m); return { ...c, issueCopies: m.issueCopies, refFiles: m.refFiles, stem: 'Job', make: { drawings: (s, marks) => dwgOf(s, { ...c, marks }), shop: (s, marks) => shopOf(s, { ...c, marks }),
    lists: (p) => Lx.listSheets({ ...p, schedule: null, nest: nestBars(piecesFromMarks(p.marks), { stock: { '*': [12000] }, kerf: 3, trim: 10, keep: 1000 }) }), nc: (p) => ({ files: ncSet({ built: p.built, marks: p.marks, order: 'Job' }).files, notes: '' }) } };
}
export const plan = (m, o) => Sp.planSend(world(m), { at: '2026-12-25', by: 'Ana', name: '', note: '', eq: 0, clock: CLOCK, ...o });
export async function send(m, o) { const p = await plan(m, o); if (p.why) throw new Error(p.why); Sp.storePlan(m, p); m.change('send', (tx) => Sp.putPlan(tx, p)); return p; }
/** The model with the app's own follower: notes go with their pieces. */
export function followed(m) { m.follow = (tx, s) => { const c = m.was; rehome(tx, s, { marks: c.marks, built: c.built, after: () => { const d = full(s); return { marks: d.marks, built: d.built }; } }); }; const keep = () => { m.was = full(m); }; m.on?.(keep); keep(); return m; }
