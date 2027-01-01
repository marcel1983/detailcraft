/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-file.js — the NC file of any part, by the choices of a machine (nc-machine.js), or why it has none. No DOM. Millimeters.
 * What nc1.js writes alone goes through it unchanged, byte for byte; the rest gets its outlines from nc-shape.js (rectangular tubes with slots, access
 * holes, slanted ends, bevels), nc-tube.js (round tubes, unrolled) or nc-section.js (cold-formed), all by the DSTV NC format, 7th edition, July 1998.
 *
 *   ncFile(part, info, opt) → { text, has } or { why }       info as writeNc1's
 *       has: { unrolled, seam, openings, slots, access, skew, bevels, bends, section, cold, moved } what is in the file that the plain ones do not have
 *            and  left: ['bevels' | 'bends' | 'cones' | 'rolled' | 'shallow']: what the part has and the file does not say as a shape
 *   ncWhy(part, opt) → the reason, or null
 *   flatDxf(part, mark) → { data, kind: 'plate' | 'tube' } the flat shape at full size, or null when it has none
 */
import { t } from './i18n.js';
import { missesSteel, isBent } from './profiles.js';
import { ncRefusal, writeNc1 } from './nc1.js';
import { steelRefusal } from './on-steel.js';
import { straight } from './curve.js';
import { slotsOf } from './part-cuts.js';
import { copeIn } from './cope.js';
import { shapeOf } from './nc-shape.js';
import { unrolled, needsUnroll } from './nc-tube.js';
import { sectionFile } from './nc-section.js';
import { NC_DEFAULTS } from './nc-machine.js';
import { plateDxf } from './cutfile.js';
import { crossedOutline } from './nc-crossed.js';

const pad = (v, d = 2) => (Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toFixed(d).padStart(12);
const deg = (v) => String(Math.round(v * 10) / 10);

/** The bend lines of a bent plate (p. 18): two points on the flat plate, the angle (+ toward the face seen, Z) and the inside radius. */
const bendRows = (part, x0) => part.bends.bends.map((b) => '  ' + [b.at - x0, 0, b.at - x0, part.profile.b, b.angle, b.r].map((v) => pad(v)).join(''));
/** The bevels of the ends as text: 50 letters, plain. */
function bevelNotes(part) {
  return ['start', 'end'].filter((e) => part.endBevels?.[e]).map((e) => { const g = part.endBevels[e]; return t(g.angle ? 'nc1.bevel' : 'nc1.bevel.none', { end: t('nc1.end.' + e), angle: deg(g.angle || 0), way: t(g.double ? 'nc1.bevel.double' : g.up ? 'nc1.bevel.up' : 'nc1.bevel.out') }); });
}

/** The web's own bevel (a web welded to its column): only in words, it is not on the contours. */
const webNotes = (part) => ['start', 'end'].filter((e) => part.endBevels?.[e]?.web).map((e) => { const g = part.endBevels[e]; return t(g.angle ? 'nc1.bevel.web' : 'nc1.bevel.web-wps', { end: t('nc1.end.' + e), angle: deg(g.angle || 0), side: t(g.web < 0 ? 'nc1.side.near' : 'nc1.side.far') }); });

export function ncFile(part0, info, opt = NC_DEFAULTS) {
  const k = part0.profile.kind, base = ncRefusal(part0), cuts = slotsOf(part0), cold = isBent(part0.profile), left = [];
  if (part0.bought) return { why: base };
  if (cold && (part0.holes || []).some((h) => missesSteel(part0.profile, h))) return { why: t('nc.refusal.hole-face', { profile: part0.profileName }) };
  const off = (part0.holes || []).some((h) => missesSteel(part0.profile, h, !!part0.outline)) ? null : steelRefusal(part0);   // a hole on a face it does not have, or wholly past it, is told by that name (nc1.js)
  if (off && k !== 'CHS') return { why: off };   // before the cuts are looked at: a hole in a cope is off the steel whatever the machine cuts
  if ((cold || k === 'PL') && (part0.cuts || []).some((c) => c.kind === 'cope')) return { why: t('nc.why.cope', { profile: part0.profileName }) };   // it would be left out of the file
  if (cold && cuts.length) return { why: t('nc.why.cold-cuts', { profile: part0.profileName }) };   // its file has a section and two end planes, no outline of a wall
  if (cold && !opt.sections) return { why: t('nc.why.sections-off', { profile: part0.profileName }) };
  if (!cold && base && ncRefusal({ ...part0, cuts: [], endCuts: null, ...(k === 'CHS' ? { holes: [] } : {}) })) return { why: base };   // not for its cuts
  if (k === 'CHS' && (part0.holes || []).some((h) => missesSteel(part0.profile, h))) return { why: t('nc.refusal.hole-face', { profile: part0.profileName }) };
  const bevels = opt.bevels && !!part0.endBevels, round = k === 'CHS' && (needsUnroll(part0) || opt.round || bevels);
  if (base && !cold && !opt.cuts) return { why: t('nc.why.cuts-off', { profile: part0.profileName }) };
  const part = straight(part0), more = {}, has = {};
  if (part.rolled && (cuts.length || Object.values(part.endCuts || {}).some((c) => c?.saddle))) return { why: t('nc.why.rolled-cuts', { profile: part0.profileName }) };

  let S = null;
  if (cold) { S = sectionFile(part); if (part.rolled) more.face = (q) => t(q.side > 0 ? 'nc1.roll.face-out' : 'nc1.roll.face-in', { face: q.axis === 'weak' ? 'v' : 'u' }); if (part.rolled) more.roll = [t(part.rolled.side > 0 ? 'nc1.roll.out' : 'nc1.roll.in', { face: part.rolled.axis === 'weak' ? 'v' : 'u' })]; }
  else if (round) S = unrolled(part, { bevels });
  else if (base || bevels) S = shapeOf(part, { bevels, move: !!base });
  if (S?.why) return S;
  if (off) return { why: off };   // a round tube: nc-tube.js says more of a hole past its side, where it is that
  if (S) {
    Object.assign(more, S.code ? { code: S.code, nums: S.nums } : {}, { contours: S.contours, length: S.length, blocks: [...(S.blocks || [])], notes: [] });
    if (S.holes) more.holes = S.holes;
    if (!round) more.skew = S.skew;
    if (round) {
      more.sign = { H: S.around, flat: 1, L: S.length, at: [0.5, 0.25, 0.75, 0.4, 0.6] };
      more.notes.push(t('nc1.unrolled', { deg: S.seam }));
      if (part.rolled) { const s = part.rolled.side; more.face = (q) => t('nc1.roll.y', { y: Math.round(q.axis === 'weak' ? S.yAt(q.side, 0) : S.yAt(0, q.side)) }); more.roll = [t('nc1.roll.at', { y: Math.round(part.rolled.axis === 'weak' ? S.yAt(s, 0) : S.yAt(0, s)) })]; }
      has.unrolled = true; has.seam = S.seam; has.openings = S.openings;
    }
    if (cold) {
      const c = part.endCuts || {}, lean = (e) => Math.abs(c[e]?.ku || 0) * part.profile.width + Math.abs(c[e]?.kv || 0) * part.profile.depth, h = part.profile.depth;
      more.front = [[[c.start ? lean('start') : 0, 0], [S.length - (c.end ? lean('end') : 0), 0], [S.length - (c.end ? lean('end') : 0), h], [c.start ? lean('start') : 0, h]]];
      more.sign = { H: h, L: S.length, flat: part.profile.t + (part.profile.ri || 0) }; has.section = true;
    }
    if (part.endCuts) has.skew = Object.values(part.endCuts).some((c) => c && !c.saddle);
    if (part.endCuts && Object.values(part.endCuts).some((c) => c?.saddle)) has.saddle = true;
    if (Math.abs(S.length - part.length) > 0.05) has.shorter = part.length - S.length;
    if (cuts.some((c) => c.kind === 'access')) has.access = cuts.filter((c) => c.kind === 'access').length;
    if (cuts.some((c) => c.kind === 'rbs')) has.rbs = new Set(cuts.filter((c) => c.kind === 'rbs').map((c) => c.end)).size;
    if (cuts.some((c) => c.kind !== 'access' && c.kind !== 'rbs')) has.slots = cuts.filter((c) => c.kind !== 'access' && c.kind !== 'rbs').length;
    if (base && !S.bevels) more.notes.push(...bevelNotes(part));   // a file that was not there before says it at least in words
    more.notes.push(...webNotes(part));
  }
  if (part.endBevels) { if (S?.bevels) has.bevels = S.bevels; if (!S?.bevels || ['start', 'end'].some((e) => part.endBevels[e] && (!(part.endBevels[e].angle > 0) || part.endCuts?.[e] || part.endBevels[e].web))) left.push('bevels'); }
  if (part.bends) { if (opt.bends) { (more.blocks ||= []).push({ type: 'KA', lines: bendRows(part, S?.x0 || 0) }); has.bends = part.bends.bends.length; } else left.push('bends'); }
  if (part.shell) left.push('formed');
  if ((part.holes || []).some((h) => h.cone)) left.push('cones');
  if (part.rolled) left.push('rolled');
  if ((part.cuts || []).some((c) => c.kind === 'cope' && Math.max(c.depth, copeIn(c)) < (k === 'RHS' ? part.profile.t : part.profile.tf || 0))) left.push('shallow');   // it takes part of the flange's thickness only
  const x0 = S?.x0 || 0, slide = (l) => (l || []).map((o) => ({ ...o, pts: o.pts.map(([x, y]) => [x - x0, y]) }));
  const own = x0 && !S.holes ? { ...part, holes: part.holes.map((h) => ({ ...h, x: h.x - x0 })) } : part;
  const text = writeNc1(S || more.blocks ? own : part0, { ...info, bends: !!opt.bends, sign: opt.sign, ...(opt.ink !== 'KO' ? { ink: opt.ink } : {}), outlines: slide(info.outlines), under: slide(info.under), ...(S || more.blocks ? { more } : {}) });
  if (crossedOutline(text, k !== 'PL')) return { why: t('nc.why.crossed', { profile: part0.profileName }) };
  return { text, has: { ...has, left } };
}
export const ncWhy = (part, opt) => ncFile(part, { order: '-', mark: '-', count: 1 }, opt).why || null;

export function flatDxf(part0, mark = '') {
  if (part0.bought || steelRefusal(part0)) return null;
  if (part0.profile.kind === 'PL') return { data: plateDxf(part0, mark), kind: 'plate' };
  if (part0.profile.kind !== 'CHS') return null;
  const part = straight(part0), S = part.rolled && slotsOf(part).length ? { why: 1 } : unrolled(part, {});
  if (S.why) return null;
  const half = S.around / 2, low = (l) => l.map(([x, y, ...q]) => [x, y - half, ...q]);
  return { kind: 'tube', data: plateDxf({ profile: { kind: 'PL', b: S.around, t: part.profile.t }, length: S.length, endCuts: null, outline: { pts: low(S.contours[0].pts), inner: S.contours[0].inner.map(low) },
    holes: S.holes.map(([, x, y, d, run]) => ({ x: x + (run || 0) / 2, y: y - half, d, ...(run ? { slot: { run, a: 0 } } : {}) })) }, mark) };
}
