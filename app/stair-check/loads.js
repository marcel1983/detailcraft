/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/loads.js — the numbers of ASCE/SEI 7-22 the check of a stair uses. No DOM. N, mm, MPa (kPa, kN and m/s where a name says so).
 *
 *   velocity({ v, exp, kzt }, zm)      → { kz, q (kPa) }            26.10-1, Table 26.10-1's formula and 26.11-1; zm: m over the ground, not under 4.6
 *   windOf(wind, zm, solid)            → { kz, q, cf, p (kPa on the solid area) }     open frame in one plane: Kd 0.85, G 0.85, Cf of flat-sided members by Fig. 29.4-2, not under 0.77 kPa (29.7)
 *   seismicOf(seis)                    → { hf, fp (share of the weight), raw, most, least, ev }       13.3-1 to 13.3-3, 13.3-6 as given, 12.4-4a
 *   slipOf(rec, set)                   → the slide each way of the joint left free, mm
 *   driftOf(seis)                      → { dpi, slot, free }                 13.3-8 and 13.5.10: what a sliding joint must allow, kept in (a) and without a stop (b)
 *   combosOf(method, { wind, seis, sds })   → [{ id, ref, f: { D, L, N, W, E }, name }]       2.3.1, 2.3.6, 2.6.1 / 2.4.1, 2.4.5, 2.6.2. No snow, rain or roof load: a stair indoors, or said by the engineer
 * N the notional load of 1.4 (0.01 of the weight), E the level earthquake force. The variants (which way, which part is loaded) are made in solve.js.
 */
const TERRAIN = { B: [7.5, 1000], C: [9.8, 750], D: [11.5, 590] };   // Table 26.11-1: α, zg in m
export const LEAST_WIND = 0.77, KD = 0.85, GUST = 0.85;

export function velocity({ v, exp = 'C', kzt = 1 }, zm) { const [a, zg] = TERRAIN[exp] || TERRAIN.C, z = Math.max(4.6, zm), kz = 2.41 * (Math.min(z, zg) / zg) ** (2 / a); return { kz, q: 0.613 * kz * kzt * v * v / 1000 }; }
/** solid: how much of the face is steel, 0 to 1. */
export function windOf(wind, zm, solid) {
  const { kz, q } = velocity(wind, zm), cf = solid < 0.1 ? 2 : solid < 0.3 ? 1.8 : 1.6;
  return { kz, q, cf, p: Math.max(LEAST_WIND, q * KD * GUST * cf) };
}

export function seismicOf(s) {
  // no period of the building is asked for: 13.3-5; a stair at or under the ground (z 0) has Hf 1
  const rel = s.h > 0 ? Math.min(1, Math.max(0, s.z / s.h)) : s.z > 0 ? 1 : 0, hf = rel > 0 ? 1 + 2.5 * rel : 1, rmu = rel > 0 ? Math.max(1.3, s.rmu) : 1;
  const raw = 0.4 * s.sds * s.ip * hf / rmu * s.car / s.rpo, most = 1.6 * s.sds * s.ip, least = 0.3 * s.sds * s.ip;
  return { hf, rmu, raw, most, least, fp: Math.min(most, Math.max(least, raw)), eq: raw > most ? '13.3-2' : raw < least ? '13.3-3' : '13.3-1', ev: 0.2 * s.sds };
}
/** What the joint made lets it slide each way (`rec.joints`), or what the person said. */
export const slipOf = (rec, set) => (rec.joints && rec.joints.free !== 'none' ? rec.joints.drift : set.seis?.slip || 0);
export function driftOf(s) { const dpi = s.dp * s.ie; return { dpi, slot: Math.max(dpi, 13), free: Math.max(1.5 * dpi, 25) }; }

export function combosOf(method, { wind, seis }) {
  const c = (ref, f) => ({ ref, f });   // the live load is not cut to one half (2.3.1, exception 1): that needs a use the check does not ask about
  const out = method === 'ASD'
    ? [c('2.4.1(1a)', { D: 1 }), c('2.4.1(2a)', { D: 1, L: 1 }), c('2.6.2(1)', { D: 1, N: 0.7 }), c('2.6.2(2)', { D: 1, N: 0.525, L: 0.75 }), c('2.6.2(3)', { D: 0.6, N: 0.7 }),
      ...(wind ? [c('2.4.1(5a)', { D: 1, W: 0.6 }), c('2.4.1(6a)', { D: 1, L: 0.75, W: 0.45 }), c('2.4.1(7a)', { D: 0.6, W: 0.6 })] : []),
      ...(seis ? [c('2.4.5(8)', { D: 1, E: 0.7, V: 0.7 }), c('2.4.5(9)', { D: 1, L: 0.75, E: 0.525, V: 0.525 }), c('2.4.5(10)', { D: 0.6, E: 0.7, V: -0.7 })] : [])]
    : [c('2.3.1(1a)', { D: 1.4 }), c('2.3.1(2a)', { D: 1.2, L: 1.6 }), c('2.6.1(1)', { D: 1.2, L: 1, N: 1 }), c('2.6.1(2)', { D: 0.9, N: 1 }),
      ...(wind ? [c('2.3.1(4a)', { D: 1.2, L: 1, W: 1 }), c('2.3.1(5a)', { D: 0.9, W: 1 })] : []),
      ...(seis ? [c('2.3.6(6)', { D: 1.2, L: 1, E: 1, V: 1 }), c('2.3.6(7)', { D: 0.9, E: 1, V: -1 })] : [])];
  return out.map((q, i) => ({ id: 'c' + (i + 1), ...q }));
}
/** 1.2D + 1.6L … as it is read; V, the plumb part of an earthquake, is written with its own sign. */
export const comboText = (f) => ['D', 'L', 'N', 'W', 'E', 'V'].filter((k) => f[k]).map((k, i) => (f[k] < 0 ? '− ' : i ? '+ ' : '') + (Math.abs(f[k]) === 1 ? '' : Math.abs(f[k])) + (k === 'E' ? 'Eh' : k === 'V' ? 'Ev' : k)).join(' ');
/** The factors a hand method takes for the weight and the live load: the worst pair. */
export const handPairs = (method) => (method === 'ASD' ? [[1, 0], [1, 1]] : [[1.4, 0], [1.2, 1.6]]);
