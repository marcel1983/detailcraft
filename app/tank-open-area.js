/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open-area.js — the area of reinforcement (tank/open-area.js) of every opening of a tank, with what the tank knows: the thickness its course needs, the steels, and the openings beside it. No DOM.
 *   openAreas(list, rec, { D, ts, stats, placeAt }) → sets in each opening of list (stats.open, gen-tank-open.js) whose standard was read
 *       area    areaOf's answer          bare: true when it would comply without its pad too          better: improve's pads, when it does not comply      apart: how far from the one beside it, center to center, their zones are clear (mm)
 *       better was tried as it would be typed: its size, the seams, the bottom, the chairs, the other openings, and the pads that were proposed to those before it; when none has room where it stands,
 *       move { at (the nearest angle where it has, or null), hits, gaps (what is in its way: tank-open.js standing()), bad (its sizes do not go together: [key of 'gen.tank.open.odd.', mm]) }
 *     placeAt(o) → { S (sizeOf of an opening in its plate), c (its course), odd (sizes that cannot be put together, [key, mm], or null), me, all (tank-open.js standing(); me: null when a size is missing) }
 */
import { THINNEST, areaOf, improve, strengthOf, shellStrength, shellNeeds } from './tank/open-area.js';
import { courseStresses } from './tank/shell.js';
import { APP_A, PSI } from './tank/values.js';
import { standing, wrongIn, freeAngle } from './tank-open.js';

const PADS = new Set(['pd', 'pt']), D2R = Math.PI / 180, without = (o, ...keys) => { const own = { ...o.own }; for (const k of keys) delete own[k]; const { own: _, ...q } = o; return Object.keys(own).length ? { ...q, own } : q; };

export function openAreas(list, rec, { D, ts, stats, placeAt }) {
  const calc = stats.calc?.ok ? stats.calc : null, v = calc?.v ?? { code: rec.code, units: rec.units, method: rec.method, steels: rec.steels || [], given: {} }, small = rec.method !== 'basic', mpa = (s) => (typeof s === 'number' && Number.isFinite(s) ? (v.units === 'us' ? s * PSI : s) : null);
  let z = 0; const plates = rec.courses.map((c, i) => { const z0 = z; z += c.h; return { z0, z1: z, t: ts[i], CA: c.ca ?? rec.liquid.ca ?? 0, needs: shellNeeds(calc, i) }; });
  /** The stresses of a course: the calculation's, or without one the standard's for its steel. */
  const stressOf = (i) => { const c = calc?.courses[i]; if (c && c.Sd !== null) return { Sd: mpa(c.Sd), St: mpa(c.St ?? c.Sd) }; if (small) return strengthOf(rec.courses[i].mat, v) ? { Sd: APP_A.S.si, St: APP_A.S.si } : { Sd: null, St: null }; try { const q = courseStresses({ ...v, given: { Sd: null, St: null, s: null, ...rec.given } }, rec.courses[i]); return { Sd: mpa(q.Sd), St: mpa(q.St) }; } catch { return { Sd: null, St: null }; } };
  const neck = strengthOf(rec.open.pipe, v, true), reach = (S) => (S.need.big ? S.hole : S.hole / 2), told = [];
  /** What areaOf takes of an opening o of these sizes in that course, beside the others [{ tag, at, z, S }]: metal between two openings is counted for one of them only. */
  const given = (o, S, i, others) => {
    const Ro = D / 2 + ts[i] / 2, mine = shellStrength(rec.courses[i].mat, ts[i], v); let limit = null, apart = null;
    if (S.need.big) for (const q of others) if (q.tag !== o.tag) { const a = Math.abs((((q.at - o.at) % 360) + 540) % 360 - 180) * D2R * Ro, d = Math.hypot(a, q.z - o.z), h = q.S.need.big ? d * reach(S) / (reach(S) + reach(q.S)) : d - reach(q.S); if (h < S.hole - 0.05 && (!limit || h < limit.h)) { limit = { h: Math.max(0, h), with: q.tag }; apart = reach(S) + reach(q.S); } }
    return { x: { S, z: o.z, plates, i, ...stressOf(i), fy: mine?.fy ?? null, fu: mine?.fu ?? null, neck, ceil: small ? APP_A.S.si : null, most: rec.method === 'appA' ? APP_A.tmax[rec.code].si : null, limit }, apart };
  }, now = list.map((q) => ({ tag: q.tag, at: q.at, z: q.z, S: q.size0 }));
  for (const q of list) {
    if (!q.asked) continue; const i = q.course, S = q.size0, { x, apart } = given(q, S, i, now); q.area = areaOf(x); Object.assign(q.area, { shellSteel: rec.courses[i].mat, neckSteel: rec.open.pipe }); if (apart) q.apart = Math.ceil(apart / 5) * 5;
    if (!q.area.asked) continue; const o = { tag: q.tag, kind: q.kind, size: q.size, z: q.z, at: q.at, proj: q.proj, pad: q.pad, ...(q.own ? { own: q.own } : {}) }, clean = without(o, 'pd', 'pt');
    if (q.area.ok && S.pad) { const b = placeAt({ ...clean, pad: 'no' }); if (b.me && !b.odd && areaOf({ ...x, S: b.S }).ok === true) q.bare = true; }
    if (q.area.ok !== false) continue; const few = new Set(S.thin.map((w) => w.k)), typed = (d, t, at = q.at) => ({ ...clean, at, pad: 'auto', own: { ...clean.own, pd: d, pt: t } });
    /** The opening with that pad, as it will be when it is typed in, among all the others as they are and with the pads proposed to them; bad: why its sizes do not go together. */
    const made = (d, t, at = q.at) => { const o = typed(d, t, at), p = placeAt(o); if (!p.me) return null; const over = p.S.thin.find((w) => !PADS.has(w.k) && !few.has(w.k)); return { ...p, bad: p.odd || (over ? ['short', over.least] : null), all: { ...p.all, others: [...p.all.others, ...told.map((w) => w.me)] }, enough: () => areaOf(given(o, p.S, p.c, [...now, ...told]).x).ok === true }; };
    const good = (p, at = q.at) => !!p && !p.bad && !wrongIn(standing({ z: q.z, at }, p.me, p.all)) && p.enough();
    let to = S, from = null; if (!S.pad) { const p = placeAt(typed(2 * S.hole, ts[i])).S, usual = placeAt({ ...clean, pad: 'auto' }).S; if (!p.pad) continue; from = THINNEST; to = { ...p, pad: { ...p.pad, d: usual.pad?.d ?? Math.round(2 * p.hole / 5) * 5 } }; }
    q.better = improve({ ...x, S: to, from, fits: (d, t) => good(made(d, t)) });
    if (q.better.some((b) => b.tight)) {   // no room where it stands: the first of them that has it at another angle of the same height
      const tries = q.better.map((b) => { const p = made(b.pd, b.pt), at = !p || p.bad ? null : freeAngle(q, p.me, p.all), s = p ? standing(q, p.me, p.all) : { hits: [], gaps: [] }; return { b, at: at !== null && good(made(b.pd, b.pt, at), at) ? at : null, bad: p?.bad ?? null, hits: s.hits, gaps: s.gaps.filter((w) => w.least !== null && w.v < w.least - 0.05) }; }), { b, ...move } = tries.find((w) => w.at !== null) || tries[0];
      q.better = [b]; q.move = move; if (move.at !== null && (q.free.at !== null || q.free.z !== null)) q.free = { at: move.at, z: null };
    }
    for (const b of q.better) { const at = q.move?.at ?? q.at, p = made(b.pd, b.pt, at); if (p) told.push({ tag: q.tag, at, z: q.z, S: p.S, me: p.me }); }
  } return list;
}
