/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/open-words.js — what is said of the openings in the shell of a tank (tank/openings.js, gen-tank-open.js), in the words of the language file (keys 'gen.tank.open.'). No DOM.
 *
 *   openName(o, t) → 'M1, manhole 600 mm'      kindName(o, t) → 'manhole 600 mm'
 *   gapText(g, sys, t) → 'to the upright seam 214 mm (150 asked)'      hitText(o, g, sys, t) → why it cannot be made      wayOut(q, t) → what to do, with the angle or the height that is free
 *   openFails(list, sys, t) → [[who, sentence]] what does not comply      withOpenings(res, list) → res with them in it: openings, summary.openings, and in `open` what is left of them for others
 *   openTables(res, t) → the table of the calculation report (report.js)      openChanges(a, b, { pair, size, own }) → [text]: rec.open of two versions in words (tank-cmp.js)
 *   openRow(q, sys, t) → { tag, what, plate, where, steel, gaps, ok true | false | null }
 */
import { len, small } from './words.js';

const K = 'gen.tank.open.', U = 'gen.tank.openui.';
export const kindName = (o, t) => t(K + 'kind.' + o.kind, { size: o.size.replace('-', ' ') });
export const openName = (o, t) => o.tag + ', ' + kindName(o, t);
const long = (v, sys) => (Math.abs(v) >= 1000 ? len(v, sys) : small(v, sys)), fills = (g, sys) => ({ v: long(g.v, sys), least: g.least === null ? '' : long(g.least, sys), with: String(g.with ?? ''), most: g.most ? long(g.most, sys) : '' });
export const gapText = (g, sys, t) => t(K + 'gap.' + g.id, fills(g, sys)) + (g.least === null ? '' : ' ' + t(K + 'asked', fills(g, sys)));
export const hitText = (g, sys, t) => t(K + 'hit.' + g.id, { ...fills(g, sys), v: long(Math.abs(g.v), sys) });
export const wayOut = (q, sys, t) => (q.free.at === null && q.free.z === null ? t(K + 'way.none') : q.free.at === null ? t(K + 'way.z', { z: len(q.free.z, sys) }) : q.free.z === null || q.free.z === q.z ? t(K + 'way.at', { at: String(q.free.at) }) : t(K + 'way.both', { at: String(q.free.at), z: len(q.free.z, sys) }));
export const partName = (k, t) => t(K + 'own.' + k);
export function openFails(list, sys, t) {
  const out = []; for (const q of list) {
    if (!q.asked) continue; const who = openName(q, t), put = (s) => out.push([who, s]);
    for (const g of q.gaps) if (g.least !== null && g.v < g.least - 0.05) put(t(K + (g.common ? 'fail.common' : 'fail.gap'), { what: t(K + 'gap.' + g.id, fills(g, sys)), least: long(g.least, sys), ref: q.ref, do: wayOut(q, sys, t) }));
    if (q.low !== null && q.z < q.low - 0.05) put(t(K + 'fail.low', { v: len(q.z, sys), least: len(q.low, sys), ref: q.kind === 'man' ? '5.7a' : '5.6a' }));
    if (q.size0.need.pad && !q.size0.pad) put(t(K + 'fail.pad'));
    for (const x of q.size0.thin) put(t(K + 'fail.thin', { what: partName(x.k, t), v: x.k === 'n' ? String(x.v) : small(x.v, sys), least: x.k === 'n' ? String(x.least) : small(x.least, sys) }));
  } return out;
}
export function withOpenings(res, list) {
  const fails = openFails(list, res.v.units, (k) => k).length, asked = list.every((q) => q.asked), ids = asked ? ['open-area', 'open-heat', 'open-load'] : ['open-all', 'open-load'], heat = list.some((q) => q.heat);
  return { ...res, openings: list, open: res.open.flatMap((o) => (o.id === 'open' ? ids.filter((id) => id !== 'open-heat' || heat).map((id) => ({ id, clause: { 'open-area': '5.7.2', 'open-heat': '5.7.4', 'open-all': null }[id] ?? null, typed: false })) : [o])), summary: { ...res.summary, ...(fails ? { openings: true } : {}) } };
}
export function openRow(q, sys, t) {
  const S = q.size0, P = (v) => small(v, sys), bits = [t(K + 'row.neck', { od: P(S.od), t: P(S.tn) }), t(K + 'row.hole', { d: P(S.hole) }), ...(S.pad ? [t(K + 'row.pad', { d: P(S.pad.d), t: P(S.pad.t) })] : []), ...(S.flange ? [t(K + 'row.flange', { d: P(S.flange.od), t: P(S.flange.t), n: S.flange.n, hole: P(S.flange.hole), bc: P(S.flange.bc) })] : []), ...(S.cover ? [t(K + 'row.cover', { t: P(S.cover.t) })] : [])];
  const bad = openFails([q], sys, (k) => k).length > 0; return { tag: q.tag, what: kindName(q, t), plate: q.plate, where: t(K + 'row.where', { at: String(q.at), z: len(q.z, sys), proj: P(S.proj) }), steel: bits.join('; '), gaps: q.gaps.map((g) => gapText(g, sys, t)).join('; '), ok: !q.asked ? null : !bad };
}
export function openTables(res, t) {
  const sys = res.v.units; return [{ title: t(U + 'table'), head: ['tag', 'what', 'where', 'steel', 'gaps', 'ok'].map((k) => t(U + 'col.' + k)), rows: res.openings.map((q) => { const r = openRow(q, sys, t); return [r.tag, r.what, r.where, r.steel, r.gaps, t(U + 'ok.' + (r.ok === null ? 'unread' : r.ok ? 'yes' : 'no'))]; }) }];
}
export function openChanges(a, b, { t, pair, size }) {
  const A = a?.list || [], B = b?.list || [], out = [], bare = (k) => t(U + k).replace(/\s*\([^)]*\)\s*$/, ''), at = (o) => ({ name: openName(o, t), at: String(o.at), z: size(o.z) }), calc = t('gen.tank.cmp.open'), num = (k, v) => (v === null || v === undefined ? (k === 'proj' ? t(U + 'usual') : calc) : k === 'at' ? v + '°' : k === 'own.n' ? String(v) : size(v));
  for (const o of B) if (!A.some((q) => q.tag === o.tag)) out.push(t(U + 'cmp.added', at(o)));
  for (const o of A) { const n = B.find((q) => q.tag === o.tag); if (!n) { out.push(t(U + 'cmp.gone', at(o))); continue; } const put = (label, x, y) => out.push(pair(o.tag + ', ' + label, x, y));
    if (o.kind !== n.kind || o.size !== n.size) put(bare('size'), kindName(o, t), kindName(n, t)); for (const k of ['z', 'at', 'proj']) if (o[k] !== n[k]) put(bare(k), num(k, o[k]), num(k, n[k])); if (o.pad !== n.pad) put(bare('pad'), t(U + 'pad.' + o.pad), t(U + 'pad.' + n.pad));
    for (const k of new Set([...Object.keys(o.own || {}), ...Object.keys(n.own || {})])) if (o.own?.[k] !== n.own?.[k]) put(partName(k, t), num('own.' + k, o.own?.[k]), num('own.' + k, n.own?.[k])); }
  if (a && b) for (const k of ['mat', 'pipe']) if (a[k] !== b[k]) out.push(pair(bare(k), a[k], b[k])); return out;
}
