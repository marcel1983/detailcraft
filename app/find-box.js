/* SPDX-License-Identifier: Apache-2.0 */
/**
 * find-box.js: what is typed in the selection box over the drawing, read as pieces of the model ("W16x26", "column W12 phase 1", "length > 6000", "B1, B2"). DOM-free;
 * the model is only read. find-box-ui.js is the box.
 *
 *   indexOf(state, { built, marks, words, rcBox, connPhase }) → index
 *       words      { kinds: { 'member:beam': [word …], 'conn:baseplate': […], 'rc:wall': […], footing: […] … , steel, concrete, conn }, keys: { level, phase, length, mark, profile, material, group } },
 *                  the words of the language in use; the English ones always work too
 *       firm(kind, mark) → 'free' | 'kept' | 'issued' | 'shop' (mark-styles.js markStates), asked for with the words of words.kinds['mark:free'] …
 *       rcBox(el)  → [z low, z high] of a concrete element      connPhase(c) → the phase of a connection
 *   find(index, text, { hidden }) → { refs, n, bad, empty }   refs of everything that fits; bad = the words that say nothing in this model
 *       Words side by side all have to fit; a comma is "or". * stands for anything. Capital letters, accents, plurals and small words (de, of) do not matter.
 *       A word is tried as a kind of piece, a level or phase by its name, and then as a mark, a profile and a material: what is exactly that wins; else what starts so.
 *       With a key word before it ("mark 2", "phase 2") it is only that. Length: > < >= <= or a range 3000-6000, in mm; "6m" is 6000. Pieces of a phase that is not shown are
 *       left out, unless the phase is asked for.
 *   suggest(index, text, { hidden, limit }) → [{ text, label, facet, n }]   (facet: kind, group = a named group (groups.js), profile, mark, asm = the mark of an assembly, state = how firm its mark is, material, level, phase) ways to finish the last words, with how many pieces each would give. Only what the model has.
 *
 * Level of a piece: a beam, a slab or a footing is on the level at its top; a column, a wall or a brace that climbs is on the level it starts from; within 600 mm.
 */
import { keyOf } from './view-hidden.js';
import { groupsOf } from './groups.js';
import { membersOf } from './conn-kinds.js';
import { geoOf } from './gwall.js';
import { cornersOf as coverCorners } from './cover/cover-rec.js';
import { shapeOf as sheetShape } from './cover/shapes.js';

const NEAR = 600, SMALL_WORDS = new Set(['de', 'del', 'en', 'el', 'la', 'los', 'las', 'con', 'y', 'of', 'the', 'and', 'in', 'on', 'at', 'with']);
const EN = {
  kinds: { 'member:beam': ['beam', 'girder'], 'member:column': ['column'], 'member:brace': ['brace'], 'member:plate': ['plate'], footing: ['footing', 'pad'], stair: ['stair'], 'rc:beam': ['concrete beam'], 'rc:column': ['concrete column'], 'rc:slab': ['slab'], 'rc:wall': ['wall'], conn: ['connection'], 'mark:free': ['provisional'], 'mark:kept': ['fixed'], 'mark:issued': ['issued'], 'mark:shop': ['shop'], steel: ['steel'], concrete: ['concrete'], gwall: ['generic wall'], 'gwall:existing': ['existing wall', 'existing'], 'gwall:drywall': ['drywall'], 'gwall:masonry': ['masonry'], masonry: ['block wall', 'brick wall', 'masonry'], 'gwall:facade': ['facade'], 'gwall:other': ['other wall', 'other'], cover: ['sheeting'], 'cover:roof': ['roof sheeting', 'roof sheet'], 'cover:wall': ['wall sheeting', 'wall sheet'], 'cover:deck': ['steel deck', 'deck', 'steeldeck', 'metal deck', 'losacero'] },
  keys: { level: ['level'], phase: ['phase'], length: ['length', 'long'], mark: ['mark'], profile: ['profile', 'section'], material: ['material', 'grade'], group: ['group'] },
};
export const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const single = (w) => { const s = w.length > 4 && /[nrldj]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w; return s.length > 3 && /[nrldj]e$/.test(s) ? s.slice(0, -1) : s; };   // angle and angles, panel and paneles: one stem each
/** A profile or a material as it is compared: "A572 Gr. 50" is "A572 Gr 50", and "IPE 300" is "IPE300". The point of a number stays. */
const tight = (s) => plain(s).replace(/([a-wyz])\.|\.(?!\d)/g, '$1').replace(/\s+/g, '');
/** A name as its words that count, in the singular. */
const bare = (s) => plain(s).split(/\s+/).filter((w) => w && !SMALL_WORDS.has(w)).map(single);
const key = (s) => bare(s).join(' ');

function starFits(pattern, v) { let at = 0; const bits = pattern.split('*'); if (!v.startsWith(bits[0]) || !v.endsWith(bits.at(-1)) || v.length < bits.join('').length) return false; at = bits[0].length; for (const b of bits.slice(1, -1)) { const i = v.indexOf(b, at); if (i < 0) return false; at = i + b.length; } return v.length - bits.at(-1).length >= at; }

export function indexOf(state, { built = null, marks = null, words = {}, rcBox = () => null, connPhase = () => 1, firm = null } = {}) {
  const levels = [...(state.levels || [])].sort((a, b) => a.z - b.z), pieces = [], by = new Map(), inGroup = new Map(groupsOf(state).flatMap((g) => g.refs.map((r) => [r.kind + ':' + r.id, g.name])));
  const asm = new Set(marks?.asmMark?.values?.() || []), parts = new Set(marks?.partMark?.values?.() || []);   // which of the two a mark is
  const near = (z) => { let b = null; for (const l of levels) if (Math.abs(l.z - z) <= NEAR && (!b || Math.abs(l.z - z) < Math.abs(b.z - z))) b = l; return b || levels.filter((l) => l.z <= z).at(-1) || levels[0] || null; };
  const put = (ref, x) => { const p = { ref, own: x.own ? plain(x.own) : '', kinds: x.firm ? [...x.kinds, x.firm] : x.kinds, profile: x.profile || '', material: x.material || '', marks: [...new Set((x.marks || []).filter(Boolean).map(String))], phase: x.phase || 1, level: x.z === undefined ? '' : near(x.z)?.name || '', len: x.len ?? null, group: inGroup.get(ref.kind + ':' + ref.id) || '' }; pieces.push(p); by.set(ref.kind + ':' + ref.id, p); return p; };
  for (const m of state.members || []) {
    const lo = Math.min(m.start[2], m.end[2]), hi = Math.max(m.start[2], m.end[2]), run = Math.hypot(m.end[0] - m.start[0], m.end[1] - m.start[1]), climbs = m.type === 'column' || hi - lo > Math.max(run, NEAR) || (m.type === 'brace' && hi - lo > NEAR), part = built?.byId?.get(m.id);
    put({ kind: 'member', id: m.id }, { kinds: ['member:' + m.type, 'steel'], profile: m.profile, material: m.material, phase: m.phase, z: climbs ? lo : hi, marks: [marks?.partMark?.get(m.id), marks?.asmMark?.get(marks.asmOf?.get(m.id))], firm: firm && marks?.asmOf?.has(m.id) ? 'mark:' + firm('asm', marks.asmMark.get(marks.asmOf.get(m.id))) : null, len: part ? (part.curve ? part.curve.dev : part.length) : Math.hypot(run, hi - lo) });
  }
  for (const f of state.footings || []) put({ kind: 'footing', id: f.id }, { kinds: ['footing', 'concrete'], material: f.concrete, phase: f.phase, z: Number(f.top) || 0, marks: [marks?.footingMark?.get(f.id)], firm: firm && marks?.footingMark?.has(f.id) ? 'mark:' + firm('foot', marks.footingMark.get(f.id)) : null, len: Math.max(f.L || 0, f.B || 0) });
  for (const e of state.rc?.elements || []) { const b = rcBox(e); put({ kind: 'rc', id: e.id }, { kinds: ['rc:' + e.kind, 'concrete'], material: e.concrete || e.mat?.concrete, phase: e.phase, z: b ? (e.kind === 'column' || e.kind === 'wall' ? b[0] : b[1]) : undefined, marks: [marks?.rcLabel?.get(e.id), e.name] }); }
  for (const s of state.stairs || []) put({ kind: 'stair', id: s.id }, { kinds: ['stair', 'steel'], phase: s.phase, z: Number(s.z) || 0 });
  for (const w of state.genericWalls || []) put({ kind: 'gwall', id: w.id }, { kinds: ['gwall', 'gwall:' + w.type], phase: w.phase, z: w.z0, marks: [w.name], own: w.name, len: geoOf(w).L });   // gwall.js: they have no mark; a name of their own is found as one
  for (const w of state.masonry || []) put({ kind: 'masonry', id: w.id }, { kinds: ['masonry'], phase: w.phase, z: w.z0, marks: [w.name], own: w.name, len: Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) });   // walls of block and brick
  for (const w of state.covers || []) { const zs = coverCorners(w).map((p) => p[2]), s = sheetShape(w.shape, state.coverShapes); put({ kind: 'cover', id: w.id }, { kinds: ['cover', 'cover:' + w.kind, ...(s?.form === 'deck' && w.kind !== 'deck' ? ['cover:deck'] : [])], profile: s?.name || '', phase: w.phase, z: zs.length ? Math.min(...zs) : undefined, marks: [w.name], own: w.name }); }   // surfaces of sheets, by the shape too: a roof laid with the shape of a deck is found as a deck
  // bars placed by hand and bars read from a file are found by nothing else than the group they are in
  for (const [kind, l] of [['rchand', state.rc?.placed], ['rcbar', state.rc?.loose]]) for (const x of l || []) if (inGroup.has(kind + ':' + x.id)) put({ kind, id: x.id }, { kinds: [], phase: x.phase });
  const fit = new Map(); for (const p of built?.parts || []) if (p.conn && !p.member && marks?.partMark?.has(p.id)) { if (!fit.has(p.conn)) fit.set(p.conn, []); fit.get(p.conn).push(marks.partMark.get(p.id)); }   // the mark of a plate or an angle of a connection finds the connection
  for (const c of state.connections || []) { const m = by.get('member:' + membersOf(c).find(Boolean)), p = put({ kind: 'conn', id: c.id }, { kinds: ['conn:' + c.type, 'conn'], phase: connPhase(c), marks: fit.get(c.id) }); if (m) p.level = m.level; }

  const has = new Set(pieces.flatMap((p) => p.kinds)), kinds = new Map(), say = new Map(), keys = new Map();
  const name = (w, k) => { const q = key(w); if (!q) return; if (!kinds.has(q)) kinds.set(q, new Set()); kinds.get(q).add(k); };
  for (const [lang, set] of [[true, words.kinds || {}], [false, EN.kinds]]) for (const [k, l] of Object.entries(set)) if (has.has(k)) for (const w of l) { name(w, k); if (lang && !say.has(k)) say.set(k, plain(l[0])); }
  for (const k of has) if (!say.has(k) && EN.kinds[k]) say.set(k, EN.kinds[k][0]);
  // "existing" alone: a phase, a level or a group of that name comes first
  for (const [q, k] of kinds) if ([...k].every((x) => x.startsWith('gwall:')) && [...levels, ...(state.phases || []), ...groupsOf(state)].some((x) => x.name && key(x.name) === q)) kinds.delete(q);
  // "column" is of steel and of concrete; the longer name is of concrete alone
  for (const [a, b] of [['member:beam', 'rc:beam'], ['member:column', 'rc:column']]) if (has.has(b)) for (const set of [words.kinds, EN.kinds]) for (const w of set?.[a] || []) name(w, b);
  for (const set of [words.keys || {}, EN.keys]) for (const [k, l] of Object.entries(set)) for (const w of l) if (!keys.has(key(w))) keys.set(key(w), k);
  const vals = Object.fromEntries(Object.entries(FACETS).map(([f, of]) => [f, [...new Set(pieces.flatMap(of))].filter(Boolean).map((v) => ({ v, p: plain(v), t: f === 'mark' ? plain(v) : tight(v) }))]));   // each value once, ready to compare
  const phases = (state.phases || []).map((p) => ({ n: p.n, name: p.name || '' })), own = (k) => words.keys?.[k]?.[0] || EN.keys[k][0];
  return { pieces, levelAt: (z) => near(z)?.name || '', vals, kinds, say, keys, own, asm: (v) => asm.has(v) && !parts.has(v), levels: levels.map((l) => l.name), phases, longest: Math.max(1, ...[...kinds.keys(), ...levels.map((l) => key(l.name)), ...phases.map((p) => key(p.name))].map((w) => w.split(' ').length)) };
}

const RUN = 4;   // the most words of a profile, a material or a mark
const NUM = /^(\d+(?:[.,]\d+)?)(mm|m)?$/, mmOf = (s) => { const m = NUM.exec(s); return m ? Number(m[1].replace(',', '.')) * (m[2] === 'm' ? 1000 : 1) : null; };
const FACETS = { mark: (p) => p.marks, profile: (p) => [p.profile], material: (p) => [p.material], group: (p) => [p.group] };
/** Which pieces have the word w as facet f: exactly, or by how it starts. → [test, exact] or null */
function valueTest(X, w, facets, { start = true } = {}) {
  const q = plain(w), k = tight(w); if (!q) return null;
  const having = (l, fits) => { const hit = l.map((f) => [f, new Set(X.vals[f].filter((x) => fits(x, f)).map((x) => x.v))]).filter(([, s]) => s.size); return hit.length ? (p) => hit.some(([f, s]) => FACETS[f](p).some((v) => s.has(v))) : null; };
  if (q.includes('*')) return /[^*]/.test(q) ? having(facets, (x) => starFits(q, x.p)) : null;
  const typed = X.vals.mark.some((x) => x.v === w);   // B1 and b1 can be two marks
  const same = having(facets, (x, f) => (f === 'mark' ? (typed ? x.v === w : x.p === q) : x.p === q || x.t === k)); if (same) return same;
  if (!start || k.length < 2) return null;
  const cut = facets.filter((f) => f !== 'mark' && (f !== 'group' || facets.length === 1)), at = (x, edge) => x.t.startsWith(k) && (!edge || !/\d$/.test(k) || !/^\d/.test(x.t.slice(k.length)));
  return having(cut, (x) => at(x, true)) || having(cut, (x) => at(x, false)) || (facets.includes('group') ? having(['group'], (x) => at(x, false)) : null);   // W12 is W12x50, not W120; the name of a group last, so that it takes nothing from the rest
}
const levelTest = (X, w) => { const q = key(w), hit = X.levels.filter((l) => key(l) === q), end = hit.length ? hit : X.levels.filter((l) => bare(l).at(-1) === q); return end.length ? (p) => end.includes(p.level) : null; };
const phaseTest = (X, w) => { const q = key(w), hit = X.phases.filter((f) => String(f.n) === q || (f.name && key(f.name) === q)).map((f) => f.n); return hit.length ? Object.assign((p) => hit.includes(p.phase), { phases: hit }) : null; };

/** One alternative (no commas) → { tests, bad, phases }. */
function read(X, text) {
  const T = (text.replace(/(<=|>=|[<>=≤≥])/g, ' $1 ').match(/"[^"]*"|\S+/g) || []).map((w) => ({ w: w.replace(/^"|"$/g, ''), quoted: w[0] === '"' })), tests = [], bad = [], phases = [];
  const add = (t) => { tests.push(t); if (t.phases) phases.push(...t.phases); };
  const sizeAt = (i) => { const w = plain(T[i]?.w), v = mmOf(w), u = !/m$/.test(w) && /^(m|mm)$/.exec(T[i + 1]?.w || '')?.[1]; return v === null ? null : u ? [u === 'm' ? v * 1000 : v, 2] : [v, 1]; };   // "6m" and "6 m"
  const lengthAt = (i) => {   // → how many words it took, or 0
    const op = { '≤': '<=', '≥': '>=' }[T[i]?.w] || T[i]?.w;
    if (/^([<>]=?|=)$/.test(op || '')) { const [v, n] = sizeAt(i + 1) || []; if (v === undefined) return 0; add((p) => p.len !== null && (op === '>' ? p.len > v + 0.05 : op === '<' ? p.len < v - 0.05 : op === '>=' ? p.len >= v - 0.05 : op === '<=' ? p.len <= v + 0.05 : Math.abs(p.len - v) <= 0.5)); return 1 + n; }
    // 3-6m is from 3 m to 6 m
    const ends = plain(T[i]?.w).split('-'), r = ends.map((e, k) => mmOf(k === 0 && ends.length === 2 && !/m$/.test(e) ? e + (/m+$/.exec(ends[1])?.[0] || '') : e)); if (r.length === 2 && !r.includes(null)) { add((p) => p.len !== null && p.len >= Math.min(...r) - 0.05 && p.len <= Math.max(...r) + 0.05); return 1; }
    const one = sizeAt(i); if (one) { add((p) => p.len !== null && Math.abs(p.len - one[0]) <= 0.5); return one[1]; } return 0;
  };
  /** The longest run of words from i that is one name → [test, words taken] or null. */
  const longest = (i, most, test) => { for (let n = Math.min(most, T.length - i); n > 0; n--) { if (n > 1 && T.slice(i, i + n).some((x) => x.quoted)) continue; const t = test(T.slice(i, i + n).map((x) => x.w).join(' '), n); if (t) return [t, n]; } return null; };
  const value = (facets) => (w, n) => (n > 1 ? (w.includes('*') ? null : valueTest(X, w, facets, { start: false })) : valueTest(X, w, facets));   // "A572 Gr. 50" is one value
  for (let i = 0; i < T.length; i++) {
    const { w, quoted } = T[i]; if (!quoted && SMALL_WORDS.has(plain(w)) && T.length > 1) continue;
    let took = 0;
    // names of more than one word first: "base plate", "Level 2"
    if (!quoted) for (let n = Math.min(Math.max(X.longest + 2, RUN), T.length - i); n > 0 && !took; n--) {
      const q = key(T.slice(i, i + n).map((t) => t.w).join(' ')); if (!q || (n > 1 && SMALL_WORDS.has(plain(T[i + n - 1].w)))) continue;
      if (X.kinds.has(q)) { const k = X.kinds.get(q); add((p) => p.kinds.some((x) => k.has(x))); took = n; }
      else if (X.levels.some((l) => key(l) === q)) { add(levelTest(X, q)); took = n; }
      else if (X.phases.some((f) => f.name && key(f.name) === q)) { add(phaseTest(X, q)); took = n; }
      else if (n > 1 && n <= RUN && !T.slice(i, i + n).some((x) => x.quoted)) { const t = value(['mark', 'profile', 'material', 'group'])(T.slice(i, i + n).map((x) => x.w).join(' '), n); if (t) { add(t); took = n; } }
    }
    if (took) { i += took - 1; continue; }
    const k = !quoted && X.keys.get(key(w));
    if (k) {
      if (i === T.length - 1) continue;   // still being typed
      if (k === 'length') { const n = lengthAt(i + 1); if (n) { i += n; continue; } bad.push(w + ' ' + T[i + 1].w); i++; continue; }
      let j = i + 1; while (SMALL_WORDS.has(plain(T[j].w)) && T[j + 1]) j++;
      const got = k === 'level' ? longest(j, X.longest + 2, (v) => levelTest(X, v)) : k === 'phase' ? longest(j, X.longest + 2, (v) => phaseTest(X, v)) : longest(j, RUN, value([k]));
      if (got) { add(got[0]); i = j + got[1] - 1; } else { bad.push(w + ' ' + T[j].w); i = j; } continue;
    }
    const n = !quoted && /^[<>=≤≥]/.test(w) ? lengthAt(i) : 0; if (n) { i += n - 1; continue; }
    const t = valueTest(X, w, ['mark', 'profile', 'material', 'group']); if (t) add(t); else if (quoted || !w.includes('-') || !lengthAt(i)) bad.push(w);   // 3000-6000 alone is a length
  }
  return { tests, bad, phases };
}

function run(X, text, hidden, off) {
  const parts = String(text ?? '').slice(0, 400).split(',').map((s) => s.trim()).filter(Boolean).map((s) => read(X, s)), bad = parts.flatMap((p) => p.bad), good = parts.filter((p) => p.tests.length && !p.bad.length);
  const list = X.pieces.filter((p) => !off?.(keyOf(p.ref)) && good.some((g) => (!hidden.has(p.phase) || g.phases.includes(p.phase)) && g.tests.every((t) => t(p))));
  if (bad.length || !list.length || parts.length > 1) {   // the name that a person gave a generic wall, whatever is in it: "Glass facade, by others"
    const whole = plain(String(text ?? '').trim().replace(/^"|"$/g, '')), named = whole ? X.pieces.filter((p) => p.own === whole) : [];
    if (named.length) return { list: named.filter((p) => !off?.(keyOf(p.ref)) && !hidden.has(p.phase)), bad: [], empty: false };
  }
  return { list, bad, empty: !parts.some((p) => p.tests.length || p.bad.length) };
}
export function find(X, text, { hidden = new Set(), off = null } = {}) { const r = run(X, text, hidden, off); return { refs: r.list.map((p) => p.ref), n: r.list.length, bad: r.bad, empty: r.empty }; }

export function suggest(X, text, { hidden = new Set(), off = null, limit = 8 } = {}) {
  const s = String(text ?? '').slice(0, 400), at = s.lastIndexOf(',') + 1, head = s.slice(0, at), tail = s.slice(at).replace(/^\s+/, ''), words = tail.split(/\s+/).filter(Boolean), open = /\s$/.test(tail) || !tail;
  const out = [], seen = new Set(), most = Math.min(4, words.length);
  for (let n = open ? 0 : most; n >= (open ? 0 : 1); n--) {
    const kept = words.slice(0, words.length - n).join(' '), typed = plain(words.slice(words.length - n).join(' ')), base = kept ? run(X, kept, hidden, off) : { list: X.pieces.filter((p) => !hidden.has(p.phase) && !off?.(keyOf(p.ref))), bad: [] };
    if (base.bad.length || (kept && base.empty && !X.keys.has(key(kept)))) continue;
    const only = kept ? X.keys.get(key(words[words.length - n - 1])) : null, count = new Map(), add = (facet, v, p) => { if (!v) return; const k = facet + '\n' + v; count.set(k, (count.get(k) || 0) + 1); };
    for (const p of base.list) { for (const k of p.kinds) add('kind', k, p); for (const m of p.marks) add('mark', m, p); add('profile', p.profile, p); add('material', p.material, p); add('level', p.level, p); add('group', p.group, p); if (X.phases.length > 1) add('phase', String(p.phase), p); }
    const values = new Map(); for (const k of count.keys()) { const [f, v] = k.split('\n'); if (f !== 'kind') values.set(plain(v), (values.get(plain(v)) || 0) + 1); }
    const last = typed.split(' ').pop(), stem = [...bare(typed.slice(0, -last.length)), last].join(' ');
    for (const [k, of] of count) {
      const [facet, v] = k.split('\n'), named = facet === 'kind' ? X.say.get(v) : facet === 'phase' ? X.own('phase') + ' ' + v : facet === 'level' && !X.keys.has(bare(v)[0]) ? X.own('level') + ' ' + v : v; if (!named) continue;
      const g = facet === 'kind' && X.kinds.get(key(named)), c = g ? base.list.filter((p) => p.kinds.some((x) => g.has(x))).length : of;   // "column" is of steel and of concrete
      if (only && only !== facet) continue; if (open && kept && base.list.length === c) continue;   // says nothing more
      const forms = [plain(named), key(named), plain(v), ...(facet === 'phase' ? [plain(X.phases.find((f) => String(f.n) === v)?.name)] : [])], near = (facet === 'profile' || facet === 'material') && tight(v).startsWith(tight(typed)), rank = !typed ? 1 : forms.includes(typed) || key(typed) === key(named) ? 0 : near ? 1 : forms.some((f) => f.startsWith(typed) || f.startsWith(stem)) ? 1 : typed.length > 1 && forms.some((f) => f.includes(typed)) ? 2 : -1; if (rank < 0) continue;
      const twin = facet !== 'kind' && (values.get(plain(v)) > 1 || X.kinds.has(key(v))) && FACETS[facet], put = only ? v : twin ? X.own(facet) + ' ' + v : named, full = head + (head && !/\s$/.test(head) ? ' ' : '') + (kept ? kept + ' ' : '') + (/\s/.test(v) && FACETS[facet] ? put.replace(v, '"' + v + '"') : put);
      if (seen.has(facet + v) || seen.has(full)) continue; seen.add(facet + v).add(full);
      const label = facet === 'phase' ? named + (X.phases.find((f) => String(f.n) === v)?.name ? ' · ' + X.phases.find((f) => String(f.n) === v).name : '') : named;
      out.push({ text: full, label, facet: facet === 'mark' && X.asm(v) ? 'asm' : facet === 'kind' && v.startsWith('mark:') ? 'state' : facet, n: c, rank: rank * 10 - n * 3 + (v.startsWith('mark:') && !typed ? 7 : 0) + ['kind', 'profile', 'mark', 'material', 'level', 'phase', 'group'].indexOf(facet) * (typed ? 0.1 : 1) });
    }
  }
  return out.sort((a, b) => a.rank - b.rank || b.n - a.n || a.label.localeCompare(b.label, undefined, { numeric: true })).slice(0, limit).map(({ rank, ...r }) => r);
}
