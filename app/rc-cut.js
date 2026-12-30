/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-cut.js — a concrete column divided every given length into columns that stand on one another. No DOM. Millimetres.
 *
 *   columnCuts(state, id, { len, rest, gap })     → { lengths, zs, lap, need }     zs: the heights of the cuts · lap: how far the bars of each piece go on into the one above · need: what they need, when that is more; else 0. Throws the reason it cannot
 *   columnPreview(state, id, how)                 → the same as splitPreview of edit-members.js gives of a steel member, with `lap` and `need`
 *   columnPieces(el, zs)                          → [element]     the pieces, from the foot up, not cleaned yet (Model.splitColumn writes them)
 *
 * It is measured up from the foot. The bars of each piece go on over its top and are lapped in the piece above: what the program does with any column that stands on another. The lap is asked of those pieces, as they
 * would be; it is not worked out here. Refused: a cut inside a beam, a slab or a corbel, a piece too low for the lap that comes up into it, and a column whose bars were set out on the whole of it by hand.
 * A concrete beam is not divided: there is no joint with bars that go through from one beam to the next.
 */
import { cleanOne, ctxOf, rcLabels, MAX_ELEMENTS } from './rc-detail.js';
import { cleanSettings, columnFrame, elementBars, startersBelow } from './rc/elements.js';
import { across } from './rc/joints.js';
import { PAD_T } from './rc/placed.js';
import { SHORT } from './rc/seismic.js';
import { everyCuts, cutRing } from './split-lengths.js';
import { t } from './i18n.js';

const WHY_NOT = { len: 'split-len', long: 'split-long', rest: 'split-rc-rest', 'rest-both': 'split-rc-rest-both', many: 'split-many' };   // of split-lengths.js, as the message that says it
export const LEAST = 300;      // the lowest column there is (rc/elements.js cleanElement)
const NEAR = 1, TOUCH = 0.5, mm = (v) => String(Math.round(v * 10) / 10), no = (key, vars) => new Error(t('edit.err.' + key, vars));

/** The first piece keeps the name, and where the bars begin over the foot; the last one keeps what was said of the top: how it ends, how far its bars go on, whether they bend.
 *  Places of laps that are typed but not in use (another pattern was chosen after them) were measured on the whole column: no piece gets them. */
export function columnPieces(el, zs) {
  const at = [el.z0, ...zs, el.z1], n = zs.length;
  return at.slice(1).map((z1, i) => ({ ...el, z0: at[i], z1, ...(i ? { name: '', start: undefined } : {}), ...(i < n ? { top: 'splice', rise: undefined, crank: undefined } : {}), ...(el.lapPlan && el.lapPlan.mode !== 'at' ? { lapPlan: { ...el.lapPlan, at: [] } } : {}) }));
}

/** The part of a ring where a·x + b·y is no more than c. Of a ring with inner corners the pieces stay joined along the line: its area is right. */
const cutBy = (ring, a, b, c) => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c; return [...(d <= 0 ? [p] : []), ...(d < 0 !== e < 0 && d !== e ? [[0, 1].map((k) => p[k] + (q[k] - p[k]) * d / (d - e))] : [])]; });
const areaOf = (ring) => Math.abs(ring.reduce((t, p, i) => { const q = ring[(i + 1) % ring.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** Is any of the slab's concrete within the section of the column? One that only touches a face of it, and an opening that the whole column goes through, do not count. */
function inSlab(s, el) {
  const rad = Math.PI / 180, r = (s.rot || 0) * rad, dx = el.x - s.x, dy = el.y - s.y, x = dx * Math.cos(r) + dy * Math.sin(r), y = -dx * Math.sin(r) + dy * Math.cos(r), w = ((el.rot || 0) - (s.rot || 0)) * rad, u = [Math.cos(w), Math.sin(w)], v = [-u[1], u[0]];
  let left = [s.outline || [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [i * s.L / 2, k * s.B / 2])];
  for (const [n, half] of [[u, el.w / 2 - TOUCH], [v, el.d / 2 - TOUCH]]) for (const k of [1, -1]) left = left.map((g) => cutBy(g, k * n[0], k * n[1], k * (n[0] * x + n[1] * y) + half));
  for (const o of s.open || []) {   // what is left on the four sides of each opening
    const [x0, x1, y0, y1] = [o.x - o.w / 2, o.x + o.w / 2, o.y - o.h / 2, o.y + o.h / 2];
    left = left.flatMap((g) => { const mid = cutBy(cutBy(g, 1, 0, x1), -1, 0, -x0); return [cutBy(g, 1, 0, x0), cutBy(g, -1, 0, -x1), cutBy(mid, 0, 1, y0), cutBy(mid, 0, -1, -y1)]; }).filter((g) => areaOf(g) > 1);
  }
  return left.some((g) => areaOf(g) > 1);
}
/** The beam or slab whose depth the height z of the column is in: its underside counts, its top does not (the usual place of a joint). */
function floorAt(state, el, z) {
  for (const e of state.rc.elements) {
    const q = e.kind === 'beam' ? across(e, el) : e.kind === 'slab' && inSlab(e, el) ? { low: e.z - e.t, top: e.z } : null;
    if (q && z >= q.low - NEAR && z < q.top - NEAR) return e;
  }
  return null;
}

export function columnCuts(state, id, { len, rest = 'end', gap = 0 }) {
  const rc = state.rc, el = rc?.elements.find((x) => x.id === id); if (!el) throw new Error(t('rc.err.gone'));
  if (el.kind === 'beam') throw no('split-rc-beam'); if (el.kind !== 'column') throw no('none');
  if (el.bars === 'imported') throw no('split-rc-file');
  if (gap) throw no('split-rc-gap');
  if (rc.placed?.some((x) => x.host === id)) throw no('split-rc-hand');
  if ((el.lapPlan?.mode === 'at' && el.lapPlan.at?.length) || el.lapPlan?.free?.length) throw no('split-rc-laps');
  const E = everyCuts(el.z0, el.z1, { len, rest, least: LEAST });
  if (E.why) throw Object.assign(no(WHY_NOT[E.why], Object.fromEntries(Object.entries(E.vars).map(([k, v]) => [k, mm(v)]))), { long: E.why === 'long' });
  if (rc.elements.length + E.cuts.length > MAX_ELEMENTS) throw new Error(t('rc.err.too-many', { n: MAX_ELEMENTS }));
  const zs = E.cuts, stand = (state.corbels || []).filter((c) => c.host?.el === id);
  for (const z of zs) {
    const at = mm(z - el.z0), f = floorAt(state, el, z); if (f) throw no('split-rc-floor', { at, name: rcLabels(rc).get(f.id) || f.id });
    if (stand.some((c) => z > c.host.z - PAD_T - c.h + 0.5 && z < c.host.z - 0.5)) throw no('split-rc-corbel', { at });
  }
  // the pieces as they would be: what comes up into each of them from below, by what lays out the bars
  const made = columnPieces(el, zs).map((e, i) => ({ id: i ? id + '~' + i : id, phase: el.phase || 1, ...cleanOne(e) })), S = rc.settings || cleanSettings({});
  const ctx = ctxOf({ ...state, rc: { ...rc, elements: [...rc.elements.filter((x) => x !== el), ...made] } }, S);
  let lap = 0, need = 0;
  made.forEach((e, i) => {
    const over = i ? elementBars(made[i - 1], ctx).laps.find((l) => l.above) : null, up = i ? over?.provided || 0 : startersBelow(e, ctx)?.provided || 0, H = e.z1 - e.z0;
    if (i) { lap = Math.max(lap, up); if (over && over.req > up + 0.5) need = Math.max(need, over.req); }
    if (up + e.cover > H || (e.start > 0 && e.start > H - SHORT)) throw no('split-rc-lap', { len: mm(H), lap: mm(Math.max(up, e.start || 0)) });
  });
  return { lengths: E.lengths, zs, lap, need };
}

export function columnPreview(state, id, how) {
  const el = state.rc?.elements.find((x) => x.id === id), out = { id, rc: true, total: 0, lengths: [], rings: [], start: null, end: null, short: 0, lap: 0, need: 0, why: '', long: false };
  if (el?.kind === 'column') Object.assign(out, { total: el.z1 - el.z0, start: [el.x, el.y, el.z0], end: [el.x, el.y, el.z1] });
  try {
    const r = columnCuts(state, id, how), F = columnFrame(el), least = Math.min(...r.lengths);
    out.lengths = r.lengths; out.lap = r.lap; out.need = r.need; if (least < Math.max(el.w, el.d)) out.short = least;
    out.rings = r.zs.map((z) => cutRing([el.x, el.y, z], F.ex, F.ey, el.w, el.d));
  } catch (e) { out.why = e.message; out.long = !!e.long; }
  return out;
}
