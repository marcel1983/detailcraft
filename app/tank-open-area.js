/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open-area.js — the area of reinforcement (tank/open-area.js) of every opening of a tank, with what the tank knows: the thickness its course needs, the steels, and the openings beside it. No DOM.
 *   openAreas(list, rec, { D, ts, stats, sizeAt }) → sets in each opening of list (stats.open, gen-tank-open.js) whose standard was read
 *       area    areaOf's answer          bare: true when it would comply without its pad too          better: improve's pads, when it does not comply      apart: how far from the one beside it, center to center, their zones are clear (mm)
 *     sizeAt(o) → sizeOf's answer for an opening in its plate
 */
import { THINNEST, areaOf, improve, strengthOf, shellNeeds } from './tank/open-area.js';
import { courseStresses } from './tank/shell.js';
import { APP_A, PSI } from './tank/values.js';

const D2R = Math.PI / 180, without = (o, ...keys) => { const own = { ...o.own }; for (const k of keys) delete own[k]; const { own: _, ...q } = o; return Object.keys(own).length ? { ...q, own } : q; };

export function openAreas(list, rec, { D, ts, stats, sizeAt }) {
  const calc = stats.calc?.ok ? stats.calc : null, v = calc?.v ?? { code: rec.code, units: rec.units, method: rec.method, steels: rec.steels || [], given: {} }, small = rec.method !== 'basic', mpa = (s) => (typeof s === 'number' && Number.isFinite(s) ? (v.units === 'us' ? s * PSI : s) : null);
  let z = 0; const plates = rec.courses.map((c, i) => { const z0 = z; z += c.h; return { z0, z1: z, t: ts[i], CA: c.ca ?? rec.liquid.ca ?? 0, needs: shellNeeds(calc, i) }; });
  /** The stresses of a course: the calculation's, or without one the standard's for its steel. */
  const stressOf = (i) => { const c = calc?.courses[i]; if (c && c.Sd !== null) return { Sd: mpa(c.Sd), St: mpa(c.St ?? c.Sd) }; if (small) return strengthOf(rec.courses[i].mat, v) ? { Sd: APP_A.S.si, St: APP_A.S.si } : { Sd: null, St: null }; try { const q = courseStresses({ ...v, given: { Sd: null, St: null, s: null, ...rec.given } }, rec.courses[i]); return { Sd: mpa(q.Sd), St: mpa(q.St) }; } catch { return { Sd: null, St: null }; } };
  const neck = strengthOf(rec.open.pipe, v, true), reach = (q) => (q.size0.need.big ? q.size0.hole : q.size0.hole / 2);
  for (const q of list) {
    if (!q.asked) continue; const i = q.course, Ro = D / 2 + ts[i] / 2, S = q.size0, mine = strengthOf(rec.courses[i].mat, v); let limit = null, apart = null;
    if (S.need.big) for (const o of list) if (o !== q) {   // metal between two openings is counted for one of them only
      const a = Math.abs((((o.at - q.at) % 360) + 540) % 360 - 180) * D2R * Ro, d = Math.hypot(a, o.z - q.z), h = o.size0.need.big ? d * reach(q) / (reach(q) + reach(o)) : d - reach(o); if (h < S.hole - 0.05 && (!limit || h < limit.h)) { limit = { h: Math.max(0, h), with: o.tag }; apart = reach(q) + reach(o); }
    }
    const x = { S, z: q.z, plates, i, ...stressOf(i), fy: mine?.fy ?? null, fu: mine?.fu ?? null, neck, ceil: small ? APP_A.S.si : null, most: rec.method === 'appA' ? APP_A.tmax[rec.code].si : null, limit }; q.area = areaOf(x); Object.assign(q.area, { shellSteel: rec.courses[i].mat, neckSteel: rec.open.pipe }); if (apart) q.apart = Math.ceil(apart / 5) * 5;
    if (!q.area.asked) continue; const o = { tag: q.tag, kind: q.kind, size: q.size, z: q.z, at: q.at, proj: q.proj, pad: q.pad, ...(q.own ? { own: q.own } : {}) };
    if (q.area.ok && S.pad) { const b = sizeAt({ ...without(o, 'pd', 'pt'), pad: 'no' }); if (!b.lacks.length && areaOf({ ...x, S: b }).ok === true) q.bare = true; }
    if (q.area.ok === false) { if (S.pad) q.better = improve(x); else { const p = sizeAt({ ...without(o, 'pd', 'pt'), pad: 'auto', own: { ...without(o, 'pd', 'pt').own, pt: ts[i], pd: 2 * S.hole } }), t = sizeAt({ ...without(o, 'pd', 'pt'), pad: 'auto' }); if (p.pad) q.better = improve({ ...x, S: { ...p, pad: { ...p.pad, d: t.pad?.d ?? Math.round(2 * p.hole / 5) * 5 } }, from: THINNEST }); } }
  } return list;
}
