/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-plan.js — what new mark rules (mark-rules.js) would do to a model, before anything is changed. No DOM.
 *
 *   planNumbering(state, built, marks, { rules | scheme, perPhase? }, { release }) →
 *     { numbering     what tx.setNumbering gets: a plain scheme when that says it all and every kept mark holds, else rules
 *       kept          what tx.setKeptMarks gets. Marks kept, and marks on sheets issued before marks were kept, stay as they are; with release they all go
 *       marks         the model marked that way (footingMark with it)
 *       changes       [{ of: 'part' | 'asm' | 'foot', from, to, n, what }] pieces by old and new mark; what: the profile of the first; ids: the pieces
 *       stay          how many kept marks there are (those that go, with release)
 *       issued        [{ sheet, number, from, to }] issued sheets whose own mark would change (only with release)
 *       used          marks-by-rule.js used, or null · notes [{ key, …values }] what the user should know (mrule.note.<key>) }
 *   applyPlan(tx, plan) writes it (one undo step with whatever else the edit does)
 *   withoutRules(state, built, marks) → { state, n } a copy for a build without mark rules, n pieces with another mark there; or null when there is nothing to take out
 */
import { markParts, markFootings } from './marks.js';
import { keptFrom } from './kept-marks.js';
import { isCoverMark } from './cover/marks.js';
import { saysOf } from './mark-notes.js';
import { cleanRules, schemeOf, markOpts, newKept, usesRules, KINDS } from './mark-rules.js';
import { cleanScheme, PART_PREFIX, ASM_PREFIX, PREFIX_RE, MARK_RE } from './numbering.js';

const marked = (state, built, pits) => { const o = markOpts(state), m = markParts(built, o); m.footingPits = pits; m.footingMark = markFootings(state.footings, { ...o, pits }); return m; };
const of3 = (m) => [['part', m.partMark], ['asm', m.asmMark], ['foot', m.footingMark || new Map()]];
const bare = (k) => { const { f, n, o, ...x } = k; return x; };

/** The kept marks as they hold under any rules: what kind each piece is, and its form said without the marks of its parts. Those of issued sheets come in too. */
function stamped(state, marks) {
  const kept = (state.keptMarks || []).filter((k) => !isCoverMark(k)), had = new Set(kept.map((k) => k.id)), all = new Map(keptFrom(marks, state.footings).map((k) => [k.id, k])), maps = Object.fromEntries(of3(marks));
  const kindOf = (of, id) => marks.byRule?.kindOf(of, id) ?? marks.kindOf?.(of, id), out = [];
  for (const k of kept) {
    const of = k.id.split(':')[0]; if (of === 'foot') { out.push(k); continue; }
    const id = k.ids.find((q) => maps[of].get(q) === k.m), same = all.get(k.id)?.s === k.s;
    out.push({ ...k, ...(id && !k.f ? { f: kindOf(of, id) } : {}), ...(id && same && of === 'asm' ? { s: marks.print('assembly', id) } : {}) });
  }
  const on = new Set();
  for (const x of state.issues || []) { const m = /^(assembly|shop):([^:]+)$/.exec(x.sheet || ''); if (m) on.add((m[1] === 'shop' ? 'part:' : 'asm:') + m[2]); }
  for (const id of [...on]) if (id.startsWith('asm:')) for (const q of marks.assemblies.find((a) => a.mark === id.slice(4))?.members || []) on.add('part:' + q);
  for (const id of on) if (!had.has(id) && all.has(id)) { const k = all.get(id), of = id.split(':')[0]; out.push({ ...k, f: kindOf(of, k.ids[0]), ...(of === 'asm' ? { s: marks.print('assembly', k.ids[0]) } : {}) }); }
  return out;
}
/** Does every piece that has a kept mark now have it there too? */
const holds = (kept, was, now) => { const a = Object.fromEntries(of3(was)), b = Object.fromEntries(of3(now)); return kept.every((k) => { const of = k.id.split(':')[0]; return k.ids.every((id) => a[of].get(id) !== k.m || b[of].get(id) === k.m); }); };

export function planNumbering(state, built, marks, next, { release = false } = {}) {
  const rules = 'rules' in next ? cleanRules(next.rules) : null, said = 'rules' in next ? schemeOf(rules) : { scheme: cleanScheme(next.scheme) }, base = { perPhase: (next.perPhase ?? state.numbering?.perPhase) !== false, ...(state.numbering?.shopBolts ? { shopBolts: true } : {}) }, pits = marks.footingPits || null;
  const kept = release ? [] : stamped(state, marks), notes = [];
  let numbering = null, keep = kept, now = null;
  if (said) {   // the plain way, as every build knows it, if the kept marks bear it
    const plain = kept.map(bare), s = { ...state, numbering: { ...base, ...(said.scheme ? { scheme: said.scheme } : {}) }, keptMarks: plain };
    if (plain.every((k) => MARK_RE.test(k.m))) {
      const m = marked(s, built, pits);
      if (holds(kept, marks, m)) {
        const again = new Map(keptFrom(m, state.footings).map((k) => [k.id, k]));
        numbering = s.numbering; now = m;
        keep = plain.map((k, i) => { const old = (state.keptMarks || []).find((q) => q.id === k.id), a = again.get(k.id); return old && !newKept(old) && !state.numbering?.rules ? old : a && a.ids.some((id) => kept[i].ids.includes(id)) ? { ...k, s: a.s } : k; });
      }
    }
  }
  if (!numbering) {
    const r = rules || (said?.scheme ? fromScheme(said.scheme) : { v: 1 });
    numbering = { ...base, rules: r }; now = marked({ ...state, numbering, keptMarks: kept }, built, pits);
  }
  const by = new Map(), foot = new Map((state.footings || []).map((f) => [f.id, f])), a = of3(marks), b = Object.fromEntries(of3(now));
  for (const [of, was] of a) for (const [id, from] of was) {
    const to = b[of].get(id); if (to === from) continue;
    const key = of + '|' + from + '|' + to, had = by.get(key);
    if (had) { had.n++; had.ids.push(id); } else { const f = foot.get(id); by.set(key, { of, from, to, n: 1, ids: [id], what: of === 'foot' ? [f?.L, f?.B, f?.H].map((v) => Math.round(v)).join(' x ') : built.byId.get(id)?.profileName || '' }); }
  }
  const nat = (x, y) => x.localeCompare(y, 'en', { numeric: true }), rank = { asm: 0, part: 1, foot: 2 }, changes = [...by.values()].sort((x, y) => rank[x.of] - rank[y.of] || nat(x.from, y.from) || nat(x.to, y.to));
  const issued = [], seen = new Set();
  for (const x of [...(state.issues || [])].reverse()) {
    const m = /^(assembly|shop):([^:]+)$/.exec(x.sheet || ''); if (!m || seen.has(x.sheet)) continue; seen.add(x.sheet);
    const c = changes.filter((q) => q.of === (m[1] === 'shop' ? 'part' : 'asm') && q.from === m[2]); if (c.length) issued.push({ sheet: x.sheet, number: x.number || m[2], from: m[2], to: [...new Set(c.map((q) => q.to))].join(', ') });
  }
  if ((state.issues || []).length && !!(now.byRule?.no || now.byRule?.loc) && (!!now.byRule?.no !== !!marks.byRule?.no || now.byRule?.loc !== marks.byRule?.loc)) notes.push({ key: 'sheets' });   // written on sheets already issued
  const used = now.byRule?.used || null, R = cleanRules(numbering.rules);
  if (used) {
    (R.rows || []).forEach((r, i) => { if (!used.has(r.of + '|' + i)) notes.push({ key: 'unused', n: i + 1 }); });
    const list = [...used], over = new Set();
    for (const [k, u] of list) for (const [q, v] of list) if (k !== q && k.split('|')[0] === q.split('|')[0] && u.ser.pre.toLowerCase() === v.ser.pre.toLowerCase() && u.ser.start < v.ser.start && u.last >= v.ser.start) { const pre = u.ser.pre + v.ser.start; if (!over.has(pre)) { over.add(pre); notes.push({ key: 'over', from: u.ser.pre + u.ser.start, to: pre }); } }
  }
  // a mark given before, when less counted, stays on all its pieces: what now tells them apart is said here, as it is on the drawings and in the lists
  for (const [key, m] of now.byRule?.mixed || []) {
    const counts = Object.keys(m).filter((k) => R?.[k] !== false); if (!key.startsWith('part:') || !counts.length) continue;
    if (notes.filter((q) => q.key === 'mixed').length >= 8) { notes.push({ key: 'mixed-more' }); break; }
    const mark = key.slice(5), only = { byRule: { mixed: new Map([[key, Object.fromEntries(counts.map((k) => [k, m[k]]))]]) } }; notes.push({ key: 'mixed', mark, list: saysOf(only, {}, mark).join('. ') });
  }
  return { numbering, kept: keep, marks: now, changes, stay: release ? (state.keptMarks || []).filter((k) => !isCoverMark(k)).length : keep.length, issued, used, notes };
}
export function applyPlan(tx, plan) { const { perPhase } = plan.numbering; tx.setNumbering('rules' in plan.numbering ? { perPhase, rules: plan.numbering.rules } : { perPhase, scheme: plan.numbering.scheme || null }); tx.setKeptMarks(plan.kept); }

const fromScheme = (s) => cleanRules({ v: 1, base: Object.fromEntries(['part', 'asm'].map((k) => [k, Object.fromEntries(Object.entries(s[k] || {}).map(([q, pre]) => [q, { pre, start: 1 }]))])), pad: s.pad });

export function withoutRules(state, built, marks) {
  if (!usesRules(state)) return null;
  const R = cleanRules(state.numbering?.rules), out = structuredClone(state); let scheme = cleanScheme(state.numbering?.scheme);
  if (R) {
    const s = { part: {}, asm: {}, pad: Math.min(4, R.pad || 0) };
    for (const [k, usual] of [['part', PART_PREFIX], ['asm', ASM_PREFIX]]) for (const q of KINDS) { const p = R.base?.[k]?.[q]?.pre ?? usual[q], pre = p && p + (R.sep || ''); if (pre !== usual[q] && PREFIX_RE.test(pre)) s[k][q] = pre; }
    scheme = cleanScheme(s);
  }
  out.numbering = { perPhase: state.numbering?.perPhase !== false, ...(scheme ? { scheme } : {}) };
  for (const m of out.members) delete m.finish;
  const kept = (out.keptMarks || []).filter((k) => MARK_RE.test(k.m)).map(bare); if (kept.length) out.keptMarks = kept; else delete out.keptMarks;
  const plain = { ...built, parts: built.parts.map((p) => (p.finish ? { ...p, finish: undefined } : p)) }; plain.byId = new Map(plain.parts.map((p) => [p.id, p]));
  const now = marked(out, plain, marks.footingPits || null), b = Object.fromEntries(of3(now)), moved = new Set();
  for (const [of, was] of of3(marks)) for (const [id, m] of was) if (b[of].get(id) !== m) moved.add(id);
  return { state: out, n: moved.size };
}
