/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-settle.js — what the record of a tank (tank-rec.js) leaves empty of its bottom, annular plates, their weld to the shell and its top angle, taken from the calculation (tank/calc.js) and nowhere else. No DOM.
 *
 *   asCalc(rec, { ts, base, legs, wind, quake }) → the record as tank/input.js reads it: a record without these parts goes as it is
 *   nearLegs(rec, profileOf) · ringLegs(P)      the angle at the top, and one lying as a stiffening ring does
 *   clausesOf(code) → { lap, butt, fig, joints }      the clauses and figures of API 650 the form names
 *   legsOf(P, up) → { a (upright leg), b (level leg), t } of an angle section, or null when it is no angle
 *   settle(K, rec, { D, ts, profileOf, wind, quake }) → { bottom { t, R }, ring { t, Ri, Ro }, foot { in, out }, up, legs, calc, again(wind, quake) → the same calculation for other loads, taken [[part, text]] }; what cannot be settled is said and stops the form
 *       and joint { bottom, ring }: their butt joints (tank-joint.js jointOf), null where there are none
 *       R: the radius of the bottom · up: how far a top angle at the side stands over the shell, room for its upper weld
 */
import { t as tr } from './i18n.js';
import { calcTank } from './tank/calc.js';
import { plateName, small, thick, pieceText, footText, noteText, rowText } from './tank/words.js';
import { leastFillet, filletFits, leastLap } from './tank/welds.js';
import { isApi, NEAR_TOP } from './tank/values.js';
import { jointOf, gapFault, ROOT } from './tank-joint.js';
import { mm } from './gen-kit.js';

/** Where API 650 speaks of the joints of a bottom, in the edition of the tank; without one, or with AWWA beside it, in the newest. */
export const clausesOf = (code) => (code === 'api650-10' ? { lap: '3.1.5.4', butt: '3.1.5.5', fig: '3-3B', joints: '3-1' } : { lap: '5.1.5.4', butt: '5.1.5.5', fig: '5.3b', joints: '5.1' });

export const legsOf = (P, up = true) => (P?.kind !== 'L' ? null : { a: up ? P.depth : P.width, b: up ? P.width : P.depth, t: P.t });
const down5 = (v) => Math.floor(v / 5 + 1e-9) * 5, up5 = (v) => Math.ceil(v / 5 - 1e-9) * 5, unstop = (s) => s.replace(/\.$/, '');

/** The angle nearest to what the standard asks for at the top: the one there, or a ring just under it. */
export function nearLegs(rec, profileOf) {
  if (rec.top) return legsOf(profileOf(rec.top.sec), rec.top.leg === 'up'); const high = rec.courses.reduce((a, c) => a + c.h, 0); return rec.rings?.at.some((z) => high - z <= NEAR_TOP) ? ringLegs(profileOf(rec.rings.sec)) : null;
}
/** A stiffening ring lies with its longer leg level. */
export const ringLegs = (P) => legsOf(P, (P?.depth ?? 0) <= (P?.width ?? 0));

export function asCalc(given, { ts = null, base = {}, legs = null, wind = null, quake = null } = {}) {
  let rec = given; if (rec.wind) { const { wind: _, ...rest } = rec; rec = wind ? { ...rest, wind } : rest; }   // the wind goes in as tank-wind.js hands it over, or not at all
  if (rec.quake) { const { quake: _, ...rest } = rec; rec = quake ? { ...rest, quake } : rest; }   // and the earthquake as tank-quake.js does
  if (rec.open) { const { open: _, ...rest } = rec; rec = rest; }   // the openings have sizes of their own (tank/openings.js)
  if (rec.roof) { const { roof: _, ...rest } = rec; rec = rest; }   // so has the steel of the roof (tank/roof.js)
  if (rec.chairs) { const { chairs: _, ...rest } = rec; rec = rest; }   // the anchors are calculated by themselves (tank/anchor.js)
  if (!rec.bottom && !rec.ring && !rec.top && !rec.rings && !rec.cover) return ts ? { ...rec, courses: rec.courses.map((c, i) => ({ ...c, t: ts[i] })) } : rec;
  const { bottom: B, ring: R, foot: F, top: T, rings, cover, ...rest } = rec, high = rec.courses.reduce((a, c) => a + c.h, 0), near = !T && rings?.at.some((z) => high - z <= NEAR_TOP), kind = B?.kind === 'lap' ? 'lap' : R ? 'edge' : B?.kind === 'disc' ? 'disc' : 'butt';   // on annular plates the edge of the bottom is lapped, however its own joints are
  return { ...rest, ...(ts ? { courses: rec.courses.map((c, i) => ({ ...c, t: ts[i] })) } : {}),
    ...(B ? { bottom: { kind, t: base.bt ?? B.t, ca: B.ca, out: base.R ?? null, mat: B.mat }, foot: { in: base.fin ?? F?.in ?? null, out: base.fout ?? F?.out ?? null } } : {}), ...(R ? { ring: { t: base.rt ?? R.t, ca: B?.ca ?? null, in: base.Ri ?? null, out: base.Ro ?? null, mat: R.mat } } : {}),
    ...(legs && (T || near) ? { top: { ...legs, at: 'side', up: T ? T.weld : 0 } } : {}), ...(cover ? { roof: { kind: cover } } : {}) };
}

export function settle(K, rec, { D, ts, profileOf, wind = null, quake = null }) {
  const B = rec.bottom, R = rec.ring, F = rec.foot || { in: null, out: null }, out = { bottom: null, ring: null, foot: null, joint: null, up: 0, legs: null, calc: null, taken: [] }, sys = rec.units, word = (k) => tr('gen.tank.base.' + k), take = (k, text) => out.taken.push([k, text]);
  if (isApi(rec.code) && rec.method === 'shop' && B && (R || B.kind === 'lap')) { K.say(rec.code === 'api650-10' ? 'tank-shop-lap' : 'tank-shop-lap-13', {}, true); return out; } if (B?.kind === 'lap' && !R) { K.say('tank-lap-ring', clausesOf(rec.code), true); return out; }
  if (R && !B) { K.say('tank-ring-alone', {}, true); return out; } if (R && B.kind === 'disc') { K.say('tank-ring-disc', {}, true); return out; }
  let J = []; if (B) {
    out.joint = { bottom: ['strip', 'butt'].includes(B.kind) ? jointOf(B, B.kind === 'strip' ? 'strip' : 'none', sys) : null, ring: R ? jointOf(B, R.back, sys) : null };
    J = [['bottom', out.joint.bottom], ['ring', out.joint.ring]].filter((j) => j[1]);
    if (B.groove === 'x' && J.some(([, j]) => j.back === 'strip')) { K.say('tank-x-strip', {}, true); return out; }
    if (J.some(([, j]) => j.usual)) K.say('tank-gap', { list: unstop(J.map(([k, j]) => `${word(k)}: ${unstop(small(j.gap, sys))}`).join('; ')) }); const least = sys === 'us' ? ROOT[1] * 25.4 : ROOT[0]; if (rec.code !== 'awwa-d100-21' && B.groove === 'square' && J.some(([, j]) => j.gap + 0.05 < Math.min(least, 6))) K.say('tank-square-gap', { d: mm(B.gap), min: mm(ROOT[0]), clause: clausesOf(rec.code).butt });
    if (J.some(([, j]) => j.back === 'none')) K.say('tank-two-sides');
  }
  const T = rec.top; out.legs = nearLegs(rec, profileOf); out.up = T ? T.weld : 0;
  const base = {}, ask = (w = wind, q = quake) => { if (rec.code === 'none') return null; const r = calcTank(asCalc(rec, { ts, base, legs: out.legs, wind: w, quake: q })); return r.ok ? r : null; };
  let res = ask();
  if (B) {
    const rIn = D / 2 - ts[0] / 2, rOut = D / 2 + ts[0] / 2, need = [];
    // thicknesses first: the weld and the widths hang on them
    base.bt = B.t ?? res?.bottom.plate ?? null; if (base.bt === null) { if (res?.bottom.noPlate) K.say('tank-base-plate', { part: word('bottom'), v: thick(res.bottom.need, sys) }, true); else need.push(word('bottom.t')); } else if (B.t === null) take('bottom.t', plateName(base.bt, sys));
    if (R) { base.rt = R.t ?? res?.ring.plate ?? null; if (base.rt === null) { if (res?.ring.noPlate) K.say('tank-base-plate', { part: word('ring'), v: thick(res.ring.need, sys) }, true); else need.push(word('ring.t')); } else if (R.t === null) take('ring.t', plateName(base.rt, sys)); }
    if (res) res = ask(); const size = res?.foot?.size ?? null, row = (p, ...ids) => res?.[p].rows.find((q) => ids.includes(q.id))?.need ?? null;
    for (const [k, id] of [['fout', 'out'], ['fin', 'in']]) { base[k] = F[id] ?? size; if (base[k] === null) need.push(word('foot.' + id)); else if (F[id] === null) take('foot.' + id, small(base[k], sys)); }
    if (R) {
      const inside = R.inside ?? row('ring', 'inside'), extra = rec.code === 'awwa-d100-21' ? base.fout ?? 0 : 0, beyond = R.outside ?? (row('ring', 'outside', 'beyond', 'face') === null ? null : row('ring', 'outside', 'beyond', 'face') + extra);
      if (inside === null) need.push(word('ring.inside')); else { base.R = R.inside === null ? down5(rIn - inside) : rIn - inside; base.Ri = base.R - B.lap; if (R.inside === null) take('ring.inside', mm(rIn - base.R) + ' mm'); }   // i18n-ignore: unit
      if (beyond === null) need.push(word('ring.outside')); else { base.Ro = R.outside === null ? up5(rOut + beyond) : rOut + beyond; if (R.outside === null) take('ring.outside', mm(base.Ro - rOut) + ' mm'); }   // i18n-ignore: unit
    } else { const face = row('bottom', 'face'), least = row('bottom', 'beyond'), b = B.beyond ?? face ?? (least === null || base.fout === null ? null : least + base.fout); if (b === null) need.push(word('bottom.beyond')); else { base.R = B.beyond === null ? up5(rOut + b) : rOut + b; if (B.beyond === null) take('bottom.beyond', mm(base.R - rOut) + ' mm'); } }   // i18n-ignore: unit
    if (need.length) { K.say(rec.code === 'none' ? 'tank-base-need' : 'tank-base-lack', { list: need.join('; ') }, true); return out; }
    const said = new Set(); for (const [k, j] of J) { const q = gapFault(j, k === 'ring' ? base.rt : base.bt, B.sw), v = q && q[0] + (q[1].left ?? ''); if (q && !said.has(v)) { said.add(v); K.say(q[0], { ...q[1], d: small(j.gap, sys), w: small(B.sw, sys), left: small(q[1].left ?? 0, sys) }); } }
    if (K.problems.some((p) => p.hard)) return out;
    const edge = (R ? base.Ro : base.R) - rOut; if (edge < base.fout + 2) { K.say('tank-edge', { d: mm(edge), w: mm(base.fout) }, true); return out; }
    if (R && base.Ri < 200) { K.say('tank-ring-wide', { r: mm(base.R) }, true); return out; } if (R && rIn - base.R < base.fin + base.bt + 5) { K.say('tank-ring-narrow', { d: mm(rIn - base.R) }, true); return out; }
    Object.assign(out, { bottom: { t: base.bt, R: base.R }, ring: R ? { t: base.rt, Ri: base.Ri, Ro: base.Ro } : null, foot: { in: base.fin, out: base.fout } }); res = ask();
  }
  out.calc = res; out.again = ask; if (out.taken.length) K.say('tank-base-taken', { list: unstop(out.taken.map(([k, v]) => `${word(k)}: ${unstop(v)}`).join('; ')) });
  if (res) judge(K, rec, res, { base, ts, legs: out.legs, profileOf });
  return out;
}

/** What the standard says against the pieces that are made. They are made as they were typed. */
function judge(K, rec, res, { base, ts, legs, profileOf }) {
  const sys = rec.units, say = (part, why) => { if (why) K.say('tank-piece', { part: tr('gen.tank.base.' + part), why: unstop(why) }); }, bad = (p) => p.status === 'short' || p.status === 'over' || p.status === 'groove';
  for (const [id, on] of [['bottom', rec.bottom], ['ring', rec.ring || (rec.bottom && res.ring.must)], ['top', rec.cover || rec.top]]) {
    if (!on) continue; const p = res[id]; if (bad(p)) say(id, pieceText(p, res, tr)); for (const r of p.rows) if (r.ok === false) say(id, rowText(r, res, tr)); for (const n of p.notes) if (n.hard) say(id, noteText(n, tr, sys, res.v.code));
  }
  if (rec.bottom && bad(res.foot)) say('foot', footText(res.foot, res, tr));
  if (rec.bottom?.kind === 'lap') { const l = leastLap(res.v, base.bt); if (rec.bottom.over + 0.05 < l.mm) say('over', tr('gen.tank.base.lap-short', { d: mm(rec.bottom.over), min: mm(l.mm) })); }
  if (rec.ring) { const thin = Math.min(base.bt, base.rt), l = leastLap(res.v, thin); if (rec.bottom.lap + 0.05 < l.mm) say('lap', tr('gen.tank.base.lap-short', { d: mm(rec.bottom.lap), min: mm(l.mm) })); }
  const weld = (part, w, a, b) => { const t = Math.min(a, b); if (!filletFits(res.v, t, w)) say(part, tr('gen.tank.base.fillet-short', { w: small(w, sys), min: thick(leastFillet(res.v, t).mm, sys) })); };
  if (rec.top && legs) weld('top', rec.top.weld, legs.t, ts[ts.length - 1]);
  if (rec.rings) { const p = profileOf(rec.rings.sec); if (p?.kind === 'L') weld('rings', rec.rings.weld, p.t, Math.max(...ts)); }
}
