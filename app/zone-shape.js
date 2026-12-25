/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zone-shape.js — a zone itself, read strictly: a named part of the building that a person's rights in a project of the shop's server are held to. No DOM and nothing else of the program, so the server's page can ask it too.
 * What is in a zone: zones.js. Nothing of it is in the model: the server keeps it in project.json. Millimeters.
 *
 *   zone: { id 'zn-<n>', name, pts: [[x, y] …], z: [lo, hi] | null (every height), edge, on?, onZ? }
 *     pts   3 to 12 corners in plan, none of them inside the shape of the others (convex), whole mm. In mm and not "from line 1 to 4": who may move a line must not move the border of somebody's rights
 *     edge  so much more on every side, up and down too, still counts as inside: a beam ends in the axis of a column or a little beyond
 *     on, onZ   the crossing [grid, x label, y label] each corner was on, and the level each height was, when the zone was made (or null): only to say later that a line has moved since (movedOff)
 *
 *   cleanZone(raw) → { zone } | { why: 'name' | 'corners' | 'number' | 'same' | 'inward' | 'small' | 'heights' | 'edge' }      untrusted; corners may come in any order, as there is one shape only that has them all
 *   readZones(list) → the zones that are sound, each id once
 */
export const ZONES = Object.freeze({ most: 60, corners: 12, far: 1e6, area: 1e6, edge: 300, edgeMost: 2000, name: 40, high: 100 });
const OFF = 1;   // mm a corner may stand inward of the line of its neighbors: whole mm on a slanted axis are never quite on it
const whole = (v, most) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= most ? Math.round(v) + 0 : null);
const line = (v, n) => String(v ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const word = (v) => (typeof v === 'string' && v.length <= 60 ? v : null);

export function cleanZone(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, name = line(typeof r.name === 'string' ? r.name : '', ZONES.name); if (!name) return { why: 'name' };
  if (!Array.isArray(r.pts) || r.pts.length < 3 || r.pts.length > ZONES.corners) return { why: 'corners' };
  const all = r.pts.map((p, i) => ({ p: Array.isArray(p) && p.length === 2 ? p.map((v) => whole(v, ZONES.far)) : [null], on: Array.isArray(r.on) && Array.isArray(r.on[i]) && r.on[i].length === 3 && r.on[i].every((s) => word(s) !== null) ? [...r.on[i]] : null }));
  if (all.some((c) => c.p.includes(null))) return { why: 'number' };
  if (all.some((a, i) => all.some((b, k) => k > i && Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 10))) return { why: 'same' };
  const n = all.length, c = [0, 1].map((k) => all.reduce((s, q) => s + q.p[k], 0) / n), way = (q) => Math.atan2(q.p[1] - c[1], q.p[0] - c[0]); all.sort((a, b) => way(a) - way(b));
  const P = all.map((q) => q.p), area = P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + (p[0] - c[0]) * (q[1] - c[1]) - (q[0] - c[0]) * (p[1] - c[1]); }, 0) / 2;
  if (P.some((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return L < 1 || ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L > OFF; })) return { why: 'inward' };
  if (!(area >= ZONES.area)) return { why: 'small' };
  let z = null; if (r.z !== null && r.z !== undefined) { z = Array.isArray(r.z) && r.z.length === 2 ? r.z.map((v) => whole(v, ZONES.far)) : [null]; if (z.includes(null) || z[1] - z[0] < ZONES.high) return { why: 'heights' }; }
  const edge = r.edge === undefined ? ZONES.edge : whole(r.edge, ZONES.edgeMost); if (edge === null || edge < 0) return { why: 'edge' };
  const onZ = z && Array.isArray(r.onZ) && r.onZ.length === 2 ? r.onZ.map(word) : null;
  return { zone: { id: /^zn-[1-9]\d{0,8}$/.test(r.id) ? r.id : '', name, pts: P, z, edge, ...(all.some((q) => q.on) ? { on: all.map((q) => q.on) } : {}), ...(onZ?.some((v) => v !== null) ? { onZ } : {}) } };
}
export function readZones(list) { const out = new Map(); for (const x of Array.isArray(list) ? list.slice(0, 1000) : []) { const { zone } = cleanZone(x); if (zone?.id && !out.has(zone.id) && out.size < ZONES.most) out.set(zone.id, zone); } return [...out.values()]; }
