/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/open-words.js — what is said of the openings in the shell of a tank (tank/openings.js, gen-tank-open.js), in the words of the language file (keys 'gen.tank.open.'). No DOM.
 *
 *   openName(o, t) → 'M1, manhole 600 mm'      kindName(o, t) → 'manhole 600 mm'
 *   gapText(g, sys, t) → 'to the upright seam 214 mm (150 asked)'      hitText(o, g, sys, t) → why it cannot be made      wayOut(q, t) → what to do, with the angle or the height that is free
 *   openFails(list, sys, t) → [[who, sentence]] what does not comply      withOpenings(res, list) → res with them in it: openings, summary.openings, and in `open` what is left of them for others
 *   openTables(res, t, ref) → the tables of the calculation report (report.js): each opening, and the least the standard gives each of its figures, with where it stands and how a cover was worked out      openLeft(list) → [{ id, clause }] what nobody checked of them
 *   unreadText(q, t) → 'bolt circle, …' what was typed other than the table and is not checked, or ''
 *        openChanges(a, b, { pair, size, own }) → [text]: rec.open of two versions in words (tank-cmp.js)
 *   openRow(q, sys, t) → { tag, what, plate, where, steel, gaps, ok true | false | null }
 */
import { len, small, thick } from './words.js';
import { fig } from './formulas.js';
import { areaFails, areaLeft, areaTables } from './open-area-words.js';

const K = 'gen.tank.open.', U = 'gen.tank.openui.';
export const kindName = (o, t) => t(K + 'kind.' + o.kind, { size: o.size.replace('-', ' ') });
export const openName = (o, t) => o.tag + ', ' + kindName(o, t);
/** A height as its field takes it: the fields of the form are in millimeters, also in a tank in feet. */
const high = (v, sys) => len(v, sys) + (sys === 'us' ? ` (${Math.round(v)} mm)` : '');   // i18n-ignore: units
const long = (v, sys) => (Math.abs(v) >= 1000 ? len(v, sys) : small(v, sys)), fills = (g, sys) => ({ v: long(g.v, sys), least: g.least === null ? '' : long(g.least, sys), with: String(g.with ?? ''), most: g.most ? long(g.most, sys) : '' });
export const gapText = (g, sys, t) => t(K + 'gap.' + g.id, fills(g, sys)) + (g.least === null ? '' : ' ' + t(K + 'asked', fills(g, sys)));
export const hitText = (g, sys, t) => t(K + 'hit.' + g.id, { ...fills(g, sys), v: long(Math.abs(g.v), sys), ...(g.id === 'off' ? { v: high(g.v, sys), most: high(g.most, sys) } : {}) });
export const wayOut = (q, sys, t) => (q.free.at === null && q.free.z === null ? t(K + 'way.none') : q.free.at === null ? t(K + 'way.z', { z: high(q.free.z, sys) }) : q.free.z === null || q.free.z === q.z ? t(K + 'way.at', { at: String(q.free.at) }) : t(K + 'way.both', { at: String(q.free.at), z: high(q.free.z, sys) }));
export const partName = (k, t) => t(K + 'own.' + k);
/** A pad of other sizes than the table's is right when its area and its welds are (5.7.1.8). */
const PADS = ['pd', 'pt'], byArea = (q) => !!q.area?.asked && q.area.why !== 'load';
const unread = (q) => (q.asked ? (q.size0.unread || []).filter((x) => !(byArea(q) && PADS.includes(x.k))) : []);
export const unreadText = (q, t) => unread(q).map((x) => partName(x.k, t)).join(', ');
export function openFails(list, sys, t) {
  const out = []; for (const q of list) {
    if (!q.asked) continue; const who = openName(q, t), put = (s) => out.push([who, s]);
    for (const g of q.gaps) if (g.least !== null && g.v < g.least - 0.05) put(t(K + (g.common ? 'fail.common' : 'fail.gap'), { what: t(K + 'gap.' + g.id, fills(g, sys)), least: long(g.least, sys), ref: q.ref, do: wayOut(q, sys, t) }));
    if (q.low !== null && q.z < q.low - 0.05) put(t(K + 'fail.low', { v: high(q.z, sys), least: high(q.low, sys), ref: q.kind === 'man' ? '5.7a' : '5.6a' }));
    if (q.size0.need.pad && !q.size0.pad && !byArea(q)) put(t(K + 'fail.pad')); for (const s of areaFails(q, sys, t)) put(s);
    for (const x of q.size0.thin) if (!(byArea(q) && PADS.includes(x.k))) put(t(K + 'fail.thin', { what: partName(x.k, t), v: x.k === 'n' ? String(x.v) : small(x.v, sys), least: x.k === 'n' ? String(x.least) : small(x.least, sys) }));
  } return out;
}
export function openLeft(list) {
  const asked = list.every((q) => q.asked), ids = asked ? ['open-area', 'open-quake-all', 'open-quake', 'open-heat', 'open-own', 'open-load'] : ['open-all', 'open-load'], shaken = list.filter((q) => q.area?.asked && (q.area.quake || q.area.lost)), on = { 'open-area': list.some((q) => !q.area || q.area.ok === null), 'open-quake-all': shaken.some((q) => q.area.lost), 'open-quake': shaken.length > 0 && !shaken.some((q) => q.area.lost), 'open-heat': list.some((q) => q.heat), 'open-own': list.some((q) => unread(q).length) };
  return ids.filter((id) => on[id] !== false).map((id) => ({ id, clause: { 'open-area': '5.7.2', 'open-quake': '5.7.2.8', 'open-quake-all': '5.7.2', 'open-heat': '5.7.4' }[id] ?? null }));
}
export function withOpenings(res, list) {
  const fails = openFails(list, res.v.units, (k) => k).length;
  return { ...res, openings: list, open: res.open.flatMap((o) => (o.id === 'open' ? openLeft(list).map((x) => ({ ...x, typed: false })) : [o])), summary: { ...res.summary, ...(fails ? { openings: true } : {}) } };
}
export function openRow(q, sys, t) {
  const S = q.size0, P = (v) => small(v, sys), bits = [t(K + 'row.neck', { od: P(S.od), t: P(S.tn) }), t(K + 'row.hole', { d: P(S.hole) }), ...(S.pad ? [t(K + 'row.pad', { d: P(S.pad.d), t: P(S.pad.t) })] : []), ...(S.flange ? [t(K + 'row.flange', { d: P(S.flange.od), t: P(S.flange.t), n: S.flange.n, hole: P(S.flange.hole), bc: P(S.flange.bc) })] : []), ...(S.cover ? [t(K + 'row.cover', { t: P(S.cover.t) })] : [])];
  const bad = openFails([q], sys, (k) => k).length > 0; return { tag: q.tag, what: kindName(q, t), plate: q.plate, where: t(K + 'row.where', { at: String(q.at), z: len(q.z, sys), proj: P(S.proj) }), steel: bits.join('; '), gaps: q.gaps.map((g) => gapText(g, sys, t)).join('; '), left: [unreadText(q, t), areaLeft(q, sys, t)].filter(Boolean).join('; '), ok: !q.asked ? null : bad ? false : unread(q).length || q.area?.ok === null ? null : true };
}
/** The result in words; of one with figures that nobody could compare, which. */
export const okText = (r, t) => (r.ok === null && r.left ? t(U + 'ok.part', { list: r.left }) : t(U + 'ok.' + (r.ok === null ? 'unread' : r.ok ? 'yes' : 'no')) + (r.left ? '. ' + t(U + 'ok.part', { list: r.left }) : ''));
/** The cover by its formula, in the figures of the metric edition (the tables of openings were read in it). */
function coverText(k, h) {   /* i18n-ignore-start: a formula */
  const raw = h.Db * Math.sqrt(0.3 * 0.00981 * h.H / 1000 * h.G / h.Sd) + h.CA; return k === 'ct' ? `tc = Db √(0.3 × 0.00981 H G / Sd) + CA = ${fig(h.Db)} √(0.3 × 0.00981 × ${fig(h.H / 1000)} × ${fig(h.G)} / ${fig(h.Sd)}) + ${fig(h.CA)} = ${raw.toFixed(2)} mm (≥ 8 mm)` : `tf = tc - 3 = ${(h.cover - 3).toFixed(2)} mm (≥ 6 mm)`;
}   /* i18n-ignore-end */
function askRows(q, sys, t, ref) {
  const S = q.size0, v = (k, x) => (k === 'n' ? String(x) : small(x, sys)), out = [], put = (...c) => out.push([out.length ? '' : q.tag, ...c]);
  if (q.low !== null) put(partName('low', t), high(q.z, sys), high(q.low, sys), '-', ref({ clause: q.kind === 'man' ? 'F:5.7a' : 'T:5.6a' }));
  for (const a of S.asks) put(partName(a.k, t), v(a.k, a.v), a.how ? thick(a.least, sys) : v(a.k, a.least), a.how ? coverText(a.k, a.how) : byArea(q) && PADS.includes(a.k) ? t(U + 'table-may') : '-', ref({ clause: a.ref }));
  for (const a of S.unread) put(partName(a.k, t), a.k === 'low' ? high(q.z, sys) : v(a.k, S.by[a.k] ? q.own[a.k] : a.said), t(U + 'ok.unread'), a.said === null ? '-' : t(U + 'table-says', { v: v(a.k, a.said) }), '-'); return out;
}
export function openTables(res, t, ref) {
  const sys = res.v.units, asked = res.openings.filter((q) => q.asked); return [{ title: t(U + 'table'), head: ['tag', 'what', 'where', 'steel', 'gaps', 'ok'].map((k) => t(U + 'col.' + k)), rows: res.openings.map((q) => { const r = openRow(q, sys, t); return [r.tag, r.what, r.where, r.steel, r.gaps, okText(r, t)]; }) }, ...(asked.length ? [{ title: t(U + 'asks'), head: ['tag', 'part', 'made', 'least', 'how'].map((k) => t(U + 'col.' + k)).concat(t('aisc.col.ref')), rows: asked.flatMap((q) => askRows(q, sys, t, ref)) }] : []), ...areaTables(res, t, ref)];
}
export function openChanges(a, b, { t, pair, size }) {
  const A = a?.list || [], B = b?.list || [], out = [], bare = (k) => t(U + k).replace(/\s*\([^)]*\)\s*$/, ''), at = (o) => ({ name: openName(o, t), at: String(o.at), z: size(o.z) }), calc = t('gen.tank.cmp.open'), num = (k, v) => (v === null || v === undefined ? (k === 'proj' ? t(U + 'usual') : calc) : k === 'at' ? v + '°' : k === 'own.n' ? String(v) : size(v));
  for (const o of B) if (!A.some((q) => q.tag === o.tag)) out.push(t(U + 'cmp.added', at(o)));
  for (const o of A) { const n = B.find((q) => q.tag === o.tag); if (!n) { out.push(t(U + 'cmp.gone', at(o))); continue; } const put = (label, x, y) => out.push(pair(o.tag + ', ' + label, x, y));
    if (o.kind !== n.kind || o.size !== n.size) put(bare('size'), kindName(o, t), kindName(n, t)); for (const k of ['z', 'at', 'proj']) if (o[k] !== n[k]) put(bare(k), num(k, o[k]), num(k, n[k])); if (o.pad !== n.pad) put(bare('pad'), t(U + 'pad.' + o.pad), t(U + 'pad.' + n.pad));
    for (const k of new Set([...Object.keys(o.own || {}), ...Object.keys(n.own || {})])) if (o.own?.[k] !== n.own?.[k]) put(partName(k, t), num('own.' + k, o.own?.[k]), num('own.' + k, n.own?.[k])); }
  if (a && b) for (const k of ['mat', 'pipe']) if (a[k] !== b[k]) out.push(pair(bare(k), a[k], b[k])); return out;
}
