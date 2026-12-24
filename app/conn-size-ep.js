/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-size-ep.js — sizes for end plates that carry a moment and are not prequalified, worked out by trying them (conn-size.js trials): bolts, plate, welds, the plate's
 * stiffeners and the column's plates. A beam's on a column, a splice with end plates, a miter with plates. No DOM. Nothing is changed here.
 *
 *   sizesEnd(conn, res)      does the check's answer have a moment end plate to size
 *   sizeEnd(state, conn)     → { params, ok, left, open, why } as sizeSeismic (conn-size.js)
 *
 * What is there stays where it can: first the rows of bolts as they are, with the least change of size that holds. A haunch's web and flange get the thickness they need. Then other rows, never of a weaker kind: on a
 * column two rows inside, one row outside, with a stiffener, two rows outside; a splice one row inside or one more outside. A miter keeps its rows. The beam and the column are never changed.
 */
import { allParams } from './conn-kinds.js';
import { holeSizes as boltHole } from './aisc/bolts.js';
import { edgeMin } from './bolt-code.js';
import { seismicOf } from './conn-seismic.js';
import { trials, proposeColumn, family, ofColumn, pastGrip, PLATES, BOLTS, WELDS, up5, first } from './conn-size.js';

const NAMES = { endplate: { t: 'tp', w: 'weld' }, splice: { t: 'spT', w: 'spWeld' }, mitre: { t: 'tp', w: 'weld' } }, STRONGER = { A325: 'A490', '8.8': '10.9' };
const RANK = { f1: 0, f2: 1, f3: 1, e11: 2, e12: 2, e13: 2, e11s: 3, e13s: 3, e22s: 4 };
const plated = (conn) => conn.type === 'endplate' || (conn.type === 'splice' && conn.params?.spWay === 2) || (conn.type === 'mitre' && (conn.params?.plates ?? 1));

export const sizesEnd = (conn, res) => !!plated(conn) && !seismicOf(conn) && res.rows.some((q) => q.id === 'epPlate');

/** Rows of bolts for a plate on a column, for a bolt: [[kind, params] …], the weaker first. A splice's (c null): one row inside, or one more outside in the middle of what stands out. */
function layouts(p, b, c, g, hole) {
  const pf = up5(Math.max(g + (g <= 25.4 ? 12.7 : 19.05), hole / 2 + 22)), pb = up5(3 * g), de = up5(edgeMin(g, hole) + 2), W = Math.max(p.width || p.spWidth || 0, up5(b.bf)), lo = up5(Math.max(b.tw + 2 * (b.r || 0), c ? c.tw + 2 * (c.r || 0) : 0) + 2 * g), hi = Math.floor(Math.min(b.bf, W - 2 * edgeMin(g, hole)) / 5) * 5;
  if (lo > hi) return []; const gauge = Math.max(lo, Math.min(hi, (c ? p.gauge : p.spGauge) || lo)), clear = b.d - 2 * b.tf, tenth = (v) => Math.round(v * 10) / 10, base = { width: W, gauge, boltD: g, hole }, over = tenth(2 * pf + b.tf), out = [];
  if (!c) { const one = { boltD: g, hole, spWidth: W, spGauge: gauge, spPitch: tenth(clear - 2 * pf) }; return clear - 2 * pf >= 3 * g ? [['f1', { ...one, spExt: 0, spRows: 2 }], ['e11', { ...one, spExt: 2 * Math.max(pf, de), spRows: 4 }]] : []; }
  if (clear - 2 * pf - 2 * pb >= 3 * g) out.push(['f2', { ...base, rows: 4, pitch: pb, mid: tenth(clear - 2 * pf - 2 * pb), pFlange: 0, epsT: 0 }]);
  if (clear - 2 * pf >= 3 * g) for (const s of [0, 1]) out.push([s ? 'e11s' : 'e11', { ...base, rows: 4, pitch: over, mid: tenth(clear - 2 * pf), pFlange: 0, extTop: pf + de, extBottom: pf + de, epsT: s }]);
  if (clear - 2 * pf - 2 * pb >= 3 * g) out.push(['e22s', { ...base, rows: 8, pitch: pb, pFlange: over, mid: tenth(clear - 2 * pf - 2 * pb), extTop: pf + pb + de, extBottom: pf + pb + de, epsT: 1 }]);
  return out;
}

export function sizeEnd(state, conn) {
  const none = (why) => ({ params: {}, ok: false, left: [], why }), run = trials(state, conn), p0 = allParams(conn), F = family(p0), N = NAMES[conn.type], r0 = run({}); if (!r0 || !r0.rows.some((q) => q.id === 'epPlate')) return none('no-check');
  const why = r0.rows.find((q) => q.id === 'epPlate' && q.status === 'not-checked'), beam = r0.built.byId.get(conn.type === 'splice' ? conn.a : conn.beam)?.profile, col = r0.built.byId.get(conn.column)?.profile;
  const ofBolts = (q) => /^(epBolts|boltsTogether|boltShear|slip|slipTension|boltTension)$/.test(q.id), ofStiff = (q) => q.place === 'plate-stiffener' || /^stiff-/.test(q.place), ofWeld = (q) => /^weld/.test(q.id) && /^weld-/.test(q.place), member = (q) => /^(beam|haunch)/.test(q.place);
  const joint = (r) => r.fails.filter((q) => !ofColumn(q) && !member(q)), sum = (l) => l.reduce((s, q) => s + Math.min(q.ratio || 9, 9), 0), blind = (r) => r.rows.filter((q) => q.status === 'not-checked' && /^ep(Plate|ColFlange|Bolts)$/.test(q.id)).length;
  let best = null; const note = (x, r) => { const n = blind(r) * 1000 + Math.max(0, r.bad - r0.bad) * 100 + sum(joint(r)); if (!best || n < best.n - 1e-6) best = { x, r, n }; }, clean = (r) => r.bad <= r0.bad && !blind(r);

  /** A haunch that is pushed: the least thicknesses of its web and flange, from what they are up, that hold. */
  const haunch = () => {
    const over = (r, place) => r.fails.some((q) => q.place === place), out = {}; if (!(p0.haunchD > 0)) return out;
    for (const [k, place] of [['haunchTw', 'haunch-web'], ['haunchTf', 'haunch-flange']]) if (over(r0, place)) for (const v of PLATES[F].filter((v) => v > p0[k] + 0.05)) { const r = run({ ...out, [k]: v }); if (r && r.bad <= r0.bad && !over(r, place)) { out[k] = v; break; } }
    return out;
  }, hn = haunch();

  /** One arrangement and bolt: the plate, its stiffener and welds that hold, or null. */
  const fit = (x0) => {
    const tMin = p0[N.t], ts = PLATES[F].filter((v) => v >= Math.min(tMin, 12) - 0.1), welds = WELDS[F].filter((v) => v <= 16.1), st = x0.epsT > 0, tw = beam?.tw || 8;
    const at = (t, w, joint, more = {}) => ({ ...hn, ...x0, [N.t]: t, [N.w]: w, ...(joint ? { fJoint: 1, fBevel: p0.fBevel > 0 ? p0.fBevel : 45 } : {}), ...(st ? { epsT: Math.max(x0.epsT, first(PLATES[F], Math.max(tw, (x0.extTop || 0) / 13.5))) } : {}), ...more });
    let wMax = welds.at(-1); const cjp = conn.type === 'endplate' && !(p0.fJoint > 0), sw = st ? { epsWeld: WELDS[F].find((v) => v >= 8) ?? 8 } : {};
    let r = run(at(ts.at(-1), wMax, false, sw)); if (!r) return null;
    if (r.bad > r0.bad) for (const w of welds.slice(0, -1).reverse()) { const q = run(at(ts.at(-1), w, false, sw)); if (q && q.bad <= r0.bad) { wMax = w; r = q; break; } }   // so large a weld takes the room of a bolt beside it
    note(at(ts.at(-1), wMax, false, sw), r);
    if (r.fails.some(ofBolts) || !clean(r)) return null;                                             // larger bolts, or other rows
    let t = null; for (const v of ts) { const y = at(v, wMax, false, sw), q = run(y); if (!q) return null; note(y, q); if (clean(q) && !joint(q).some((f) => !ofWeld(f) && !ofStiff(f))) { t = v; break; } } if (t === null) return null;
    let more = sw; if (st) for (const w of WELDS[F]) { more = { epsWeld: w }; const q = run(at(t, wMax, false, more)); if (!q || !q.fails.some(ofStiff)) break; }
    for (const full of cjp ? [false, true] : [false]) for (const w of welds.filter((v) => v >= Math.min(p0[N.w], welds[0]) && v <= wMax)) { const y = at(t, w, full, more), q = run(y); if (!q) return null; note(y, q); if (clean(q) && !joint(q).length) return y; if (!q.fails.some(ofWeld)) return null; }
    return null;
  };
  const grades = [p0.grade, ...(STRONGER[p0.grade] ? [STRONGER[p0.grade]] : [])], list = BOLTS[F], more = (g) => list.filter((v) => v >= g - 0.05), hold = Math.max(p0.allowance || 0, pastGrip(p0.boltD));
  const bolt = (g, grade) => ({ grade, boltD: g, hole: Math.abs(g - p0.boltD) < 0.05 ? p0.hole : boltHole(g)[0], ...(p0.boltStd === 1 ? {} : { allowance: Math.max(p0.allowance || 0, pastGrip(g)) }), ...(p0.boltL > 0 ? { boltL: 0 } : {}) });
  // the column's flange first: where it is thin it pries the bolts, and larger ones would not mend it
  const big = { [N.t]: PLATES[F].filter((v) => v <= 32).at(-1) }, early = conn.column ? proposeColumn(state, conn, big).params : {};
  /** With the least plates in the column that hold: the settings, and what is over in all. */
  const finish = (x) => {
    const was = run(x, true); if (!conn.column || (!Object.keys(early).length && !was.fails.some(ofColumn))) return { x, n: sum(was.fails) };
    const own = Object.fromEntries(Object.entries(x).filter(([k]) => !(k in early))), y = { ...own, ...proposeColumn(state, conn, own).params }, q = run(y, true); return q.bad <= was.bad && sum(q.fails) <= sum(was.fails) + 1e-9 ? { x: y, n: sum(q.fails) } : { x, n: sum(was.fails) };
  };
  const found = []; const done = (y) => { if (y) found.push(finish(y)); return !!y && !found.at(-1).n; };
  const asIs = () => { if (why && /^ep-(rows|kind|pitch|no-inner|on-flange)$/.test(why.why)) return false; for (const grade of grades) for (const g of [p0.boltD, ...more(p0.boltD + 0.1)]) { const y = fit({ ...early, ...bolt(g, grade), ...(p0.epsT > 0 ? { epsT: p0.epsT } : {}) }); if (y) return done(y); } return false; };
  const other = () => {
    if (conn.type === 'mitre' || !beam || (conn.type === 'endplate' && (!col || p0.haunchD > 0))) return false;
    const now = r0.r.assume.map(([k]) => k).find((k) => /^ep-kind-/.test(k))?.slice(8), rank = now ? RANK[now] ?? -1 : -1;
    for (const kind of ['f1', 'f2', 'e11', 'e11s', 'e22s']) { if (RANK[kind] < rank) continue; let y = null; for (const grade of grades) for (const g of more(Math.min(p0.boltD, 20))) { const l = y ? null : layouts(p0, beam, conn.column ? col : null, g, bolt(g, grade).hole).find(([k]) => k === kind); if (l) y = fit({ ...early, ...l[1], ...bolt(g, grade) }); } if (done(y)) return true; }
    return false;
  };
  if (!asIs()) other(); found.sort((a, b) => a.n - b.n); const pick = (found[0] || (best && finish(best.x)))?.x; if (!pick) return none('no-check');
  const all = Object.fromEntries(Object.entries(pick).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v]));   // an inch size without the tail of its fraction
  const r = run(all, true), params = Object.fromEntries(Object.entries(all).filter(([k, v]) => p0[k] !== v));
  return { params, ok: !r.fails.length, left: r.fails, open: r.rows.filter((q) => q.id === 'boltFit'), why: null };
}
