/* SPDX-License-Identifier: Apache-2.0 */
/**
 * portal-check-rec.js — what a person says for the strength check of a portal frame (rec.check of gen-portal.js): the loads, where the flanges are held, the limits. Host-free, imports nothing.
 * kPa, m/s, mm. null: nobody said (the check is then not complete); 0, or false for wind and earthquake: it does not apply. No load has a value of its own.
 * A form that only models has no `check` at all and is stored as before.
 *
 *   cleanPortalCheck(raw) → the record, or null · FIELDS [path, least, most, empty allowed]
 */
export const EXPO = Object.freeze(['B', 'C', 'D']), CLOSED = Object.freeze(['enclosed', 'partial']), FEET = Object.freeze(['pinned', 'fixed']), SHEET = Object.freeze(['screwed', 'seam']), SEIS_SYS = Object.freeze(['steel-nd', 'steel-omf', 'steel-smf']);
export const FIELDS = Object.freeze({
  dead: [0, 20], wall: [0, 20], live: [0, 20], snow: [0, 50], lbCol: [100, 1e5], lbRaf: [100, 1e5], sag: [50, 1000], sway: [30, 1000],
  'wind.v': [1, 150], 'wind.kzt': [1, 5], 'seis.sds': [0.001, 5], 'seis.sd1': [0.001, 5], 'seis.s1': [0, 5], 'seis.ie': [1, 1.5], 'seis.rho': [1, 1.3],
});
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null), pick = (list, v) => (list.includes(v) ? v : list[0]);
const num = (o, k, d, path = k) => { const [lo, hi] = FIELDS[path], v = o[k]; return typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d; };

export function cleanPortalCheck(raw) {
  const c = obj(raw); if (!c) return null;
  const w = obj(c.wind), q = obj(c.seis), g = (k) => (c[k] === false ? 0 : num(c, k, null));
  return {
    base: pick(FEET, c.base), dead: g('dead'), wall: g('wall'), live: g('live'), snow: g('snow'), sheet: SHEET.includes(c.sheet) ? c.sheet : null,      // how the roof and wall sheets are held to the purlins and girts
    // begun and not finished stays as it is, so that the form can show it; the check takes it as not given
    wind: c.wind === false ? false : w ? { v: num(w, 'v', null, 'wind.v'), exp: EXPO.includes(w.exp) ? w.exp : 'C', kzt: num(w, 'kzt', 1, 'wind.kzt'), enc: pick(CLOSED, w.enc) } : null,
    seis: c.seis === false ? false : q ? { sds: num(q, 'sds', null, 'seis.sds'), sd1: num(q, 'sd1', null, 'seis.sd1'), s1: num(q, 's1', 0, 'seis.s1'), ie: num(q, 'ie', 1, 'seis.ie'), rho: num(q, 'rho', 1.3, 'seis.rho'), sys: pick(SEIS_SYS, q.sys) } : null,
    lbCol: num(c, 'lbCol', null), lbRaf: num(c, 'lbRaf', null), sag: num(c, 'sag', 180), sway: num(c, 'sway', 100),
  };
}
