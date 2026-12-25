/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-check.js — what is wrong, or was not checked, with what a footing has beside its bottom mat and its starters (foot-rec.js). No DOM. mm.
 *
 *   moreProblems(f) → [{ text, hard, aside }]     the footing by itself (rebar.js footingProblems adds them); hard: it cannot be built; aside: said on the screen and not counted on
 *                                                 the footing's drawing, which has to stay as it was
 *   lapStop(f, mat, plan) → [text key, values] | null       why the bars of a mat that are longer than the stock stay in one piece (foot-more.js matsOf, lapPlan)
 *   stockProblems(footings, stock) → [{ ref, text }]   bars longer than the stock bar that have no laps, or none of their own
 *   bandProblem(f, x, y) → text | null             a column beside the middle of the band of the short bars (foot-rows.js)
 *   rodProblems(seat, f, rods) → [text]           anchor rods (from the head's place, their size) in the pedestal a plate stands on
 *
 * ASTM bars are held against ACI 318-19 (the same clauses in 318-25): 10.6.1.1 steel, 25.7.2.1 tie spacing, 25.7.2.2 tie size, 25.7.2.3 bars between the
 * corners, 10.7.6.1.5 ties round anchor rods, 25.7.2.1 and 25.2.3 clear distances, 25.5.5.1 and 25.5.2.1 laps, 25.4.9.2 depth in the footing, Table 20.5.1.3.1 cover.
 * With H bars only the lap and the depth are worked out (EN 1992-1-1); the ties and the steel of the pedestal are said to be not checked.
 * The strength of a pedestal is not checked.
 */
import { BARS, footingBars, pastSide, hookLeg, cutLength } from './rebar.js';
import { usesMore, inFoot, concreteOf, mpaOf } from './foot-rec.js';
import { bandOf, rowsOf } from './foot-rows.js';
import { pedestal, matsOf, lapPlan, pedHeld, roundOf, lowInBends } from './foot-more.js';
import { barsWords } from './rc-ties.js';
import { t } from './i18n.js';

const r0 = (v) => String(Math.round(v)), r1 = (v) => String(Math.round(v * 10) / 10);
const least = (b) => (b.set === 'bs' ? Math.max(20, b.db) : Math.max(25.4, b.db));

export function lapStop(f, m, p) {
  if (!p.over || p.at) return null;
  if (!p.len) return ['foot.warn.lap-fc', { bar: m.b.name, conc: f.concrete }];
  return p.why === 'big' ? ['foot.warn.lap-big', { bar: m.b.name }] : ['foot.warn.lap-stock', { bar: m.b.name, stock: r0(f.lap.stock), lap: r0(p.len) }];
}

/** The strength of a concrete written so that everything reads it: 4500 psi, 28.5 MPa. */
const plainOf = ({ fc, said }) => (/psi/i.test(said) ? r1(fc / 0.00689476) + ' psi' : r1(fc) + ' MPa');

export function moreProblems(f) {
  if (!usesMore(f)) return [];
  const out = [], say = (key, v, hard = false, aside = false) => out.push(hard ? { hard, text: t(key, v) } : { text: t(key, v), ...(aside ? { aside } : {}) }), M = matsOf(f), c = f.mat.cover;
  if (f.upper) {
    const [bx, by, ux, uy] = M.map((m) => m.b);
    if (f.H - 2 * c <= bx.db + by.db + ux.db + uy.db + 25) say('foot.warn.upper-room', {}, true);
    for (const m of M.slice(2)) if (m.clear < least(m.b) - 1e-6) say('foot.warn.upper-clear', { bar: m.b.name, gap: r1(m.clear), min: r1(least(m.b)) });
  }
  const read = concreteOf(f.concrete), laps = mpaOf(f.concrete); if (read && Math.abs(read.fc - (laps || 0)) > 0.01 && (f.lap || f.peds?.length)) say('foot.warn.lap-figure', { conc: f.concrete, plain: plainOf(read) }, false, true);   // aside: the count of warnings on a sheet that is out stays
  if (f.lap) for (const m of M) {
    const p = lapPlan(f, m), why = lapStop(f, m, p); if (why) say(...why);
    if (!p.at) continue;
    if (p.why === 'fc') say('foot.warn.lap-unchecked', { bar: m.b.name, len: r0(p.len), conc: f.concrete });
    else if (p.len < p.req - 0.5) say('foot.warn.lap-short', { bar: m.b.name, len: r0(p.len), req: r0(p.req), clause: p.clause });
    if (!p.apart) say('foot.warn.lap-beside', { bar: m.b.name });
    if (m.clear - 2 * m.b.db < least(m.b) - 1e-6) say('foot.warn.lap-clear', { bar: m.b.name, gap: r1(m.clear - 2 * m.b.db), min: r1(least(m.b)) });
  }
  if (f.band) {
    const B = bandOf(f), m = B.why ? null : M[B.along === 'x' ? 0 : 1];
    if (B.why) say('foot.warn.band-' + B.why);
    else {
      if (m.clear < least(m.b) - 1e-6) say('foot.warn.band-clear', { bar: m.b.name, gap: r1(m.clear), min: r1(least(m.b)) });
      const R = rowsOf(f, B.along), half = Math.max(f.L, f.B) / 2, need = 0.0018 * f.H;   // 13.3.3.1 and 8.6.1.1: the bars outside are enough for the concrete there
      if (m.b.set !== 'bs') for (const [i, wide] of [[R.band.zone - 1, R.band.x0 + half], [R.band.zone + 1, half - R.band.x1]]) { const z = R.zones[i]; if (z && wide > 0 && z.n * m.b.area < need * wide - 0.5) { say('foot.warn.band-min', { bar: m.b.name, has: r0(z.n * m.b.area), req: r0(need * wide) }); break; } }
    }
  }
  const list = f.peds || [];
  list.forEach((p, i) => { const n = i + 1; pedProblems(f, p, (key, v, hard, aside) => say(key, { n, ...v }, hard, aside));
    for (let k = i + 1; k < list.length; k++) if (Math.abs(p.x - list[k].x) < (p.w + list[k].w) / 2 - 0.01 && Math.abs(p.y - list[k].y) < (p.d + list[k].d) / 2 - 0.01) say('foot.warn.ped-meet', { n, m: k + 1 }, true);
  });
  // starters left in the footing under a pedestal, which brings its own
  for (const s of [...(f.starters.on ? [{ x: 0, y: 0, ...f.starters }] : []), ...(f.more || [])]) list.forEach((p, i) => {
    if (Math.abs(s.x - p.x) < p.w / 2 && Math.abs(s.y - p.y) < p.d / 2) say('foot.warn.ped-starters', { n: i + 1 });
  });
  return out;
}

function pedProblems(f, p, say) {
  if (Math.abs(p.x) + p.w / 2 > f.L / 2 + 0.01 || Math.abs(p.y) + p.d / 2 > f.B / 2 + 0.01) return say('foot.warn.ped-out', {}, true);
  const q = BARS.get(p.ties.bar), b = BARS.get(p.long.bar), across = Math.min(p.w, p.d) - 2 * p.cover - 2 * q.db - 2 * b.db;
  if (across < 25 || p.h <= p.cover + 3 * q.db) return say('foot.warn.ped-room', {}, true);
  const G = pedestal(f, p), aci = G.code === 'aci';
  if (p.innerDropped) say('foot.warn.ped-inner-lost', { n2: p.innerDropped });
  const { fit, free, rings } = pedHeld(p, G), into = lowInBends(p, G);
  if (into > 0.5) say('foot.warn.ped-low-bend', { mm: r0(into) }, false, true);
  for (const s of ['w', 'd']) if (fit[s]) say('foot.warn.ped-fit-' + fit[s].why, { bar: q.name, which: barsWords({ [s]: fit[s].bad }), mm: r1(fit[s].mm) });
  for (const s of ['w', 'd']) if (rings[s]?.f) say('foot.warn.ped-hoop-' + rings[s].f.why, { bar: q.name, which: barsWords({ [s]: rings[s].f.bad.flatMap((n) => rings[s].of[n]) }), mm: r1(rings[s].f.mm) });
  // the bars
  const past = Math.max(...G.at.map(([x, y]) => pastSide(f, p.x + x, p.y + y, Math.abs(x) >= Math.abs(y) ? [x >= 0 ? 1 : -1, 0] : [0, y >= 0 ? 1 : -1]) + hookLeg(b) - b.db / 2));
  if (past > 1e-6) say('foot.warn.ped-hooks-out', { over: r1(past) }); else if (past + f.mat.cover > 1e-6) say('foot.warn.ped-hooks', { cover: r0(f.mat.cover) });
  if (!G.held) say('foot.warn.ped-fc', { conc: f.concrete });
  else if (G.deep < G.held.value - 0.5) say('foot.warn.ped-deep', { bar: b.name, has: r0(G.deep), req: r0(G.held.value), clause: G.held.clause });
  if (G.lap) {
    if (G.lap.noLap) say('foot.warn.lap-big', { bar: b.name });
    if (!G.lap.want) say('foot.warn.ped-lap-none', { conc: f.concrete });
    else if (G.lap.req === null) say('foot.warn.ped-lap-unchecked', { len: r0(G.lap.len) });
    else if (G.lap.len < G.lap.req - 0.5) say(G.lap.len < G.lap.want - 0.5 ? 'foot.warn.ped-lap-low' : 'foot.warn.ped-lap-short', { len: r0(G.lap.len), req: r0(G.lap.req), clause: G.lap.clause });
  }
  if (f.lap) { const long = cutLength('L', { A: G.top - p.cover - G.stand, B: hookLeg(b) }, b); if (!G.lap && long > f.lap.stock) say('foot.warn.ped-stock', { len: r0(long), stock: r0(f.lap.stock) }); }
  // two rounds of ties: one over the other, each with its crossties under it (foot-more.js pedestalBars)
  const rounds = [...G.zs.low, ...G.zs.main, ...G.zs.top], pitch = Math.min(Infinity, ...rounds.slice(1).map((z, i) => z - rounds[i])), high = (roundOf(p, G) + (p.ties.inner?.k === 'hoops' ? 1 : 0)) * q.db;   // a closed tie goes up by its own diameter from one hook to the other
  if (pitch < high - 0.05) say('foot.warn.ped-ties-in', { has: r1(pitch), min: r1(high) }); else if (aci && pitch - q.db < 25) say('foot.warn.ped-ties-close', { gap: r0(pitch - q.db) });
  if (!aci) return say('foot.warn.ped-ec', {});
  const rho = G.As / G.Ag * 100, most = Math.min(16 * b.db, 48 * q.db, p.w, p.d), size = b.db <= 32.3 ? 9.5 : 12.7, cover = q.db <= 16.1 ? 40 : 50, clear = Math.max(40, 1.5 * b.db), zs = G.zs.main, gaps = [...zs, ...G.zs.top].map((z, i, l) => (i ? z - l[i - 1] : 0)), widest = Math.max(0, ...gaps);
  if (rho < 1 - 1e-6) say('foot.warn.ped-steel', { has: rho.toFixed(2), n2: G.n }); else if (rho > 8) say('foot.warn.ped-steel-most', { has: rho.toFixed(1) });
  if (G.clear < clear - 0.05) say('foot.warn.ped-clear', { gap: r1(G.clear), min: r1(clear) });
  if (p.cover < cover - 0.05) say('foot.warn.ped-cover', { has: r0(p.cover), min: r0(cover) });
  if (Math.max(widest, p.ties.low ? p.ties.s : 0) > most + 0.05) say('foot.warn.ped-tie-s', { has: r0(Math.max(widest, p.ties.low ? p.ties.s : 0)), max: r0(most) });
  if (q.db < size - 0.05) say('foot.warn.ped-tie-size', { bar: q.name, long: b.name });
  if ((free.w.length || free.d.length) && p.ties.cross) say('foot.warn.ped-free', { which: barsWords(free) });
  else if (free.w.length || free.d.length) say('foot.warn.ped-cross', { gap: r0(Math.max(p.long.nw > 2 ? G.gapW : 0, p.long.nd > 2 ? G.gapD : 0)) });
}

/** A bar longer than what is sold is said and left as it is: with no laps set any of them, with laps those that are not a mat's (moreProblems has said those, and a pedestal's in one piece). */
export function stockProblems(footings, stock) {
  const out = [];
  for (const { f, bars } of footings) {
    const most = f.lap ? f.lap.stock : stock, own = (g) => f.lap && (/^[bu][xy]$/.test(g.key) || (g.key === 'pl' && g.role === t('rebar.role.ped-bars')));
    const long = (bars || footingBars(f)).filter((g) => g.length > most + 0.5 && !own(g)); if (!long.length) continue;
    const g = long.reduce((a, b) => (b.length > a.length ? b : a));
    out.push({ ref: f.id, text: t(f.lap ? 'foot.warn.stock-other' : 'foot.warn.stock', { len: r0(g.length), role: g.role, stock: r0(most) }) });
  }
  return out;
}

/** The column of a base plate that does not stand over the middle of the band of the short bars. */
export function bandProblem(f, X, Y) {
  const B = f.band ? bandOf(f) : null; if (!B || B.why) return null;
  const off = Math.abs(inFoot(f, X, Y)[B.along === 'y' ? 0 : 1] - B.at); return off > 25 ? t('foot.warn.band-off', { d: r0(off) }) : null;
}

export function rodProblems(seat, f, rods) {
  if (!seat.ped || !rods.length) return [];
  const p = seat.ped, G = pedestal(f, p), n = seat.i + 1, out = [], places = rods.map((r) => { const [x, y] = inFoot(f, r.x, r.y); return [Math.abs(x - p.x) + r.d / 2, Math.abs(y - p.y) + r.d / 2]; });
  const off = places.filter(([x, y]) => x > G.cage[0] + 0.05 || y > G.cage[1] + 0.05).length;
  if (off) out.push(t('foot.warn.rod-cage', { n: off, ped: n }));
  if (G.code !== 'aci') out.push(t('foot.warn.rod-ties-ec', { ped: n }));
  else {
    const near = [...G.zs.main, ...G.zs.top].filter((z) => z >= G.top - 125 - 0.05).length, need = G.q.db >= 12.6 ? 2 : 3;
    if (G.q.db < 9.4 || near < need) out.push(t('foot.warn.rod-ties', { ped: n, has: near, need, bar: G.q.name }));
  }
  return out;
}
