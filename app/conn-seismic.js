/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-seismic.js — which prequalified connection of AISC 358-22 a moment connection says it is, its protected zone and its demand critical welds. No DOM. mm.
 *
 * The setting `preq` (moment) or `epreq` (end plate) only NAMES it: the pieces are made from the other settings as ever, and aisc/seismic.js checks them against the
 * limits and the design steps of that chapter. seismic-size.js sets the pieces by the rules when it is asked to.
 *
 *   seismicOf(c) → 'rbs' | 'wufw' | 'bfp' | '4e' | '4es' | '8es' | null
 *   CHAPTER      the chapter of AISC 358-22 of each
 *   zoneLength(c, bp) → how far the protected zone goes from the column's face along a beam of section bp, mm: 358-22 5.3.1(8), 6.4, 7.3.1(8), 8.3.1(8)
 *   withSeismic(c, ctx, made) → what the generator made, with `protect` [{ member, end, len, at }] (at: a point of the column's face) and `dc` on the demand critical welds
 *   zoneFaults(state, built) → [{ ref, text }] what is welded, bolted or drilled in a protected zone and is not the connection's own (AISC 341-22 D1.3)
 *   withoutSeismic(state)   the state as an older build can read it
 *   usesSeismic(c)     does it have a setting of this part: such a model is written as a newer file (model.js VERSION_MOMENT)
 */
import { add, sub, mul, dot, norm, toWorld } from './geom.js';
import { allParams, extendKind } from './conn-kinds.js';
import { columnFace, defineParams, num } from './connections.js';
import { slotReach } from './slot.js';
import { t } from './i18n.js';

const MOMENT = [null, 'rbs', 'wufw', 'bfp'], END = [null, '4e', '4es', '8es'];
export const CHAPTER = Object.freeze({ rbs: 5, '4e': 6, '4es': 6, '8es': 6, bfp: 7, wufw: 8 });
export function seismicOf(c) {
  if (c?.type === 'moment') { const n = c.params?.preq || 0, k = MOMENT[n] || null; return k && (k === 'bfp') === !(c.params?.flangeJoin === 1) ? k : null; }
  return c?.type === 'endplate' ? END[c.params?.epreq || 0] || null : null;
}

/** An end plate's stiffener: how high and how long it is (6.6-1), as built. */
export function plateStiffener(p) { const h = p.extTop; return { h, l: p.epsL || Math.ceil(h / Math.tan(Math.PI / 6) / 5) * 5 }; }

export function zoneLength(c, bp) {
  const p = allParams(c), k = seismicOf(c);
  if (k === 'rbs') return p.rbsA + p.rbsB;
  if (k === 'wufw') return bp.d;
  if (k === 'bfp') return p.gap + p.fpFirst + (Math.max(1, Math.round(p.fpRows)) - 1) * p.fpPitch + bp.d;
  if (k === '4e') return p.tp + Math.min(bp.d, 3 * bp.bf);
  return k ? p.tp + plateStiffener(p).l + Math.min(bp.d / 2, 3 * bp.bf) : 0;
}

/** Welds that are demand critical: 341-22 E3.6a with 358-22 5.5, 6.7, 7.4, 8.4 and 8.5: the groove welds of flanges, or of flange plates, and of the web. */
const critical = (c, w) => w.kind === 'cjp' && !w.stiff && (w.between.includes(c.beam) || (seismicOf(c) === 'bfp' && w.between.includes(c.column) && w.between.some((id) => /\.(top|bottom)$/.test(id))));

export function withSeismic(c, ctx, made) {
  if (!made.plates || !seismicOf(c)) return made;
  const B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), N = B.m[c.end], O = B.m[c.end === 'start' ? 'end' : 'start'], dir = norm(sub(O, N)), S = columnFace(C, norm([dir[0], dir[1], 0]));
  const len = zoneLength(c, B.profile), problems = [...made.problems];
  if (S.onWeb) problems.push(t('seis.warn.web'));
  if (Math.abs(dir[2]) > 1e-3) problems.push(t('seis.warn.slope'));
  return { ...made, problems: [...new Set(problems)], welds: made.welds.map((w) => (critical(c, w) ? { ...w, dc: true } : w)), protect: S.onWeb ? [] : [{ member: c.beam, end: c.end, len, at: add(N, mul(S.n, S.off)) }] };
}

/** The protected zones of a built part: [[x0, x1]] along it. */
export const zonesOf = (part) => Object.entries(part.protect || {}).map(([end, len]) => (end === 'start' ? [0, Math.min(len, part.length)] : [Math.max(0, part.length - len), part.length]));

export function zoneFaults(state, { parts }) {
  const out = [], beams = parts.filter((p) => p.protect); if (!beams.length) return out;
  for (const b of beams) for (const [end, len] of Object.entries(b.protect)) {
    const c = state.connections.find((q) => q.beam === b.id && q.end === end && seismicOf(q)); if (!c) continue;
    const inside = (x, r = 0) => (end === 'start' ? x - r < len - 0.5 : x + r > b.length - len + 0.5), names = new Set();
    for (const p of parts) {
      if (p.attachTo !== b.id || p.conn === c.id) continue;
      const w = p.profile.width / 2, h = p.profile.depth / 2, xs = [0, p.length].flatMap((x) => [-w, w].flatMap((u) => [-h, h].map((v) => dot(sub(toWorld(p.frame, x, u, v, p.voff || 0), b.frame.o), b.frame.x))));
      if (inside(end === 'start' ? Math.min(...xs) : Math.max(...xs))) names.add((p.name || p.role || '').trim() + (p.member ? ' ' + p.member : ''));
    }
    if (names.size) out.push({ ref: c.id, text: t('seis.warn.zone-part', { list: [...names].slice(0, 4).join(', '), len: num(len) }) });
    if (b.holes.some((q) => q.conn !== c.id && inside(q.x, q.d / 2 + slotReach(q)))) out.push({ ref: c.id, text: t('seis.warn.zone-hole', { len: num(len) }) });
    const m = state.members.find((q) => q.id === b.id);
    if (m?.studs) out.push({ ref: c.id, text: t('seis.warn.zone-studs', { len: num(len) }) });
  }
  return out;
}

defineParams({
  preq: { label: 'seis.param.preq', help: 'seis.help.preq', choices: [0, 1, 2, 3] }, epreq: { label: 'seis.param.preq', help: 'seis.help.preq', choices: [0, 1, 2, 3] },
});
const weldedOnly = new Set([1, 2]);
extendKind('moment', { params: { preq: 0 }, notFor: (k, n, x) => k === 'preq' && n > 0 && weldedOnly.has(n) !== (x?.c?.params?.flangeJoin === 1) });
extendKind('endplate', { params: { epreq: 0 } });

/** The settings a build before file version 13 does not know, by kind. */
const NEWER = { moment: ['preq', 'holeWay', 'wWeb', 'wwSize', 'tabH', 'tabSlope', 'barOff', 'wReinf', 'cwT', 'cwExt', 'cwWeld', 'rbsA', 'rbsB', 'rbsC', 'cstJoint', 'cstClipF', 'cstWeldF'], endplate: ['epreq', 'epsT', 'epsL', 'epsJoint', 'epsWeld', 'epReinf', 'pFlange', 'cstJoint', 'cstClipF', 'cstWeldF'] };
export const usesSeismic = (c) => !!c.design?.seis || (NEWER[c.type] || []).some((k) => c.params?.[k] !== undefined);
/** What a build before file version 13 gets (older-copy.js): { state, n } without those settings, radius cuts and check data; n how many connections, templates and beams had some. Null when none has. */
export function withoutSeismic(state) {
  let n = 0;
  const plain = (c) => { if (!usesSeismic(c)) return c; n++; const drop = new Set(NEWER[c.type] || []), { seis, ...design } = c.design || {}, { design: _d, ...rest } = c; return { ...rest, params: Object.fromEntries(Object.entries(c.params || {}).filter(([k]) => !drop.has(k))), ...(Object.keys(design).length ? { design } : {}) }; };
  const bare = (m) => { if (!m.cuts?.some((c) => c.kind === 'rbs')) return m; n++; return { ...m, cuts: m.cuts.filter((c) => c.kind !== 'rbs') }; };
  const out = { ...state, connections: state.connections.map(plain), members: state.members.map(bare), ...(state.connTemplates ? { connTemplates: state.connTemplates.map(plain) } : {}) };
  return n ? { state: out, n } : null;
}
