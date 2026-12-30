/* SPDX-License-Identifier: Apache-2.0 */
/**
 * joist-bridging.js — how many rows of bridging a joist needs, and which of them are diagonal and bolted. No DOM. Spans in millimeters.
 *
 * Rows: SJI 100-2020 Table 5.5-1 (the same in SJI 100-2025 and in Vulcraft's Bridging Guide 2020), by the last digits of the designation and the span; a KCS joist by the section number its load table gives it.
 * Bolted: 29 CFR 1926.757 Tables A and B, from the span printed there on; over 60 ft all rows are (d)(2), (d)(3). Read in two places, the e-CFR at Cornell LII and Vulcraft's manual V2020.1, which has OSHA's
 * corrections. Where they do not agree (22K10, 22K11, 26K9, 28LH06, 28LH07, 28LH08) the shorter span is used here, which asks for more.
 *
 *   sectionOf('18K4') → { series: 'K' | 'LH', no, depth, key } or null
 *   bridgingRule(name, span) → { rows, most?, past?, long?, safe?, kind, known }     rows: the least, null when the name is not in the table; past: the span is longer than the table goes for it, `most` in feet
 *                              kind: 'any' as you like, 'mid' the one by midspan bolted, 'all' all bolted, the two by the third points first, 'first' all bolted before the crane lets go, 'other' over 144 ft
 *                              long: the most the span may be, 24 times the depth (SJI 100-2020 5.2), where it is more; safe: the tables ask for no bolted row, but they are for joists within that, so the one by midspan is
 *                              known: false when neither table A nor B has it, so that 'mid' is only to be on the safe side
 *   rowSpacing(depth, span, ry) → the most between two rows, Equations 5.5-2 and 5.5-3
 *   radii(profile) → { u, min } radii of gyration: about the axis square to u, and the least
 */
export const FOOT = 304.8;
const NM = Infinity;   // diagonal bolted bridging not mandatory

/** section: [[least depth, most depth, [the longest span in feet with 1, 2, 3… rows]]] */
const K_ROWS = {
  1: [[8, 30, [17, 26, 28]]], 2: [[8, 30, [21, 30, 32]]], 3: [[8, 30, [18, 26, 40]]], 4: [[8, 30, [20, 30, 41, 48]]],
  5: [[12, 24, [20, 30, 42, 48]], [26, 26, [28, 41, 52]]], 6: [[14, 24, [20, 31, 42, 48]], [26, 28, [28, 41, 54, 56]]], 7: [[16, 24, [23, 34, 48]], [26, 30, [29, 44, 60]]],
  8: [[24, 24, [25, 39, 48]], [26, 30, [29, 44, 60]]], 9: [[16, 24, [22, 34, 48]], [26, 30, [29, 44, 60]]], 10: [[18, 24, [22, 38, 48]], [26, 30, [29, 48, 60]]],
  11: [[22, 22, [24, 39, 44]], [30, 30, [34, 49, 60]]], 12: [[24, 24, [25, 43, 48]], [26, 30, [29, 47, 60]]],
};
/** [first section, last section, spans]; past the last span there is one row more. */
const LH_ROWS = [
  [2, 3, [20, 30, 40]], [4, 5, [22, 33, 44, 55]], [6, 8, [26, 45, 60, 75]], [9, 9, [26, 48, 64, 80]], [10, 10, [28, 54, 72, 90]], [11, 11, [30, 54, 72, 90, 108]], [12, 12, [34, 55, 74, 92, 111]], [13, 13, [36, 63, 84, 105, 126]],
  [14, 14, [38, 64, 86, 107, 129]], [15, 15, [42, 73, 98, 122, 147]], [16, 17, [44, 75, 100, 125, 150, 175]], [18, 20, [52, 78, 104, 130, 156, 182, 208, 234]], [21, 25, [60, 90, 120, 150, 180, 210]],
];
/** The section number for the table above of a KCS joist, by its load table. */
const KCS = { '10KCS1': 1, '10KCS2': 1, '10KCS3': 1, '12KCS1': 3, '12KCS2': 5, '12KCS3': 5, '14KCS1': 4, '14KCS2': 6, '14KCS3': 6, '16KCS2': 6, '16KCS3': 9, '16KCS4': 9, '16KCS5': 9, '18KCS2': 6, '18KCS3': 9, '18KCS4': 10, '18KCS5': 10, '20KCS2': 6, '20KCS3': 9, '20KCS4': 10, '20KCS5': 10, '22KCS2': 6, '22KCS3': 9, '22KCS4': 11, '22KCS5': 11, '24KCS2': 6, '24KCS3': 9, '24KCS4': 12, '24KCS5': 12, '26KCS2': 6, '26KCS3': 9, '26KCS4': 12, '26KCS5': 12, '28KCS2': 6, '28KCS3': 9, '28KCS4': 12, '28KCS5': 12, '30KCS3': 9, '30KCS4': 12, '30KCS5': 12 };

/** Tables A and B: from this span on, in feet, the row by midspan is bolted. */
const BOLTED = {
  '10K1': NM, '12K1': 23, '12K3': NM, '12K5': NM, '14K1': 27, '14K3': NM, '14K4': NM, '14K6': NM, '16K2': 29, '16K3': 30, '16K4': 32, '16K5': 32, '16K6': NM, '16K7': NM, '16K9': NM,
  '18K3': 31, '18K4': 32, '18K5': 33, '18K6': 35, '18K7': NM, '18K9': NM, '18K10': NM, '20K3': 32, '20K4': 34, '20K5': 34, '20K6': 36, '20K7': 39, '20K9': 39, '20K10': NM,
  '22K4': 34, '22K5': 35, '22K6': 36, '22K7': 40, '22K9': 40, '22K10': 40, '22K11': 40, '24K4': 36, '24K5': 38, '24K6': 39, '24K7': 43, '24K8': 43, '24K9': 44, '24K10': NM, '24K12': NM,
  '26K5': 38, '26K6': 39, '26K7': 43, '26K8': 44, '26K9': 44, '26K10': 49, '26K12': NM, '28K6': 40, '28K7': 43, '28K8': 44, '28K9': 45, '28K10': 49, '28K12': 53, '30K7': 44, '30K8': 45, '30K9': 45, '30K10': 50, '30K11': 52, '30K12': 54,
  '10KCS1': NM, '10KCS2': NM, '10KCS3': NM, '12KCS1': NM, '12KCS2': NM, '12KCS3': NM, '14KCS1': NM, '14KCS2': NM, '14KCS3': NM, '16KCS2': NM, '16KCS3': NM, '16KCS4': NM, '16KCS5': NM, '18KCS2': 35, '18KCS3': NM, '18KCS4': NM, '18KCS5': NM,
  '20KCS2': 36, '20KCS3': 39, '20KCS4': NM, '20KCS5': NM, '22KCS2': 36, '22KCS3': 40, '22KCS4': NM, '22KCS5': NM, '24KCS2': 39, '24KCS3': 44, '24KCS4': NM, '24KCS5': NM, '26KCS2': 39, '26KCS3': 44, '26KCS4': NM, '26KCS5': NM,
  '28KCS2': 40, '28KCS3': 45, '28KCS4': 53, '28KCS5': 53, '30KCS3': 45, '30KCS4': 54, '30KCS5': 54,
  '18LH2': 33, '18LH3': NM, '18LH4': NM, '18LH5': NM, '18LH6': NM, '18LH7': NM, '18LH8': NM, '18LH9': NM, '20LH2': 33, '20LH3': 38, '20LH4': NM, '20LH5': NM, '20LH6': NM, '20LH7': NM, '20LH8': NM, '20LH9': NM, '20LH10': NM,
  '24LH3': 35, '24LH4': 39, '24LH5': 40, '24LH6': 45, '24LH7': NM, '24LH8': NM, '24LH9': NM, '24LH10': NM, '24LH11': NM, '28LH5': 42, '28LH6': 42, '28LH7': 54, '28LH8': 54, '28LH9': NM, '28LH10': NM, '28LH11': NM, '28LH12': NM, '28LH13': NM,
  '32LH6': 47, '32LH7': 47, '32LH8': 55, '32LH9': NM, '32LH10': NM, '32LH11': NM, '32LH12': NM, '32LH13': NM, '32LH14': NM, '32LH15': NM, '36LH7': 47, '36LH8': 47, '36LH9': 57, '36LH10': NM, '36LH11': NM, '36LH12': NM, '36LH13': NM, '36LH14': NM, '36LH15': NM,
};
const EPS = 0.005;   // feet: a bay of 9144 mm is 30 ft

export function sectionOf(name) {
  const m = /^\s*(\d{1,3})\s*(KCS|K|LH|DLH)\s*0*(\d{1,2})\s*$/i.exec(String(name || '')); if (!m) return null;
  const depth = Number(m[1]), kind = m[2].toUpperCase(), n = Number(m[3]), key = depth + kind + n, no = kind === 'KCS' ? KCS[key] : n; if (!no) return null;
  return { series: kind[0] === 'K' ? 'K' : 'LH', no, depth, key };
}

export function bridgingRule(name, span) {
  const ft = span / FOOT, S = sectionOf(name), line = !S ? null : S.series === 'K' ? (K_ROWS[S.no] || []).find(([a, b]) => S.depth >= a && S.depth <= b)?.[2] : LH_ROWS.find(([a, b]) => S.no >= a && S.no <= b)?.[2];
  const out = { rows: null, kind: 'any', known: true };
  if (line) { const i = line.findIndex((f) => ft <= f + EPS), open = S.series === 'LH'; out.rows = i >= 0 ? i + 1 : line.length + (open ? 1 : 0); if (i < 0 && !open) Object.assign(out, { past: true, most: line[line.length - 1] }); }
  if (ft > 144 + EPS) out.kind = 'other'; else if (ft > 100 + EPS) out.kind = 'first'; else if (ft > 60 + EPS) out.kind = 'all';
  else { const from = S ? BOLTED[S.key] : undefined; out.known = from !== undefined; if (from === undefined || ft >= from - EPS) out.kind = 'mid'; }
  if (S && ft > 2 * S.depth + EPS) { out.long = 2 * S.depth * FOOT; if (out.kind === 'any') { out.kind = 'mid'; out.safe = true; } }
  return out;
}

export const rowSpacing = (depth, span, ry) => Math.min(124 + 0.67 * depth / 25.4 + 28 * (depth / 25.4) / (span / FOOT), 170) * ry;

export function radii(p) {
  let A = 0, U = 0, V = 0, uu = 0, vv = 0, uv = 0;
  for (const loop of p.loops || []) loop.forEach(([a, b], i) => { const [c, d] = loop[(i + 1) % loop.length], x = a * d - c * b; A += x / 2; U += (a + c) * x / 6; V += (b + d) * x / 6; uu += (a * a + a * c + c * c) * x / 12; vv += (b * b + b * d + d * d) * x / 12; uv += (a * d + 2 * a * b + 2 * c * d + c * b) * x / 24; });
  if (!A) return { u: 0, min: 0 };
  const iu = uu / A - (U / A) ** 2, iv = vv / A - (V / A) ** 2, k = uv / A - U * V / A / A; return { u: Math.sqrt(iu), min: Math.sqrt(Math.max(0, (iu + iv) / 2 - Math.hypot((iu - iv) / 2, k))) };
}
