/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-stiff.js — what a moment connection puts in its column: stiffeners between the flanges (one level or both, part or full length) and
 * doubler plates on the web. No DOM. mm. Used by end plates and flange plates (extendKind below) and by welded flanges (conn-moment.js).
 *
 * An end plate with only the stiffeners it always had is made by columnStiffeners (connections.js) as ever.
 *
 *   stiffen(c, p, C, S, levels, problems, ctx) → { plates, welds }
 *     S       the column face the beam bears on (columnFace)
 *     levels  [{ z, t, b, tag }] top and bottom, and the flange of a haunch: the middle height, thickness and width of what pushes on the column there
 *
 * cstAt: 0 both beam flanges, 1 the top one, 2 the bottom one, 3 the top one and the haunch's, 4 all three. 3 and 4 are of file version 16; without a haunch they are 0.
 *
 * Sizes checked, when the project is to AISC: 360-22 J10.8 (width of a stiffener with half the web at least a third of the flange or plate;
 * thickness at least half of it, and width / 16; at least half the column's depth long). Their strength is worked out in aisc/stiffeners.js.
 * cstJoint 1: complete penetration welds to the flanges. cstClipF: the clip along the flange when it is not the one along the web (AISC 341-22 has a limit for each).
 */
import { add, mul, dot, norm, frame } from './geom.js';
import { columnFace, stiffFull, maxStiffClip, buildEndPlate, num, plName, defineParams } from './connections.js';
import { extendKind, allParams, isBeamEnd } from './conn-kinds.js';
import { plateStiffeners, newerPlate } from './conn-epstiff.js';
import { turnedHaunch, turnsHaunch } from './conn-haunch.js';
import { withSeismic } from './conn-seismic.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const STIFF_MORE = { cstAt: 0, cstLen: 0, cstJoint: 0, cstClipF: 0, cstWeldF: 0, dblT: 0, dblSides: 1, dblExt: 0, dblJoint: 1, dblWeld: 6 };
/** Settings of the column's stiffeners and doublers that say nothing now. */
export const stiffHides = (p, k) => (['cstAt', 'cstLen', 'cstJoint', 'cstClipF', 'cstWeldF'].includes(k) && !p.cstSides) || (k === 'cstWeldF' && p.cstJoint === 1) || (k.startsWith('dbl') && k !== 'dblT' && !(p.dblT > 0));
const aisc = () => enMin(1, 1) < 0;

/** Which levels have stiffeners. */
const AT = [['top', 'bottom'], ['top'], ['bottom'], ['top', 'haunch'], ['top', 'bottom', 'haunch']];
const hasAt = (p, tag) => (AT[!(p.haunchD > 0) && p.cstAt > 2 ? 0 : p.cstAt || 0] || AT[0]).includes(tag);
/** The levels at which this connection, or another on the same column, has stiffeners: [z]. */
export function levelsFor(B, C, c, S) {
  const p = allParams(c), bp = B.profile, N = B.m[c.end], O = c.end === 'start' ? B.m.end : B.m.start, run = Math.hypot(O[0] - N[0], O[1] - N[1]), rise = run > 1 ? (O[2] - N[2]) / run : 0, tilt = Math.hypot(1, rise);
  if (c.type === 'endplate') { const cosA = run > 1 ? Math.max(0.1, dot([(O[0] - N[0]) / run, (O[1] - N[1]) / run, 0], S.n)) : 1, top = N[2] + B.voff * tilt + (S.off + p.tp) / cosA * rise + bp.d * tilt / 2, out = [{ z: top - bp.tf / 2, t: bp.tf, b: bp.bf, tag: 'top' }, { z: top - bp.d * tilt + bp.tf / 2, t: bp.tf, b: bp.bf, tag: 'bottom' }];
    if (p.haunchD > 0) { const l = p.haunchL > 0 ? p.haunchL : 2 * p.haunchD, thick = p.haunchTf * Math.hypot(1, rise + p.haunchD / l); out.push({ z: top - bp.d * tilt - p.haunchD + thick / 2, t: p.haunchTf, b: p.haunchBf > 0 ? p.haunchBf : bp.bf, tag: 'haunch' }); }   // its flange where it meets the plate
    return out; }
  const plated = !p.flangeJoin, T = plated ? p.fpT : bp.tf, b = plated ? p.fpW : bp.bf, h = plated ? bp.d / 2 + T / 2 : bp.d / 2 - T / 2, mid = N[2] + B.voff * tilt + S.off * rise;   // where each plate or flange meets the column
  return [{ z: mid + h * tilt, t: T, b, tag: 'top' }, { z: mid - h * tilt, t: T, b, tag: 'bottom' }];
}

/** The connections of beams at the column's web that stand where a doubler is, on a side it is on: their plates would be inside it. One that already stands on a plate as thick (pad) is right. */
function onWeb(c, C, sides, cu, a, b, T, ctx) {
  return (ctx.conns || []).filter((o) => {
    if (o.id === c.id || !isBeamEnd(o) || o.column !== c.column || Math.abs((allParams(o).pad || 0) - T) < 0.1) return false;
    const B = ctx.parts.get(o.beam); if (!B) return false;
    const N = B.m[o.end], O = B.m[o.end === 'start' ? 'end' : 'start'], way = [O[0] - N[0], O[1] - N[1], 0]; if (Math.hypot(...way) < 1) return false;
    const F = columnFace(C, norm(way)), z = N[2] + B.voff * B.frame.v[2], h = B.profile.depth / 2;
    return F.onWeb && sides.includes(Math.sign(dot(F.n, cu))) && z - h < b && z + h > a;
  }).map((o) => ({ id: o.id, pad: allParams(o).pad !== undefined }));
}

/** Two connections on one column that put plates at one place: said by both. used: the levels where this one has stiffeners. */
function twice(c, p, C, used, levels, say, ctx) {
  for (const o of ctx.conns || []) {
    if (o.id === c.id || !isBeamEnd(o) || o.column !== c.column || (o.type !== 'endplate' && o.type !== 'moment')) continue;
    const q = allParams(o), B = ctx.parts.get(o.beam); if (!B || !(q.cstSides || q.dblT > 0)) continue;
    const O = o.end === 'start' ? B.m.end : B.m.start, N = B.m[o.end], way = [O[0] - N[0], O[1] - N[1], 0]; if (Math.hypot(...way) < 1) continue;
    const F = columnFace(C, norm(way)); if (F.onWeb) continue;
    const theirs = levelsFor(B, C, o, F);
    if (p.cstSides && q.cstSides && used.some((a) => theirs.some((b) => hasAt(q, b.tag) && Math.abs(a.z - b.z) < (p.cstT + q.cstT) / 2 + 1))) say('stiff.warn.twice', { other: o.id });
    if (p.dblT > 0 && q.dblT > 0 && Math.min(levels[0].z, theirs[0].z) > Math.max(levels.at(-1).z, theirs.at(-1).z)) say('stiff.warn.doubler-twice', { other: o.id });
  }
}

export function stiffen(c, p, C, S, levels, problems, ctx = {}) {
  const out = { plates: [], welds: [] }, cp = C.profile, say = (k, v) => problems.push(t(k, v));
  if (!p.cstSides && !(p.dblT > 0)) return out;
  if (cp.kind !== 'I') { say('stiff.warn.column-i'); return out; }
  if (S.onWeb) { say('conn.warn.cst-web'); return out; }
  const fc = C.frame, cv = norm([fc.v[0], fc.v[1], 0]), cu = norm([fc.u[0], fc.u[1], 0]), ax = add(C.m.start, mul(cv, C.voff)), toBeam = Math.sign(dot(S.n, cv)) || 1;
  const L = cp.d - 2 * cp.tf, z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]), at = (x, u, z) => { const q = add(ax, add(mul(cv, x), mul(cu, u))); return [q[0], q[1], z]; };
  const tag = (q) => t('conn.cst.' + q.tag), used = levels.filter((q) => hasAt(p, q.tag)), ends = [levels[0], used.at(-1)?.tag === 'haunch' ? used.at(-1) : levels[1]];   // a doubler goes from the one to the other

  twice(c, p, C, used, levels, say, ctx);

  // the doubler: flat on the web, between its fillets
  const dbl = p.dblT > 0 ? (p.dblSides === 2 ? [1, -1] : [p.dblSides === 3 ? -1 : 1]) : [], flat = Math.floor((L - 2 * (cp.r || 0)) * 10 + 1e-6) / 10;
  let through = p.dblExt > 0, made = false;
  if (dbl.length) {
    const both = p.cstSides && used.includes(ends[0]) && used.includes(ends[1]) && !(p.cstLen > 0) && (p.cstSides >= 2 || (dbl.length === 1 && dbl[0] === 1));
    if (!through && !both) say('stiff.warn.doubler-ends');
    else if (flat < 40) say('stiff.warn.doubler-room');
    else {
      const [hi, lo] = ends, top = through ? hi.z + hi.t / 2 + p.dblExt : hi.z - p.cstT / 2, bot = through ? lo.z - lo.t / 2 - p.dblExt : lo.z + p.cstT / 2, a = Math.max(bot, z0), b = Math.min(top, z1);
      if (through && (a > bot + 0.1 || b < top - 0.1)) say('stiff.warn.doubler-cut');
      dbl.forEach((sg, i) => {
        const u = sg * (cp.tw + p.dblT) / 2, st = at(0, u, a), en = at(0, u, b), f = frame(st, en, 0), key = c.id + '.db' + (i + 1);
        out.plates.push({ key, role: t('stiff.role.doubler'), profileName: plName(p.dblT, flat), material: p.plateGrade || 'A36', start: st, end: en, rotation: Math.atan2(dot(cu, f.u) * -1, dot(cu, f.v)) * 180 / Math.PI, position: 'middle', attachTo: c.column });
        const W = { conn: c.id, between: [c.column, key] };
        if (p.dblJoint === 0) out.welds.push(through ? { ...W, kind: 'fillet', size: p.dblWeld, length: 2 * (b - a) + 2 * flat, ...whereAt('stiff.weld.doubler'), allRound: true }
          : { ...W, kind: 'fillet', size: p.dblWeld, length: 2 * (b - a), ...whereAt('stiff.weld.doubler-long') });   // its ends are welded to the stiffeners it stops at, below
        else {
          out.welds.push({ ...W, kind: 'cjp', size: 0, length: 2 * (b - a), ...whereAt('stiff.weld.doubler-side'), open: mul(cu, sg) });
          if (through) out.welds.push({ ...W, kind: 'fillet', size: p.dblWeld, length: 2 * flat, ...whereAt('stiff.weld.doubler-end') });
        }
      });
      made = true;
      for (const o of onWeb(c, C, dbl, cu, a, b, p.dblT, ctx)) say(o.pad ? 'stiff.warn.doubler-web-pad' : 'stiff.warn.doubler-web', { other: o.id });
      if (p.dblWeld > p.dblT + 1e-6) say('stiff.warn.dbl-weld', { weld: num(p.dblWeld), t: num(p.dblT) });
    }
  }
  if (!p.cstSides) return out;

  // the stiffeners: from the web, or from the face of a doubler that runs past them
  const sides = p.cstSides >= 2 ? [1, -1] : [1];
  const part = p.cstLen > 0 && p.cstLen < L - 1, Ls = part ? p.cstLen : L;
  if (p.cstLen > L + 1e-6) say('stiff.warn.long', { l: num(p.cstLen), clear: num(L) });
  if (p.cstWeld > p.cstT + 1e-6) say('conn.warn.cst-weld', { weld: num(p.cstWeld), t: num(p.cstT) });
  const told = new Set(), once = (k, v) => { if (!told.has(k)) { told.add(k); say(k, v); } };
  levels.forEach((q, li) => {
    if (!used.includes(q)) return;
    let z = q.z; if (z >= z0 - 1e-6 && z <= z1 + 1e-6) z = Math.min(Math.max(z, z0 + p.cstT / 2), z1 - p.cstT / 2);
    if (z - p.cstT / 2 < z0 - 1e-6 || z + p.cstT / 2 > z1 + 1e-6) { say('conn.warn.cst-off', { at: tag(q) }); return; }
    if (Math.abs(z - q.z) > 0.5) say('stiff.warn.moved', { at: tag(q), d: num(Math.abs(z - q.z)) });
    sides.forEach((sg, si) => {
      const over = through || !ends.includes(q), on = made && over && dbl.includes(sg) ? p.dblT : 0, full = Math.floor((stiffFull(cp) - on) * 10 + 1e-6) / 10;
      if (!(full > 1)) { once('conn.warn.cst-small'); return; }
      let w = p.cstWidth > 0 ? Math.floor(p.cstWidth * 10 + 1e-9) / 10 : full;
      if (w > full + 1e-6) { once('conn.warn.cst-width', { from: num(w), to: num(full) }); w = full; }
      const most = maxStiffClip(w, Ls); let k = p.cstClip;
      if (k > most + 1e-6) { once('conn.warn.cst-clip-max', { from: num(k), to: num(most) }); k = most; } else if (k > 0 && k < cp.r - 1e-6) { once('conn.warn.cst-clip-min', { from: num(k), to: num(Math.min(cp.r, most)), r: num(cp.r) }); k = Math.min(cp.r, most); }
      let kf = p.cstClipF > 0 ? p.cstClipF : k;   // along the flange
      if (kf > w / 2 + 1e-6) { once('conn.warn.cst-clip-max', { from: num(kf), to: num(w / 2) }); kf = w / 2; } else if (kf < Math.min(k, cp.r) - 1e-6) { once('conn.warn.cst-clip-min', { from: num(kf), to: num(Math.min(cp.r, w / 2)), r: num(cp.r) }); kf = Math.min(cp.r, w / 2); }
      if (!(k > 1e-6)) kf = 0;
      if (aisc()) {   // J10.8
        if (w + cp.tw / 2 < q.b / 3 - 0.05) once('stiff.warn.narrow', { w: num(w + cp.tw / 2), need: num(q.b / 3) });
        if (p.cstT < q.t / 2 - 0.05) once('stiff.warn.thin', { t: num(p.cstT), need: num(q.t / 2) }); if (p.cstT < w / 16 - 0.05) once('stiff.warn.slender', { t: num(p.cstT), need: num(w / 16) });
        if (part && Ls + cp.tf < cp.d / 2 - 0.05) once('stiff.warn.short', { l: num(Ls + cp.tf), need: num(cp.d / 2) });
      }
      // from the inside of the flange the beam pushes on, toward the other
      const um = sg * (cp.tw / 2 + on + w / 2), from = toBeam * L / 2, st = at(from, um, z), en = at(from - toBeam * Ls, um, z), f = frame(st, en, 0), hw = w / 2, web = dot(f.u, cu) * sg > 0 ? -1 : 1;   // which side of the plate's own y the web is on
      const loop = k > 1e-6 ? [[0, web * (hw - kf)], [k, web * hw], ...(part ? [[Ls, web * hw]] : [[Ls - k, web * hw], [Ls, web * (hw - kf)]]), [Ls, -web * hw], [0, -web * hw]] : null, key = c.id + '.cs' + (li * 2 + si + 1);
      out.plates.push({ key, role: t('conn.role.col-stiffener'), profileName: plName(p.cstT, w), material: p.plateGrade || 'A36', start: st, end: en, rotation: 0, position: 'middle', attachTo: c.column, ...(loop ? { outline: { pts: web < 0 ? loop : loop.reverse() } } : {}) });
      out.welds.push({ conn: c.id, kind: 'fillet', size: p.cstWeld, between: [on ? c.id + '.db' + (dbl.indexOf(sg) + 1) : c.column, key], length: 2 * (Ls - (part ? 1 : 2) * k), ...whereAt(on ? 'stiff.weld.to-doubler' : 'stiff.weld.to-web'), both: true },
        p.cstJoint === 1 ? { conn: c.id, kind: 'cjp', size: 0, between: [c.column, key], length: (part ? 1 : 2) * (w - kf), ...whereAt('stiff.weld.to-flange-cjp'), stiff: true }
          : { conn: c.id, kind: 'fillet', size: p.cstWeldF > 0 ? p.cstWeldF : p.cstWeld, between: [c.column, key], length: (part ? 2 : 4) * (w - kf), ...whereAt('stiff.weld.to-flange'), both: true });
      if (made && !over && dbl.includes(sg)) out.welds.push({ conn: c.id, kind: 'fillet', size: p.dblWeld, between: [c.id + '.db' + (dbl.indexOf(sg) + 1), key], length: flat, ...whereAt('stiff.weld.doubler-stiffener') });
    });
  });
  return out;
}

defineParams({
  cstAt: { label: 'stiff.param.at', help: 'stiff.help.at', choices: [0, 1, 2, 3, 4] }, cstLen: { label: 'stiff.param.len', help: 'stiff.help.len' },
  cstJoint: { label: 'stiff.param.joint', help: 'stiff.help.joint', choices: [0, 1] }, cstClipF: { label: 'stiff.param.clip-f', help: 'stiff.help.clip-f' }, cstWeldF: { label: 'stiff.param.weld-f', help: 'stiff.help.weld-f' },
  dblT: { label: 'stiff.param.dbl-t', help: 'stiff.help.dbl-t' }, dblSides: { label: 'stiff.param.dbl-sides', help: 'stiff.help.dbl-sides', choices: [1, 3, 2] },
  dblExt: { label: 'stiff.param.dbl-ext', help: 'stiff.help.dbl-ext' }, dblJoint: { label: 'stiff.param.dbl-joint', help: 'stiff.help.dbl-joint', choices: [0, 1] }, dblWeld: { label: 'stiff.param.dbl-weld' },
});
/** Stiffeners at a haunch's flange: file version 16. */
export const usesStiffHaunch = (c) => c.type === 'endplate' && c.params?.cstAt > 2;
/** Said when the column has stiffeners and none where the haunch pushes: true, and for who designs it. */
const noneAtHaunch = (c, S) => { const p = allParams(c); return p.cstSides && p.haunchD > 0 && !S.onWeb && !hasAt(p, 'haunch') ? { asides: [t('stiff.note.haunch', { where: t('stiff.param.at') })] } : {}; };
const newer = (c) => { const p = allParams(c); return p.cstAt > 0 || p.cstLen > 0 || p.dblT > 0 || p.cstJoint > 0 || p.cstClipF > 0 || p.cstWeldF > 0 || newerPlate(c) || turnsHaunch(c); };
/** A doubler on one side of the web is on the other side of it in a mirror: a column's section keeps its own axes there (transform.js). */
export const stiffMirrored = (c, { moved }) => { const p = allParams(c); return moved.has(c.column) && p.dblT > 0 && p.dblSides !== 2 && p.cstSides !== 1 ? { dblSides: p.dblSides === 3 ? 1 : 3 } : null; };
extendKind('endplate', {
  params: STIFF_MORE, hides: stiffHides, mirrored: stiffMirrored,
  methods: [{
    when: newer, scans: true,
    build(c, ctx) {
      const made = turnedHaunch(c, ctx) || buildEndPlate({ ...c, params: { ...allParams(c), cstSides: 0 } }, ctx); if (!made.plates) return made;
      const B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), O = c.end === 'start' ? B.m.end : B.m.start, N = B.m[c.end], S = columnFace(C, norm([O[0] - N[0], O[1] - N[1], 0])), problems = [...made.problems];
      const more = stiffen(c, allParams(c), C, S, levelsFor(B, C, c, S), problems, ctx), own = plateStiffeners(c, allParams(c), ctx);
      return withSeismic(c, ctx, { ...made, ...noneAtHaunch(c, S), plates: [...made.plates, ...own.plates, ...more.plates], welds: [...made.welds, ...own.welds, ...more.welds], problems: [...new Set([...problems, ...own.problems])] });
    },
  }, {
    when: (c) => allParams(c).cstSides > 0, scans: true,   // as before, and it looks for the same stiffeners of the beam on the other side
    build(c, ctx) {
      const made = buildEndPlate(c, ctx), B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column); if (!made.plates || C?.profile.kind !== 'I') return made;
      const O = c.end === 'start' ? B.m.end : B.m.start, N = B.m[c.end], S = columnFace(C, norm([O[0] - N[0], O[1] - N[1], 0])), problems = [...made.problems], levels = S.onWeb ? [] : levelsFor(B, C, c, S);
      twice(c, allParams(c), C, levels, levels, (k, v) => problems.push(t(k, v)), ctx);
      return { ...made, ...noneAtHaunch(c, S), problems };
    },
  }],
});
