/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-bolts.js — the bolts and rods an assembly's sheet lists. No DOM. The sheet speaks of one piece and stands for all with its mark: where they do not have the same bolts it says
 * which has which, by the place it goes to (site-places.js), for one line for all would send the wrong ones to the others.
 *
 *   boltsOf({ state, built, marks, gen })  → (main part id) → its bolts. gen (sheet-gen.js): each bolt on the sheet of one piece and of only one, the one that is carried to the joint
 *                                            (prod-part.js boltHomes, as the truck loads count them); one put in at the shop goes with the piece that holds all it joins. Else as the sheets
 *                                            were: by the connections that have a part in the assembly, so a bolt can be on two sheets or on none
 *   elsewhere({ state, built, marks })     → { stair: [bolts of the stairs that have sheets of their own, listed there], none: [bolts that go through no piece of the model] }
 *   looseLines(bolts, where)               → a line for each size; where: said after the ones put in at the shop
 *   looseFor({ state, built, marks, gen, view }, row) → the lines of an assembly's sheet: as looseLines when its pieces are alike, else by place. With gen, shop bolts of more than one
 *                                            kind say where on the piece they go; view: bolt-where.js
 *   boltCount({ state, built, marks })     → { all, none, twice } how many bolts the sheets of an older project have on none of them, and how many on more than one
 */
import { t } from './i18n.js';
import { boltedHoles } from './bolt-limits.js';
import { boltHomes } from './prod-part.js';
import { piecesOf } from './prod-state.js';
import { placeRows } from './site-places.js';
import { boltLen } from './bolt-text.js';
import { boltSpec } from './bolt-alike.js';
import { whereOf, mixed } from './bolt-where.js';
import { tightWord } from './slot-notes.js';
import { sizeText, lenText } from './dim-style.js';

const push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
const OLD = new WeakMap(), NEW = new WeakMap(), THRU = new WeakMap(), PLACES_SAID = 6;

/** As the sheets were: a bolt of a connection that has parts on several assemblies with the first of its own parts it goes through; any other with every assembly that has a part of its connection. */
function byConnection(built, marks) {
  const had = OLD.get(built); if (had?.marks === marks) return had.by;
  const at = new Map(), rank = new Map(), of = new Map(), held = new Map(), by = new Map();
  built.parts.forEach((p, i) => { if (!p.conn) return; rank.set(p.id, i); const a = marks.asmOf.get(p.id); if (a && a !== p.id) at.set(p.conn, (at.get(p.conn) || new Set()).add(a)); });
  const many = (b) => at.get(b.conn)?.size > 1;
  if (built.bolts.some(many)) for (const { part, bolt } of boltedHoles(built, many)) push(held, bolt, part);
  for (const [b, parts] of held) {
    const own = parts.filter((p) => p.conn === b.conn).sort((p, q) => rank.get(p.id) - rank.get(q.id)), asm = (p) => marks.asmOf.get(p.id), whole = b.shop && own.find((p) => parts.every((q) => (asm(q) || q.id) === asm(p)));
    if (own.length) of.set(b, asm(whole || own[0]));
  }
  for (const b of built.bolts) for (const a of new Set([...(of.has(b) ? [of.get(b)] : [...(at.get(b.conn) || []), marks.asmOf.get(b.on)]), ...(at.get(b.also) || [])])) if (a) push(by, a, b);   // on: the plate of another connection it goes through
  OLD.set(built, { marks, by });
  return by;
}
/** Each bolt on one sheet. */
function byPiece(state, built, marks) {
  const had = NEW.get(built); if (had?.marks === marks) return had;
  const { of } = boltHomes(state, built, piecesOf(state, built, marks)), own = new Set((state.stairs || []).filter((s) => s.gen > 1).map((s) => s.id)), out = { marks, by: new Map(), stair: [], none: [] };
  for (const b of built.bolts) if (own.has(b.stair)) out.stair.push(b); else if (of.has(b)) push(out.by, of.get(b), b); else out.none.push(b);
  NEW.set(built, out);
  return out;
}
export const boltsOf = ({ state, built, marks, gen }) => { const by = gen ? byPiece(state, built, marks).by : byConnection(built, marks); return (id) => by.get(id) || []; };
export const elsewhere = ({ state, built, marks }) => { const { stair, none } = byPiece(state, built, marks); return { stair, none }; };

export function boltCount({ state, built, marks }) {
  const n = new Map(), { stair, none } = elsewhere({ state, built, marks }); for (const l of byConnection(built, marks).values()) for (const b of l) n.set(b, (n.get(b) || 0) + 1);
  const off = new Set([...stair, ...none]); let gone = 0, twice = 0;
  for (const b of built.bolts) { if (off.has(b)) continue; const k = n.get(b) || 0; if (!k) gone++; else if (k > 1) twice++; }
  return { all: built.bolts.length, none: gone, twice };
}

export function looseLines(bolts, where = '') {
  const by = new Map();
  for (const b of bolts) { const k = [b.kind, b.d, b.length, b.grade, b.shop ? 1 : 0, b.level > 0 ? 1 : 0, b.tight || 0, boltLen(b)].join('|'); by.set(k, (by.get(k) || 0) + 1); }
  return [...by].map(([k, n]) => { const [kind, d, , grade, shop, level, tight, length] = k.split('|'); return t(kind === 'ANCHORBOLT' ? 'sheet.loose.rod' : 'sheet.loose.bolt', { n, d: sizeText(+d), length, grade }) + (shop === '1' ? '  ' + t('sheet.loose.shop') + (where && ' ' + where) : '') + (level === '1' ? '  ' + t('base.sheet.level-loose') : '') + (+tight ? '  ' + tightWord(+tight) : ''); });
}

/** The pieces of a mark by what bolts they have, the largest group first; one group when they are alike. Without gen, only what the sheet would say wrong: sizes the drawn piece does not have. */
export function boltGroups(X, row) {
  const of = boltsOf(X), groups = new Map(), kinds = (l) => new Set(l.map(boltSpec)); let W = null;
  for (const id of row.ids) {
    const l = of(id); let k = [...l.map((b) => boltSpec(b) + (b.shop ? '|s' : ''))].sort().join(), at = null;
    if (X.gen && mixed(l)) {   // the same bolts at other places are not the same piece: a mark that was issued can stand for both
      W ||= whereOf(X, row.ids[0], X.view); const ways = W.spots(id); let n = 0, had;
      while ((had = groups.get(k + '#' + n)) && !(at = ways.find((w) => W.same(w, had.at)))) n++;
      k += '#' + n; at ||= ways[0];
    }
    const g = groups.get(k); if (g) g.ids.push(id); else groups.set(k, { ids: [id], bolts: l, ...(at ? { at, W } : {}) });
  }
  const all = [...groups.values()], first = kinds(all[0].bolts);
  if (!X.gen && !all.some((g) => { const k = kinds(g.bolts); return g !== all[0] && k.size && first.size && ([...k].some((q) => !first.has(q)) || [...first].some((q) => !k.has(q))); })) return all.slice(0, 1);
  return all.length < 2 ? all : all.sort((a, b) => b.ids.length - a.ids.length);
}
/** Has a piece site bolts through it that are on another piece's sheet? of: boltsOf(X). */
function listedElsewhere(X, id, of) {
  let had = THRU.get(X.built); if (had?.marks !== X.marks) { const by = new Map(); for (const { part, bolt } of boltedHoles(X.built, (b) => !b.shop)) push(by, X.marks.asmOf.get(part.id) || part.id, bolt); THRU.set(X.built, had = { marks: X.marks, by }); }
  const own = new Set(of(id)); return (had.by.get(id) || []).some((b) => !own.has(b));
}
/** The lines of one of those groups. */
function linesOf(g) {
  if (!g.at) return looseLines(g.bolts);
  const shop = g.bolts.filter((b) => b.shop);
  return [...looseLines(g.bolts.filter((b) => !b.shop)), ...g.W.lines(shop, g.at).flatMap((q) => looseLines(q.bolts, q.text))];
}
export function looseFor(X, row) {
  const groups = boltGroups(X, row); if (groups.length < 2) return linesOf(groups[0]);
  const of = boltsOf(X), site = (g) => g.bolts.filter((b) => !b.shop).length, most = Math.max(...groups.map(site)), lv = (z) => (z >= 0 ? '+' : '') + lenText(z), out = [t(groups.some((g) => g.bolts.some((b) => b.kind === 'ANCHORBOLT')) ? 'sheet.loose.differ-rods' : 'sheet.loose.differ')];
  for (const g of groups) {
    const at = placeRows(X.state, X.built, g.ids, X.marks), more = at.length - PLACES_SAID;
    out.push(t('sheet.loose.at', { n: g.ids.length, places: at.slice(0, PLACES_SAID).map((r) => (r.pos ? r.pos + ' ' : '') + r.place + ' (' + (r.from === r.to ? lv(r.from) : lv(r.from) + ' / ' + lv(r.to)) + ')').join(', ') + (more > 0 ? ' ' + t('sheet.field.more', { n: more }) : '') }));
    const less = site(g) < most && listedElsewhere(X, g.ids[0], of) ? [t('sheet.loose.others')] : [];   // fewer than the others have, for those of its joint are with its neighbor
    out.push(...(g.bolts.length || less.length ? [...linesOf(g), ...less] : [t('sheet.loose.none')]).map((s) => '    ' + s));
  }
  return out;
}
