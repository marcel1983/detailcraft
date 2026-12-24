// SPDX-License-Identifier: Apache-2.0
/**
 * stair-joint-rec.js: the stored form of the joints of a stair (the group `joints` of a gen: 2 record): its usual choices and its check. Host-free. Millimetres, kilograms.
 *
 *   defaultJoints()          what a new stair starts with
 *   cleanJoints(v, rec)      → the checked group, or undefined when it is none (untrusted: a file, a pasted stair)
 *   jointSections(rec)       → the section names it uses
 *   mapJoints(rec, map)      → the record with the members its joints name under their new ids; one that map() gives nothing for is left out
 *   jointPicks(rec)          → the member ids its joints name
 *
 * foot, end, head, post, hang, wall say how each joint is made, 'none' = not made (and told); heads: { flight id: the member it is fixed to }; up: the members the hangers hang from.
 * free, drift: the end left free to slide when the storey sways. shipL, shipW, shipKg: what can be sent and lifted in one piece, 0 = no limit.
 */
export const FOOT = Object.freeze(['angle', 'plate', 'none']);
export const END = Object.freeze(['tab', 'plate', 'weld', 'none']);
export const HEAD = Object.freeze(['none', 'steel', 'conc']);
export const POST = Object.freeze(['bolt', 'weld']);
export const HANG = Object.freeze(['none', 'steel', 'conc']);
export const WALL = Object.freeze(['plate', 'none']);
export const FREE = Object.freeze(['none', 'foot', 'head']);
const PICKED = /^[a-z][A-Za-z0-9_-]{0,39}$/, FLIGHT = /^(S\d{1,2})?f\d{1,2}$/;

export const defaultJoints = () => ({
  foot: 'angle', footSec: 'L6x4x3/8', footT: 12, end: 'tab', endT: 8, rows: 2, bolt: 16, head: 'none', faceH: 300, post: 'bolt', capT: 12, gusT: 8, hang: 'none', wall: 'plate', wallT: 12,
  anchor: 16, embed: 125, free: 'none', drift: 13, shipL: 12000, shipW: 2400, shipKg: 0, split: true,
});

/** Throws the name of the field that is out of its range, as { field }: stair-rec.js refuses the record and names it. */
export function cleanJoints(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const d = defaultJoints(), pick = (list, q, dv) => (list.includes(q) ? q : dv);
  const num = (k, lo, hi, whole) => { const q = v[k]; if (q === undefined || q === null || q === '') return d[k]; const n = typeof q === 'number' || typeof q === 'string' ? Number(q) : NaN; if (!Number.isFinite(n) || n < lo || n > hi || (whole && !Number.isInteger(n))) throw { field: 'joints.' + k }; return n + 0; };
  const text = (k) => (typeof v[k] === 'string' ? v[k].replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '') || d[k];
  const out = {
    foot: pick(FOOT, v.foot, d.foot), footSec: text('footSec'), footT: num('footT', 6, 60), end: pick(END, v.end, d.end), endT: num('endT', 5, 40), rows: num('rows', 2, 6, true), bolt: num('bolt', 10, 30),
    head: pick(HEAD, v.head, d.head), faceH: num('faceH', 80, 3000), post: pick(POST, v.post, d.post), capT: num('capT', 6, 50), gusT: num('gusT', 5, 30), hang: pick(HANG, v.hang, d.hang), wall: pick(WALL, v.wall, d.wall), wallT: num('wallT', 6, 60),
    anchor: num('anchor', 8, 40), embed: num('embed', 40, 1500), free: pick(FREE, v.free, d.free), drift: num('drift', 0, 200), shipL: num('shipL', 0, 40000), shipW: num('shipW', 0, 10000), shipKg: num('shipKg', 0, 200000), split: v.split === undefined ? d.split : !!v.split,
  };
  if (v.heads && typeof v.heads === 'object' && !Array.isArray(v.heads)) { const h = Object.entries(v.heads).slice(0, 200).filter(([k, id]) => FLIGHT.test(k) && typeof id === 'string' && PICKED.test(id)); if (h.length) out.heads = Object.fromEntries(h); }
  if (Array.isArray(v.up)) { const up = [...new Set(v.up.slice(0, 12).map(String).filter((id) => PICKED.test(id)))]; if (up.length) out.up = up; }
  return out;
}

export const jointSections = (rec) => (rec.joints && rec.joints.foot === 'angle' ? [rec.joints.footSec] : []);
export const jointPicks = (rec) => [...Object.values(rec.joints?.heads || {}), ...(rec.joints?.up || [])];
export function mapJoints(rec, map) {
  if (!rec.joints?.heads && !rec.joints?.up) return rec;
  const { heads, up, ...j } = rec.joints, h = Object.entries(heads || {}).map(([k, id]) => [k, map(id)]).filter(([, id]) => id), u = (up || []).map(map).filter(Boolean);
  return { ...rec, joints: { ...j, ...(h.length ? { heads: Object.fromEntries(h) } : {}), ...(u.length ? { up: u } : {}) } };
}
