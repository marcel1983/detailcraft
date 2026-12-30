/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-styles.js: the ready ways of numbering a project (each a set of mark rules, mark-rules.js), how firm a mark is, and why two pieces do not share one. No DOM.
 *
 *   STYLES                        [{ id, rules, perPhase? }]    perPhase: only where the way of numbering says it; else the project's own stays
 *       simple   B-01, and P-01 for its plates; the main part has the mark of its assembly     phase   the same counted phase by phase, 2-B-01
 *       place    numbered as they stand, level by level                                        each    B-01/1, B-01/2: every placed assembly has its own number
 *   styleOf(numbering) → 'usual' (the program's marks, nothing set), the id of a style, or 'own'
 *   nextOf(style) → what planNumbering (mark-plan.js) takes; 'usual' too
 *   markStates(state, marks) → { of(kind, mark), count: { free, kept, issued, shop }, all }     kind: 'part' | 'asm' | 'foot'
 *       free: it can still change with the model · kept: it stays · issued: a drawing that names it was issued · shop: it was sent to production. The firmest one counts.
 *   whyApart({ state, built, marks }, a, b) → { same: { part, asm }, why: [{ key, a, b }] }     a, b: ids of two parts; why: what tells them apart, the plainest first (mstyle.why.<key>).
 *       Of two equal parts welded to pieces that differ, it is what tells those pieces apart
 */
import { cleanRules } from './mark-rules.js';
import { weldForm, holesAlike } from './marks.js';
import { shopStuds } from './studs.js';

const PLAIN = { v: 1, sep: '-', pad: 2, main: 'asm', base: { part: { plate: { pre: 'P', start: 1 }, angle: { pre: 'A', start: 1 } } } };
export const STYLES = Object.freeze([
  { id: 'simple', rules: PLAIN, perPhase: false }, { id: 'phase', rules: PLAIN, perPhase: true },
  { id: 'place', rules: { ...PLAIN, order: 'level', loc: true } }, { id: 'each', rules: { ...PLAIN, pos: true } },
]);
const said = (r) => JSON.stringify(cleanRules(r));

export function styleOf(numbering) {
  if (!numbering?.rules) return numbering?.scheme ? 'own' : 'usual';
  const r = said(numbering.rules), per = numbering.perPhase !== false; if (r === said({ v: 1 })) return 'usual';   // set, and nothing else than the program's own
  return STYLES.find((s) => said(s.rules) === r && (s.perPhase === undefined || s.perPhase === per))?.id || 'own';
}
export function nextOf(id) { const s = STYLES.find((x) => x.id === id); return s ? { rules: s.rules, ...(s.perPhase === undefined ? {} : { perPhase: s.perPhase }) } : { rules: { v: 1 } }; }

const RANK = { free: 0, kept: 1, issued: 2, shop: 3 };
export function markStates(state, marks) {
  const at = new Map(), put = (id, how) => { if (RANK[how] > (RANK[at.get(id)] || 0)) at.set(id, how); }, parts = new Map(marks.assemblies.map((a) => [a.mark, a.members]));
  for (const k of state.keptMarks || []) put(k.id, 'kept');
  for (const x of state.issues || []) {
    const m = /^(assembly|shop|footing):([^:]+)$/.exec(x.sheet || ''); if (!m) continue;
    put({ assembly: 'asm:', shop: 'part:', footing: 'foot:' }[m[1]] + m[2], 'issued'); if (m[1] === 'assembly') for (const p of parts.get(m[2]) || []) put('part:' + p, 'issued');
  }
  for (const x of state.sendings || []) if (!x.void) for (const of of ['asm', 'part']) for (const r of x[of]) put(of + ':' + r.m, 'shop');
  const count = { free: 0, kept: 0, issued: 0, shop: 0 }, of = (kind, mark) => at.get(kind + ':' + mark) || 'free', now = new Set([...marks.parts.map((r) => 'part:' + r.mark), ...marks.assemblies.map((r) => 'asm:' + r.mark), ...[...(marks.footingMark?.values() || [])].map((m) => 'foot:' + m)]);
  for (const id of now) count[at.get(id) || 'free']++;
  return { of, count, all: now.size };
}

const mm = (v) => Math.round(v), lengthOf = (p) => mm(p.curve ? p.curve.dev : p.length), up = (s) => String(s || '').toUpperCase().replace(/\s+/g, ' ').trim();
const tally = (l) => { const m = new Map(); for (const k of l) m.set(k, (m.get(k) || 0) + 1); return m; };
const listOf = (l) => [...tally(l)].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })).map(([k, n]) => (n > 1 ? n + ' x ' : '') + k).join(', ');
const size = (v) => Number(Number(v).toFixed(1)), holeText = (p) => listOf(p.holes.map((h) => 'Ø' + size(h.d) + (h.slot ? ' x ' + size(h.d + h.slot.run) : ''))), cutText = (p) => listOf(p.cuts.map((c) => mm(c.length || 0) + ' x ' + mm(c.depth || 0)));

export function whyApart({ state, built, marks }, a, b) {
  const p = built.byId.get(a), q = built.byId.get(b); if (!p || !q) return null;
  const R = marks.byRule ? cleanRules(state.numbering?.rules) : null, why = [], add = (key, x, y) => { if (x !== y) why.push({ key, a: x, b: y }); return x !== y; };
  const partA = marks.partMark.get(a), partB = marks.partMark.get(b), ma = marks.asmOf.get(a), mb = marks.asmOf.get(b), asmA = marks.asmMark.get(ma), asmB = marks.asmMark.get(mb), same = { part: partA === partB, asm: asmA === asmB };
  if (same.part && same.asm) return { same, why };
  const main = ma === a && mb === b, alike = same.part || marks.print('shop', a) === marks.print('shop', b);
  if (!main && same.part) return { same, why: whyApart({ state, built, marks }, ma, mb)?.why || [] };
  if (marks.phased) add('phase', String(p.phase || 1), String(q.phase || 1));
  if (!alike) {
    const n = why.length;
    add('type', p.markAs || p.type, q.markAs || q.type); add('profile', p.profileName, q.profileName);
    if (R?.grade !== false && up(p.material) !== up(q.material)) add('material', p.material, q.material);
    add('length', lengthOf(p), lengthOf(q));
    if (R?.finish !== false && up(p.finish) !== up(q.finish)) add('finish', p.finish || '', q.finish || '');
    if (R?.camber !== false) add('camber', mm(p.camber?.c || 0), mm(q.camber?.c || 0));
    add('holes', holeText(p), holeText(q)); add('cuts', cutText(p), cutText(q));
    if (why.length === n) why.push({ key: holesAlike(p, q, R?.holes || 1) ? 'form' : 'holesat', a: '', b: '' });
  }
  if (!same.asm && main && marks.print('assembly', ma) !== marks.print('assembly', mb)) {
    const own = (m) => built.parts.filter((x) => !x.within && x.id !== m && marks.asmOf.get(x.id) === m), A = own(ma), B = own(mb), names = (l) => listOf(l.map((x) => marks.partMark.get(x.id) + ' (' + x.profileName + ')')), all = [...A, ...B];
    // two welded parts are the same piece when they share the mark or what they are: marks per phase, or a rule that leaves the grade out, part one from the other
    const to = new Map(), top = (k) => { while (to.has(k)) k = to.get(k); return k; }; for (const x of all) { const m = top('m' + marks.partMark.get(x.id)), s = top('s' + marks.print('shop', x.id)); if (m !== s) to.set(m, s); }
    const kinds = (l) => l.map((x) => top('m' + marks.partMark.get(x.id))).sort().join(), plates = kinds(A) !== kinds(B); if (plates) why.push({ key: 'welded', a: names(A), b: names(B) });
    const S = [ma, mb].map((m) => shopStuds(built, m)), studs = S.map((s) => (s ? s.at.length + ' x Ø' + size(s.spec.d) + ' x ' + size(s.spec.length) : '')), pins = add('studs', ...studs), ids = (m, l) => new Set([m, ...l.map((x) => x.id)]), welds = (s) => listOf((built.welds || []).filter((w) => w.between?.every((id) => s.has(id))).map((w) => JSON.stringify(weldForm(w))));
    if (!plates && welds(ids(ma, A)) !== welds(ids(mb, B))) why.push({ key: 'welds', a: '', b: '' });
    else if (!plates && !pins && alike && !(R && why.length)) why.push({ key: A.length && !S[0] ? 'weldedat' : !A.length && S[0] ? 'studsat' : 'put', a: '', b: '' });
  }
  if (!why.length) {   // the same steel now, and two marks all the same: one of them was given before, or stays
    const S = markStates(state, marks), of = same.part ? 'asm' : 'part', x = same.part ? asmA : partA, y = same.part ? asmB : partB, h = [S.of(of, x), S.of(of, y)];
    why.push(h.some((k) => k !== 'free') ? { key: 'firm', a: h[0], b: h[1] } : { key: 'form', a: '', b: '' });
  }
  return { same, why };
}
