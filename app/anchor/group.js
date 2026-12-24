/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols and limit state ids; the words are aisc.ls.*, aisc.why.*, aisc.as.* of the language files */
/**
 * anchor/group.js — a group of anchors in concrete under one set of factored forces, to ACI 318 chapter 17 (318-19 or 318-25). No DOM. N, mm, MPa.
 *
 *   anchorRows(R, inp) → { boxes, idx, h, runs, rods, ratios }     puts its rows in R (aisc/strength.js rowMaker) and gives what the sketch needs
 *   sizeRows(R, inp)                                                17.9 and 17.3: spacing, edges, depth, f'c, diameter; they hang on no force
 *   ready(inp) → q                                                  the input with its limits applied (tension.js, shear.js)
 *
 * inp  { ed '19'|'25', kind 'headed'|'hook'|'stud'|'post', d, hef, Ase, Abrg, eh, fya, fu, ductile,
 *        rods [{ x, y, N, v: [vx, vy] }]       pull (0 or more) and shear of each, on the concrete's own axes
 *        fc, lambda, cracked, supN, supV, edgeBar 0|1|2, redundant, edges { xp, xm, yp, ym }, ha, cover, wide (the head's width), below (what goes under hef)
 *        grout, stiff (welded to a stiff plate, 17.7.1.1 and 17.7.2.2.1), torqued, comp { z, ratio }, gone (shear not by the anchors: no shear rows)
 *        share (with gone: what each rod welded to the plate takes of a lug's shear, 17.11.1.1.3: its steel is checked with that and its pull together)
 *        seis { N: 'a'|'b'|'c'|'d', V: 'a'|'b'|'c', stretch } | null, barN, barV (rebar.js) | null
 *        post { cat, kc, cac, np, nsa, vsa, smin, camin, hmin } | null      by the maker's report only }
 *
 * A limit state that cannot be worked out is said with R.open(); none is left out in silence.
 */
import { S } from '../aisc/strength.js';
import { cite, fcMost, futaOf } from './code.js';
import { edgeFrom } from './area.js';
import { steelN, breakoutN, groupsN, pullout, blowouts } from './tension.js';
import { steelV, edgeRows } from './shear.js';
import { barsN, barsV } from './rebar.js';

const FEW = 1;   // N: less is no force
const mostOf = (l, f) => l.reduce((w, x) => (w === null || f(x) > f(w) ? x : w), null);   // w can be the anchor numbered 0

export function ready(i) {
  const post = i.kind === 'post' ? i.post || {} : null, futa = futaOf(i.fu, i.fya), lam = i.lambda || 1;
  return { ...i, post, fc: Math.min(i.fc, fcMost(!!post)), lambda: lam, lambdaN: post ? 0.8 * lam : lam, lambdaV: post ? 0.8 * lam : lam, a: { kind: i.kind, d: i.d, Ase: i.Ase, Abrg: i.Abrg, eh: i.eh, futa, ductile: i.ductile } };
}

export function sizeRows(R, i) {
  const q = ready(i), L = (id, eq, has, need, least, more = {}) => R.limit(id, 'anchors', cite(i.ed, eq), has, need, { unit: 'mm', least, ...more }), p = i.rods, post = q.post;
  if (i.d > 100.5) R.open('aciSize', 'anchors', cite(i.ed, '17.3.2'), 'aci-diameter');
  let s = Infinity; for (let a = 0; a < p.length; a++) for (let b = 0; b < a; b++) s = Math.min(s, Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y));
  const need = post ? post.smin || 6 * i.d : (i.torqued ? 6 : 4) * i.d; if (Number.isFinite(s)) L('aciSpace', '17.9.2', s, need, true, { inputs: [['d_a', i.d, 'mm']] });
  const e = Math.min(...Object.values(edgeFrom(p, i.edges)));
  if (Number.isFinite(e)) {
    if (post) { if (post.camin) L('aciEdge', '17.9.2', e, post.camin, true); else R.open('aciEdge', 'anchors', cite(i.ed, '17.9.2'), 'aci-report'); }
    else { L('aciEdge', '17.9.2', e - (i.wide || i.d) / 2, i.cover, true, { inputs: [['c_{a,min}', e, 'mm']] }); if (i.torqued) L('aciTorque', '17.9.2', e, 6 * i.d, true); }
  }
  if (post) { if (post.hmin) L('aciDepth', '17.9.4', i.ha, post.hmin, true); else R.open('aciDepth', 'anchors', cite(i.ed, '17.9.4'), 'aci-report'); L('aciDeepest', '17.9.4', i.hef, Math.max(2 / 3 * i.ha, i.ha - 100), false); }
  else if (Number.isFinite(i.ha)) L('aciDepth', '20.5.1.3', i.ha - i.hef - (i.below || 0), i.cover, true, { inputs: [['h_a', i.ha, 'mm'], ['h_{ef}', i.hef, 'mm']] });
}

export function anchorRows(R, inp) {
  const q = ready(inp), ed = q.ed, c = (s) => cite(ed, s), pull = q.rods.map((_, i) => i).filter((i) => q.rods[i].N > FEW), slide = q.rods.map((_, i) => i).filter((i) => Math.hypot(...q.rods[i].v) > FEW);
  const out = { boxes: [], idx: [], h: q.hef, runs: [], rods: q.rods }, ratio = {}, open = new Set(), sizes = !!(q.a.Ase || q.post?.nsa);
  const put = (id, place, s, need, more) => { const r = R.add(id, place, s, need, more); if (r.ratio !== null) ratio[id] = Math.max(ratio[id] || 0, r.ratio); else open.add(id); return r; };
  const not = (id, place, eq, why, vars) => { open.add(id); R.open(id, place, c(eq), why, vars); };
  if (q.post) for (const k of ['cat', 'np', 'nsa', 'vsa', 'cac']) if (!q.post[k] && !(k === 'cac' && (q.cracked || q.seis || q.supN))) { R.open('aciReport', 'anchors', c('17.5.1.1'), 'aci-report'); return out; }   // nothing of a maker's anchor is guessed

  if (pull.length) {
    const top = mostOf(pull, (i) => q.rods[i].N), N1 = q.rods[top].N, st = sizes ? steelN(q) : null;
    if (st) put('aciSteelN', 'anchors', st, N1, { note: 'worst-bolt' }); else not('aciSteelN', 'anchors', '17.6.1', 'aci-size');
    const groups = groupsN(q, pull).map((g) => { const s = breakoutN(q, g); return { g, s, r: s.load / (s.phi * s.Rn || 1e-9) }; }), w = mostOf(groups, (x) => x.r), nominal = [];   // [load, nominal strength] of the concrete's modes
    Object.assign(out, { boxes: groups.flatMap((x) => x.s.box.boxes), idx: w.g, h: w.s.box.h, groups: groups.map((x) => x.g) });
    if (q.barN) {
      const b = barsN(q, q.barN); if (b.why) not('aciBarN', 'concrete', '17.5.2.1', b.why);
      else { put('aciBarN', 'concrete', b.s, w.s.load, { note: 'aci-bar' }); for (const [id, has, least] of [['aciBarTop', b.above, b.needTop], ['aciBarLow', b.below, b.needLow]]) R.limit(id, 'concrete', c('17.5.2.1.1'), Math.max(0, has), least, { unit: 'mm', least: true }); R.limit('aciBarFar', 'concrete', c('17.5.2.1.1'), b.far, b.most, { unit: 'mm' }); if (b.big) not('aciBarN', 'concrete', '17.5.2.1', 'aci-bar-big'); }
      nominal.push([w.s.load, b.s ? b.s.Rn : 0]);
    } else { put('aciBreakN', 'concrete', w.s, w.s.load, { note: groups.length > 1 ? 'aci-worst-group' : null }); nominal.push([w.s.load, w.s.nominal]); }
    const p = pullout(q); if (p.why) not('aciPull', 'concrete', '17.6.3', p.why); else { put('aciPull', 'concrete', p, N1, { note: 'worst-bolt' }); nominal.push([N1, p.nominal]); }
    const bl = blowouts(q, pull).filter((x) => x.N > FEW), b = mostOf(bl, (x) => x.N / (x.s.phi * x.s.Rn)); if (b) { put('aciBlow', 'concrete', b.s, b.N, { note: 'aci-edge-' + b.edge }); nominal.push([b.N, b.s.nominal]); }
    if (q.seis) {
      const how = q.seis.N;
      if (!how) not('aciSeisN', 'anchors', '17.10.5.3', 'aci-seis');
      else if (how === 'a') {
        if (!q.a.ductile) not('aciSeisN', 'anchors', '17.10.5.3', 'aci-brittle');
        else if (st) {   // the steel yields first: its pull over 1.2 Nsa has to be more than the concrete's over its nominal strength
          const worst = mostOf(nominal, ([n, s]) => n / (s || 1e-9)); R.limit('aciSeisN', 'anchors', c('17.10.5.3'), worst[0] / (worst[1] || 1e-9), N1 / (1.2 * st.Rn), { inputs: [['1.2N_{sa}', 1.2 * st.Rn, 'N'], ['N_{cn}', worst[1], 'N']] });
          if (q.seis.stretch > 0) R.limit('aciStretch', 'anchors', c('17.10.5.3'), q.seis.stretch, 8 * q.a.d, { unit: 'mm', least: true }); else R.open('aciStretch', 'anchors', c('17.10.5.3'), 'aci-stretch');
          R.limit('aciFuFy', 'anchors', c('17.10.5.3'), inp.fu / inp.fya, 1.3, { least: true });
        }
      }
    }
  }
  if (slide.length && !inp.gone) {
    const top = mostOf(slide, (i) => Math.hypot(...q.rods[i].v)), V1 = Math.hypot(...q.rods[top].v), st = sizes ? steelV(q) : null;
    if (st) put('aciSteelV', 'anchors', st, V1, { note: 'worst-bolt' }); else not('aciSteelV', 'anchors', '17.7.1', 'aci-size');
    const er = edgeRows(q), w = mostOf(er, (x) => x.ratio); out.runs = er.map((x) => ({ edge: x.edge, run: x.s.run, c1: x.s.c1, at: x.s.at }));
    if (q.barV) {
      const b = barsV(q, q.barV, w ? w.s.c1 : 0), V = Math.hypot(q.rods.reduce((s, p) => s + p.v[0], 0), q.rods.reduce((s, p) => s + p.v[1], 0));
      if (b.why) not('aciBarV', 'concrete', '17.5.2.1', b.why); else { put('aciBarV', 'concrete', b.s, V, { note: 'aci-bar' }); R.limit('aciBarLong', 'concrete', c('17.5.2.1.2'), Math.max(0, b.have), b.need, { unit: 'mm', least: true }); if (b.big) not('aciBarV', 'concrete', '17.5.2.1', 'aci-bar-big'); }
    } else if (w) { put('aciBreakV', 'concrete', w.s, w.V, { note: (w.both ? 'aci-both-' : 'aci-edge-') + w.edge }); out.edge = w.edge; }
    const groups = groupsN(q, slide).map((g) => { const s = breakoutN(q, g, { by: 'v' }), V = Math.hypot(g.reduce((a, i) => a + q.rods[i].v[0], 0), g.reduce((a, i) => a + q.rods[i].v[1], 0)); return { s, V }; }), pw = mostOf(groups, (x) => x.V / (x.s.phi * x.s.Rn || 1e-9));
    put('aciPry', 'concrete', pw.s, pw.V);
    if (q.seis && !q.seis.V) not('aciSeisV', 'anchors', '17.10.6.3', 'aci-seis');
  }
  if (pull.length && slide.length && !inp.gone) {
    const Nc = ['aciBreakN', 'aciBarN', 'aciPull', 'aciBlow'], Vc = ['aciBreakV', 'aciBarV', 'aciPry'], of = (l) => Math.max(0, ...l.map((k) => ratio[k] || 0)), missing = [...open].some((k) => k !== 'aciSeisN' && k !== 'aciSeisV');
    if (missing) R.open('aciBoth', 'anchors', c('17.8'), 'aci-both');
    if (ed === '19') {
      const n = of([...Nc, 'aciSteelN']), v = of([...Vc, 'aciSteelV']), in2 = [['N_{ua}/\\phi N_n', n, ''], ['V_{ua}/\\phi V_n', v, '']];
      if (!missing) { if (Math.min(n, v) <= 0.2) R.limit('aciBoth', 'anchors', c('17.8.1'), Math.max(n, v), 1, { inputs: in2 }); else R.limit('aciBoth', 'anchors', c('17.8.3'), n + v, 1.2, { inputs: in2 }); }
    } else {
      const n = of(Nc), v = of(Vc), a = ratio.aciSteelN || 0, b = ratio.aciSteelV || 0;
      if (!missing) { R.limit('aciBoth', 'concrete', c('17.8.3'), n ** (5 / 3) + v ** (5 / 3), 1, { inputs: [['N_{ua}/\\phi N_{n,c}', n, ''], ['V_{ua}/\\phi V_{n,c}', v, '']] }); R.limit('aciBothS', 'anchors', c('17.8.4'), a * a + b * b, 1, { inputs: [['N_{ua}/\\phi N_{sa}', a, ''], ['V_{ua}/\\phi V_{sa}', b, '']] }); }
    }
  }
  if (pull.length && inp.gone && inp.share > FEW) {   // rods welded to a plate with a lug move with it (17.11.1.1.3): their steel alone, the concrete is the lug's
    const sv = sizes ? steelV(q) : null, hole = [...open].some((k) => k !== 'aciSeisN'); if (!sv) not('aciSteelV', 'anchors', '17.7.1', 'aci-size'); else put('aciSteelV', 'anchors', sv, inp.share, { note: 'aci-lug-share' });
    if (hole || !sv) R.open('aciBoth', 'anchors', c('17.8'), 'aci-both');
    else {
      const v = ratio.aciSteelV, n = ed === '19' ? Math.max(0, ...['aciBreakN', 'aciBarN', 'aciPull', 'aciBlow', 'aciSteelN'].map((k) => ratio[k] || 0)) : ratio.aciSteelN;
      if (ed !== '19') R.limit('aciBothS', 'anchors', c('17.8.4'), n * n + v * v, 1, { inputs: [['N_{ua}/\\phi N_{sa}', n, ''], ['V_{ua}/\\phi V_{sa}', v, '']] });
      else { const in2 = [['N_{ua}/\\phi N_n', n, ''], ['V_{ua}/\\phi V_n', v, '']]; if (Math.min(n, v) <= 0.2) R.limit('aciBoth', 'anchors', c('17.8.1'), Math.max(n, v), 1, { inputs: in2 }); else R.limit('aciBoth', 'anchors', c('17.8.3'), n + v, 1.2, { inputs: in2 }); }
    }
  }
  out.ratios = ratio; return out;
}
/** Two answers of the same limit states (the forces the other way round): the worse of each. */
export function worse(a, b) { const at = new Map(a.map((r) => [r.id + '|' + r.place + '|' + (r.why || ''), r])); for (const r of b) { const k = r.id + '|' + r.place + '|' + (r.why || ''), h = at.get(k); if (!h || (r.ratio ?? -1) > (h.ratio ?? -1)) at.set(k, r); } return [...at.values()]; }
export { S };
