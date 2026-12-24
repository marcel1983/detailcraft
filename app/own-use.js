/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-use.js — a connection of the user's put to work: in the place of the pieces it was made from, and what a change of it does to its joints. No DOM.
 *
 *   tryOwn(state, built, reading, own, { set, side }?) → { ok, differs: [sentence], state } — the model as it would be, compared piece by piece with what is there now. Nothing is changed
 *   putInPlace(tx, reading, own | id, { set, side }?) → { own, conn }   inside model.change: the definition, and a joint of it where the pieces, bolts, holes, cuts and welds were
 *   changePlan(state, id, own) → { change, same, cannot: [{ id, why }], keeps: [{ id, keys }], welds: [ids], error? }
 *     what the joints made with definition `id` would do if it became `own`: come out different, stay, or not be made; those with numbers of their own; the
 *     welds put in by hand that would lose their place
 *   useCount(state, id)   how many joints are made with it
 */
import { Model } from './model.js';
import { build } from './build.js';
import { markParts } from './marks.js';
import { cleanOwn } from './own-def.js';
import { joinedWith, ownFault, putOwn } from './own-state.js';
import { jointSteel, sameSteel } from './own-same.js';
import { ownerOf } from './hand-welds.js';

export const useCount = (state, id) => joinedWith(state, id).length;

export function putInPlace(tx, R, own, { set = null, side = 0 } = {}) {
  const f = R.from, ruled = f.conn && tx.s.connections.find((c) => c.id === f.conn)?.params?.boltStd === 1;   // its bolts keep the rule they had (bolt-rule.js)
  if (f.conn) tx.removeConnections([f.conn]);
  if (f.welds.length) tx.removeWelds(f.welds);
  if (f.bolts.length) tx.removeBolts(f.bolts);
  for (const h of f.holes) tx.removeHole(h.member, h.id);
  for (const c of f.cuts) tx.removeCut(c.member, c.id);
  if (f.pieces.length) tx.removeMembers(f.pieces);
  for (const m of f.move) tx.updateMember(m.member, { [m.end]: m.point });
  const id = typeof own === 'string' ? own : tx.putOwn(own);
  return { own: id, conn: tx.addConnection({ type: R.type, ...R.conn, ...(ruled ? { params: { boltStd: 1 } } : {}), extra: { own: id, ...(set ? { set } : {}), ...(side ? { side } : {}) } }) };
}

const without = (w) => { const s = new Set(w); return (id) => s.has(id); };
export function tryOwn(state, built, R, own, opt = {}) {
  const trial = new Model(structuredClone(state)); let made;
  try { trial.change('own', (tx) => { made = putInPlace(tx, R, own, opt); }); } catch (e) { return { ok: false, differs: [e.message], state: null }; }
  const now = build(trial.state), bad = now.problems.find((p) => p.ref === made.conn && p.hard), members = Object.values(R.roles), f = R.from;
  if (bad || !now.infos.has(made.conn)) return { ok: false, differs: [bad?.text || ''], state: trial.state, conn: made.conn };
  const mine = f.conn ? built.parts.filter((p) => p.conn === f.conn).map((p) => p.id) : f.pieces, ids = without([...mine, ...members]), bolts = without(f.bolts), hand = without(f.welds);
  const was = jointSteel(built, { parts: mine, members, bolts: (b) => (f.conn ? b.conn === f.conn : !!b.loose && bolts(b.loose)), welds: (w) => (f.conn ? w.conn === f.conn : w.hand ? hand(w.hand) : !w.conn && w.between.every(ids) && w.between.some((id) => mine.includes(id))) });
  const is = jointSteel(now, { parts: now.parts.filter((p) => p.conn === made.conn).map((p) => p.id), members, bolts: (b) => b.conn === made.conn, welds: (w) => w.conn === made.conn });
  const differs = sameSteel(was, is);
  return { ok: !differs.length, differs, state: trial.state, conn: made.conn, was, is, marks: () => [markParts(built), markParts(now)] };
}

export function changePlan(state, id, own) {
  const out = { change: [], same: [], cannot: [], keeps: [], welds: [] }, r = cleanOwn(own); if (r.error) return { ...out, error: ownFault(r.error, own) };
  const next = structuredClone(state); try { putOwn(next, own, id); } catch (e) { return { ...out, error: e.message }; }
  const a = build(state), b = build(next), keys = new Set(r.own.nums.map((n) => n.key)), steel = (x, c) => JSON.stringify([x.parts.filter((p) => p.conn === c).map((p) => [p.start, p.end, p.rotation, p.profileName, p.material, p.outline, p.holes.map((h) => [h.x, h.y, h.d])]), x.bolts.filter((q) => q.conn === c), x.welds.filter((w) => w.conn === c && !w.hand), x.infos.has(c)]);
  for (const c of joinedWith(state, id)) {
    const why = b.infos.has(c.id) ? null : b.problems.find((p) => p.ref === c.id && p.hard)?.text || '';
    if (why !== null) out.cannot.push({ id: c.id, why }); else (steel(a, c.id) === steel(b, c.id) ? out.same : out.change).push(c.id);
    const mine = Object.keys(c.extra.set || {}).filter((k) => keys.has(k)); if (mine.length) out.keeps.push({ id: c.id, keys: mine });
  }
  const lost = (x) => new Set((x.handWelds ? [...x.handWelds] : []).filter(([, w]) => w.problem).map(([w]) => w)), was = lost(a), conns = new Set(joinedWith(state, id).map((c) => c.id));
  for (const w of lost(b)) if (!was.has(w) && state.welds.find((q) => q.id === w)?.on.some((k) => conns.has(ownerOf(k)))) out.welds.push(w);
  return out;
}
