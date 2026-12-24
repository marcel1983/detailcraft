/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-rule.js — which bolts of a model get their length from bolt-size.js, and what is said of those that are too short or run out of thread. No DOM. mm.
 *
 * A connection says how with the setting boltStd: 1 by the table of the bolt's standard, 0 (and every connection made before this) by the grip and `allowance`, up to 5 mm. It is stored
 * only when it is 1, so an older model stays as it is, letter for letter; new connections start with 1 (conn-kinds.js newOne). A stair has boltStd: true in its record the same way.
 * One layer over the generators: they give the grip, and here the length is put in. A length typed by hand stays typed.
 *
 *   ruled(c, make) → make(c), its bolts with their lengths: b.std (made by the rule: true sizes everywhere), b.typed (its length was typed)
 *   relength(b) → the length of a ruled bolt after its grip or its washers changed; a typed one keeps its own
 *   ruledStair(st, bolts) → the same for the bolts of a stair
 *   boltFaults(bolts) → [{ ref, text }]   once every bolt is there: too short, or its thread run out, of any connection, old, new or typed, with the length that would do
 *   lengthText(b, length)  '57.2 mm (2 1/4")'        ruleText(bolts) → what the panel says of where the lengths are from
 *   usesBoltStd(c), cleanBoltStd(params)
 */
import { boltRow, boltLength, boltFault, rodNut } from './bolt-size.js';
import { KIND_ORDER, extendKind, hidden, kindHas } from './conn-kinds.js';
import { defineParams, ceil5 } from './connections.js';
import { t } from './i18n.js';

export const usesBoltStd = (c) => c?.params?.boltStd === 1;
/** Only 1 says something (an untrusted file, or an edit): in place. */
export function cleanBoltStd(params) { if (params.boltStd !== undefined && params.boltStd !== 1) delete params.boltStd; return params; }

export const relength = (b) => (b.typed ? b.length : boltLength({ ...b, pack: b.pack ? b.pack.head + b.pack.nut : 0 }).length);
function put(b, typed, old) {
  if (b.kind !== 'BOLT') return rodNut(b.d) ? { ...b, std: 1 } : b;
  if (!boltRow(b.d, b.grade) || !(b.grip > 0)) return typed ? b : { ...b, length: old(b) };
  const q = { ...b, std: 1, ...(typed ? { typed: true } : {}) }; q.length = relength(q); return q;
}
export function ruled(c, make) {
  if (!usesBoltStd(c)) return make(c);
  const own = kindHas(c, 'byOwn'), r = make(own ? c : { ...c, params: { ...c.params, allowance: NaN } });   // NaN: a length that was not typed comes out as no number
  if (!r?.bolts?.length) return r;
  return { ...r, bolts: r.bolts.map((b) => put(b, own ? !!b.typed : Number.isFinite(b.length), (q) => (own ? q.length : ceil5(q.grip + c.params.allowance)))) };
}
export const ruledStair = (st, bolts) => (st.boltStd === true ? bolts.map((b) => put(b, false, (q) => q.length)) : bolts);

const n1 = (v) => String(Math.round(v * 10) / 10);
function inch(v) { const n = Math.round(v / 25.4 * 16); let f = n % 16, q = 16; while (f && f % 2 === 0) { f /= 2; q /= 2; } const w = Math.floor(n / 16); return (f ? (w ? w + ' ' : '') + f + '/' + q : w) + '"'; }
/** In millimeters, and for an inch bolt in inches too. */
export function lengthText(b, length) { const r = boltRow(b.d, b.grade); return n1(length) + ' mm' + (r && r.std !== 'M' && Math.abs(Math.round(length / 25.4 * 16) * 25.4 / 16 - length) < 0.3 ? ' (' + inch(length) + ')' : ''); }

export function boltFaults(bolts) {
  const worst = new Map(), known = new Map();
  for (const b of bolts) {
    if (b.kind !== 'BOLT' || !(b.grip > 0) || b.loose) continue;
    const k = [b.d, b.grade, b.length, b.grip, b.pack?.head || 0, b.pack?.nut || 0].join('|'); let f = known.get(k); if (f === undefined) known.set(k, f = boltFault(b));
    if (!f) continue;
    const ref = b.conn || b.stair, at = ref + '|' + f.how, by = f.how === 'short' ? f.need - b.length : f.need - b.grip, had = worst.get(at);
    if (!had || by > had.by) worst.set(at, { ref, b, f, by });
  }
  const rods = new Map(); for (const b of bolts) if (b.kind === 'ANCHORBOLT' && b.proj > 0 && !b.loose && !b.plateWasher && !rods.has(b.conn || b.stair)) { const n = rodNut(b.d); if (n && b.proj < n.nut - 0.5) rods.set(b.conn || b.stair, { ref: b.conn || b.stair, text: t('bolt.warn.rod', { p: n1(b.proj) + ' mm', nut: n1(n.nut) + ' mm' }) }); }   // its nut has to go on
  return [...rods.values(), ...worst.values()].map((q) => (q.text ? q : say(q)));
}
const say = ({ ref, b, f }) => {
  const v = { l: lengthText(b, b.length), grip: n1(b.grip), need: n1(f.need), would: f.length ? lengthText(b, f.length) : '', n: f.washers || 0, pack: n1((b.pack?.head || 0) + (b.pack?.nut || 0)) };
  return { ref, text: t(f.how === 'short' ? (v.pack === '0' ? 'bolt.warn.short' : 'bolt.warn.short-pack') : f.length ? 'bolt.warn.runs' : 'bolt.warn.runs-washer', v) };
};

/** What the panel says under a connection's bolts: where their length is from. */
export function ruleText(bolts) {
  const out = new Set();
  for (const b of bolts) {
    if (b.kind !== 'BOLT') continue; const r = boltRow(b.d, b.grade);
    if (!r) { out.add(t('bolt.note.none', { d: n1(b.d), grade: b.grade || '' })); continue; }
    if (!b.std) { out.add(t('bolt.note.old')); continue; }
    if (b.typed) out.add(t('bolt.note.typed')); else out.add(t('bolt.note.' + r.std.toLowerCase()));
    if (r.std === 'S' && b.length > 152.5 && b.d < 26) out.add(t('bolt.note.long'));
  }
  return [...out];
}

defineParams({ boltStd: { label: 'bolt.param.std', help: 'bolt.help.std', choices: [1, 0] } });
for (const type of KIND_ORDER) extendKind(type, {
  params: { boltStd: 0 },
  hides(p, k, x) {
    if (k === 'boltStd') return !!x?.c && Object.hasOwn(p, 'allowance') && hidden(x.c, { ...p, boltStd: 0 }, 'allowance', x);   // no bolts: nothing to say
    if (k !== 'allowance' || p.boltStd !== 1) return false;
    return !!boltRow(p.boltD, p.grade) && (p.fpD === undefined || !!boltRow(p.fpD, p.grade));
  },
});
