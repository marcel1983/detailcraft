/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-apart.js — a joint made with a connection of the user's taken apart: its plates, bolts, holes, cuts and welds become loose ones that can be changed by hand,
 * and made into a connection again (own-read.js). No DOM. Millimeters.
 *
 *   planApart(state, id) → { ok, why? }          worked out on a copy: refused when what would be left is not the same steel, piece by piece
 *   takeApart(tx, built, state, id) → [member ids]     inside model.change, after planApart said yes
 */
import { add, sub, mul, dot, len, frame } from './geom.js';
import { Model } from './model.js';
import { build } from './build.js';
import { seat } from './hand-welds.js';
import { ownOf } from './own-carry.js';
import { ROLES } from './own-def.js';
import { jointSteel, sameSteel } from './own-same.js';
import { t } from './i18n.js';

const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const rolesOf = (c, own) => Object.fromEntries(ROLES[own.place].map((r) => [r, { beam: c.beam, support: c.column, a: c.a, b: c.b, column: c.column }[r]]));

export function takeApart(tx, built, state, id) {
  const c = state.connections.find((x) => x.id === id), own = ownOf(state, c), roles = rolesOf(c, own), mine = own.pieces.map((d) => ({ d, p: built.byId.get(id + '.' + d.key) })).filter((x) => x.p), now = new Map(Object.entries(roles)), out = [], runs = built.infos.get(id).runs || [], made = built.infos.get(id).welds || own.welds.map((_, i) => i);   // made: the welds there are here (own-def.js when)
  const root = (d) => { let k = d.on; for (let n = 0; k && !roles[k] && n < 99; n++) k = own.pieces.find((q) => q.key === k)?.on; return k; };
  tx.removeConnections([id]);
  // the members stop where their steel does, with the joint's holes and cuts in them
  for (const m of [...new Set(Object.values(roles))]) {
    const part = built.byId.get(m), was = state.members.find((x) => x.id === m), ends = { start: part.start.map(r3), end: part.end.map(r3) }, own_ = c.end ? [c.end] : m === c.a ? [c.aEnd] : [c.bEnd], patch = {};
    if (m !== c.column || c.type === 'ownfoot') for (const e of own_) if (len(sub(ends[e], was[e])) > 0.02) patch[e] = ends[e];
    if (Object.keys(patch).length) tx.updateMember(m, patch);
    const after = { ...was, ...patch }, line = frame(after.start, after.end, was.rotation || 0);
    for (const h of part.holes.filter((q) => q.conn === id)) { const { conn, id: _, member, ...rest } = h; tx.addHole(m, { ...rest, x: r3(dot(sub(add(part.frame.o, mul(part.frame.x, h.x)), line.o), line.x)) }); }
    for (const q of part.cuts.filter((x) => x.conn && x.kind === 'cope' && m === c.beam && x.end === c.end)) tx.addCut(m, { kind: 'cope', end: q.end, side: q.side, length: q.length, depth: q.depth });
  }
  const soldered = new Set(), recs = built.welds.filter((w) => w.conn === id && !w.hand), recOf = (i) => recs[made.indexOf(i)] || null;
  for (const { d, p } of mine) {
    const m = tx.addMember({ type: d.profile ? 'beam' : 'plate', profile: p.profileName, material: p.material, start: p.start, end: p.end, rotation: p.rotation, position: 'middle', name: d.name, ...(p.outline ? { outline: p.outline } : {}) });
    now.set(d.key, m); out.push(m); for (const h of p.holes) { const { conn, id: _, member, ...rest } = h; tx.addHole(m, rest); }
  }
  for (const { d } of mine) if (d.on) {
    const i = own.welds.findIndex((w, k) => made.includes(k) && !soldered.has(k) && w.along && w.both && !w.field && !w.all && w.kind === 'fillet' && w.on[1] === d.key && w.on[0] === d.on && root(d) === d.on), rec = i >= 0 ? recOf(i) : null;
    tx.setAttach([now.get(d.key)], now.get(root(d)) || null, rec?.size || 0); if (rec?.size) soldered.add(i);
  }
  for (const b of built.bolts.filter((q) => q.conn === id)) { if (b.shop) throw new Error(t('own.apart.no', { why: t('own.same.bolts') })); tx.addBolt({ d: b.d, length: b.length, grade: b.grade, kind: b.kind, head: b.head, axis: b.axis, phase: b.phase }); }
  const loose = own.welds.map((w, i) => ({ w, i })).filter(({ i }) => made.includes(i) && !soldered.has(i));
  if (loose.length) {
    const b = build(tx.s);
    for (const { w, i } of loose) {
      const rec = recOf(i); if (!runs[i] || !rec.size && w.kind === 'fillet') throw new Error(t('own.apart.no', { why: t('own.apart.weld') }));
      const on = w.on.map((k) => now.get(k)), seated = (path) => { const l = [on[1], on[0]].map((k) => seat(b.byId.get(k), path)); return l.find((s) => s.kind === 'edge') || l[0]; };
      for (const q of runs[i]) tx.addWeld({ on, at: seated(q.path), type: w.kind, ...(rec.size ? { size: rec.size } : {}), ...(q.both ? { sides: 'both' } : {}), ...(w.field ? { field: true } : {}), ...(w.all ? { allRound: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}) });
    }
  }
  return out;
}

export function planApart(state, id) {
  const c = state.connections.find((x) => x.id === id), own = c && ownOf(state, c); if (!own) return { ok: false, why: t('own.apart.no', { why: t('own.apart.only') }) };
  const built = build(state), bad = built.problems.find((p) => p.ref === id && p.hard); if (bad || !built.infos.has(id)) return { ok: false, why: t('own.apart.no', { why: bad?.text || '' }) };
  const trial = new Model(structuredClone(state)); let ids;
  try { trial.change('apart', (tx) => { ids = takeApart(tx, built, state, id); }); } catch (e) { return { ok: false, why: e.message }; }
  const after = build(trial.state), members = [...new Set(Object.values(rolesOf(c, own)))], old = new Set((state.bolts || []).map((b) => b.id)), welds = new Set((state.welds || []).map((w) => w.id)), mine = new Set(ids);
  const a = jointSteel(built, { parts: own.pieces.map((d) => id + '.' + d.key), members, bolts: (b) => b.conn === id, welds: (w) => w.conn === id && !w.hand });
  const b = jointSteel(after, { parts: ids, members, bolts: (q) => !!q.loose && !old.has(q.loose), welds: (w) => (w.hand ? !welds.has(w.hand) : !w.conn && w.between.some((k) => mine.has(k))) });
  const differs = sameSteel(a, b); return differs.length ? { ok: false, why: t('own.apart.no', { why: differs.join('; ') }) } : { ok: true };
}
