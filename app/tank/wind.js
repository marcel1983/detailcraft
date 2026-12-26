/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/wind.js — the wind on a tank: the pressure from the speed that was given, the ring or angle at the top of an open tank, whether the shell keeps its shape or needs rings lower down and where, overturning empty and
 * with its liquid, sliding, and the pull on each anchor. API 650, 13th ed. 5.2.1 k, 5.9.5, 5.9.6, 5.11, 5.12 (no 5.9.7 in it), 10th ed. 3.9.6, 3.9.7, 3.11, 3.12; AWWA D100-21 3.1.6, 3.5.2, 3.5.3, 3.8. The speed is
 * a load that somebody gives: with none, or with one of another standard, nothing is worked out. Drag on a roof, pressure inside, earthquake, the anchors themselves and their chairs are not in it. No DOM, no language.
 *
 *   windOf(v, S, D, { level, bottom, ring }) → null when no wind was given, or
 *     { given (as read), why: [{ code, vars }] }      it cannot be used: nothing was worked out
 *     { given, why: [], V (km/h or mph), P: { shell, roof, ring }, steps, notes, top, shell, rings, over, slide, anchors, fails: [{ part, code, vars, ref }], open: [the entries of "Not checked" that stay] }
 *       top     { need (mm³), has, by 'angle' | 'ring' | null, ok, z, picks: [{ at 'edge' | 'ring', name | null, long 'up' | 'level' | null: how its longer leg stands there }] }, only of an open tank
 *       shell   { most (H1, mm), sum (of the transposed heights; AWWA D100: the height there is), part (of the rings there are, the first that measures too much: { a, b, most }), wide: [mm by course], t, need: are rings asked for, ok, at: [heights proposed, mm], picks }
 *       plan    { top: name | null, leg 'up' | 'level' | null: where its first leg goes, when it has to stand another way than the one there, long, rings: { at, sec } | null, lacks } | null: what to put in the tank so that top and rings hold; lacks: for something of it there is no angle or no place
 *       rings   [{ z, need, has, ok, h1, near }] the rings there are, below the one at the top
 *       over    { rows: [{ id, left, right, ok }] (N m), ok, W, M... }        slide { F, W, most, ok, deep (mm of liquid that hold it) }        slideRef, anchorRef: their clauses        anchors { n, need, apart, U, each, few } or null: none asked for
 *   v.wind, as tank-wind.js hands it over: { kind, v, unit, by, doc, imp, exp, kzt, rise, plate, frame, bare, n, rings { at, a, b, t, mat } | null, top { a, b, t, mat, up, leg 'up' | 'level' (its first leg) } | null, angles: [{ name, a (shorter leg), b, t, kg, first (the leg its name has first; none said: the longer) }] }
 */
import { IN, FT, PSI, isApi, findSteel, apiOf, steelId, gradeOf, OPEN_ANGLE, CURB, NEAR_TOP } from './values.js';
import { RANGE } from './input.js';
import { leastFillet } from './welds.js';
import { KINDS, KIND_OF, UNITS, WIND, WREF, ASCE10, KZ, CF } from './wind-values.js';
import { ringZ, edgeZ, pick, BRACE } from './section.js';
import { weights, holdDown, anchorsOf } from './stability.js';
import { fig } from './formulas.js';

export const WIND_RANGE = Object.freeze({ v: [1, 500], imp: [0.5, 1.5], kzt: [1, 3], rise: [10, 30000], kg: [0, 5e6], n: [3, 200] });
export const WIND_EXP = ['C', 'D'], WIND_BARE = ['no', 'yes'];
/** From the edge of the shell to the upper face of the ring that is proposed for an open tank: detail b of the figure of API 650. And how close to the top a ring still is the one at the top. */
export const UNDER_EDGE = 25;
const LOW = 90, HIGH = 400, MOST_RINGS = 6;   // km/h: outside of this the unit is asked about
const psf = 47.88025898033584;   // N/m² in a psf

/** The least yield strength known of a steel, MPa or psi: the lower one of the table and of what was typed. */
export function yieldLow(name, v) {
  const f = apiOf(findSteel(name, v.code), v.code) ?? (isApi(v.code) ? null : findSteel(name)?.api), own = v.steels.find((s) => steelId(s.name) === steelId(name)), g = f || own ? null : gradeOf(name, v.code), i = v.units === 'us' ? 1 : 0, l = [f ? Math.min(...(f.fyBy ? f.fyBy.map((q) => q[2][i]) : [f.fy[i]])) : null, own && (i ? own.fy / PSI : own.fy), g?.fy[i]].filter((x) => x !== null && x !== undefined); return l.length ? Math.min(...l) : null;
}

/** What has to be known before the pressure can be: [{ code, vars }]. */
function lacks(w, v) {
  const out = [], no = (code, vars = {}) => out.push({ code, vars }), bad = (x, [lo, hi]) => x !== null && !(typeof x === 'number' && x >= lo && x <= hi);
  if (!KINDS[v.code].includes(w.kind)) { no('kind', { kind: w.kind, code: v.code, was: KIND_OF[w.kind] ?? null }); return out; }
  if (w.v === null) no('speed'); if (!UNITS[w.unit]) no('unit'); if (w.kind === 'asce05' && w.imp === null) no('imp');
  if ([['v', 'v'], ['imp', 'imp'], ['kzt', 'kzt'], ['rise', 'rise'], ['plate', 'kg'], ['frame', 'kg'], ['n', 'n']].some(([k, r]) => bad(w[k] ?? null, WIND_RANGE[r]))) no('range');
  return out;
}

/** The width of a roof at y over its foot, seen from the side: a cone, or for a roof that carries itself the dome of the same height, which is wider and stands for both; higher than half its diameter, half an ellipse, which holds dome and cone. */
const roofWidth = (D, h, dome) => { const R = (D * D / 4 + h * h) / (2 * h); return (y) => (dome ? (h > D / 2 ? D * Math.sqrt(Math.max(0, 1 - (y / h) ** 2)) : 2 * Math.sqrt(Math.max(0, R * R - (R - h + y) ** 2))) : D * (1 - y / h)); };
/** Area and height of the centroid of a width between two heights. */
function areaOf(width, y0, y1, n = 400) { let A = 0, M = 0; const d = (y1 - y0) / n; for (let i = 0; i < n; i++) { const y = y0 + (i + 0.5) * d, a = width(y) * d; A += a; M += a * y; } return { A, y: A ? M / A : 0 }; }
const lineOf = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]); return T.at(-1)[1]; };

export function windOf(v, S, D, { level, bottom, ring }) {
  const w = v.wind; if (!w) return null; const why = lacks(w, v), T = S.courses.map((c) => c.typed ?? c.plate); if (!why.length && T.some((t) => t === null)) why.push({ code: 'plates', vars: {} }); if (why.length) return { given: w, why };
  const api = isApi(v.code), now = v.code === 'api650-13', K = WIND[v.code], R = WREF[v.code], us = v.units === 'us', i = us ? 1 : 0, L = us ? FT : 1000, Th = us ? IN : 1, notes = [], steps = [], fails = [], open = [];
  const say = (code, vars = {}, ref = null) => notes.push({ code, vars, ref }), fail = (part, code, vars = {}, ref = null) => fails.push({ part, code, vars, ref }), step = (id, f, n, val, u, ref) => { steps.push({ id, f, n, v: val, u, ref }); return val; };
  const high = level.high, d = D / L, H = high / L, roof = v.roof, uP = us ? 'psf' : 'kPa', uV = us ? 'mph' : v.code === 'awwa-d100-21' ? 'm/s' : 'km/h', uZ = us ? 'in³' : 'cm³', cube = us ? IN ** 3 : 1000;   // i18n-ignore: units

  // ---- the speed, in the unit of the formulas, and the pressures ----
  const kmh = w.v * UNITS[w.unit], base = kmh / (us ? UNITS.mph : v.code === 'awwa-d100-21' ? UNITS.ms : 1); if (kmh < LOW || kmh > HIGH) say(kmh < LOW ? 'slow' : 'fast', { v: w.v, unit: w.unit });
  const V = w.kind === 'asce05' ? base * Math.sqrt(w.imp) : w.kind === 'asce10' ? base * ASCE10 : base; step('V', w.kind === 'asce05' ? 'V = v sqrt(I)' : w.kind === 'asce10' ? 'V = 0.78 v' : 'V = v', w.kind === 'asce05' ? `${fig(base)} sqrt(${fig(w.imp)})` : w.kind === 'asce10' ? `0.78 × ${fig(base)}` : fig(base), V, uV, R.speed);   // i18n-ignore: formulas
  const P = { shell: 0, roof: 0, ring: 0 }, ratio = api ? (V / K.V0[i]) ** 2 : 1, zones = [], f2 = (x) => fig(Math.round(x * 100) / 100), si = (p) => p * (us ? psf : 1000);   // N/m²
  if (api) {
    const of = (id, sym, pair, ref) => step(id, `${sym} = ${pair[i]} (V / ${K.V0[i]})²`, `${pair[i]} × (${f2(V)} / ${K.V0[i]})²`, pair[i] * ratio, uP, ref); P.shell = of('PWS', now ? 'PWS' : 'p', K.shell, R.press);
    if (now && roof === 'self') P.roof = of('PWR', 'PWR', K.roof, R.press); if (now && roof === 'supported') say('cone', {}, R.roofed);
    if (now) { const q = of('Pwv', 'Pwv', K.ring, R.Z); P.ring = step('Pwd', `Pwd = Pwv + ${K.drag[i]}`, `${f2(q)} + ${K.drag[i]}`, q + K.drag[i], uP, R.Z); }
  } else {
    // zones of table 2: the pressure of each at the middle of its strip of shell, never under its least
    const kzt = w.kzt ?? 1, ex = w.exp === 'D' ? 2 : 1, kzAt = (z) => lineOf(KZ.map((q) => [q[0], q[ex]]), z / FT), cut = [0, ...KZ.map((q) => q[0] * FT)], qz = (Kz) => K.service * K.q[i] * Kz * kzt * V * V, parts = (from, to) => cut.map((a, k) => [Math.max(a, from), Math.min(cut[k + 1] ?? Infinity, to)]).filter(([a, b]) => b > a + 1e-6);
    const Q = parts(0, high).map(([a, b]) => ({ a, b, A: D * (b - a), z: (a + b) / 2 })); for (const q of Q) q.q = qz(kzAt(q.z)); const mean = Q.reduce((s, q) => s + q.q * q.A, 0) / Q.reduce((s, q) => s + q.A, 0), small = D / FT * Math.sqrt(us ? mean : mean / psf) <= CF.limit, Cf = lineOf(small ? CF.under : CF.over, high / D);
    const pw = (q, C) => Math.max(q * K.G * C, K.floor[i] * C); for (const q of Q) q.p = pw(q.q, Cf); step('Cf', 'Cf (H / D)', `H / D = ${f2(high / D)}`, Cf, '', R.roofed);   // i18n-ignore: formulas
    for (const q of Q) { const Kz = kzAt(q.z), low = q.q * K.G * Cf < K.floor[i] * Cf; step('pw', low ? `pw = ${K.floor[i]} Cf` : `pw = 0.6 × ${K.q[i]} Kz Kzt Kd V² G Cf`, low ? `${K.floor[i]} × ${f2(Cf)}` : `0.6 × ${K.q[i]} × ${f2(Kz)} × ${f2(kzt)} × 1 × ${f2(V)}² × 0.85 × ${f2(Cf)}`, q.p, us ? 'psf' : 'N/m²', R.press); steps.at(-1).zone = [q.a, q.b]; zones.push(q); }   // i18n-ignore: formulas
    say('expo-' + (w.exp === 'D' ? 'D' : 'C'), {}, R.expo); if (kzt === 1) say('kzt', {}, R.expo); say('rigid', {}, R.press);
    zones.roof = (h) => { const wide = roofWidth(D, h, roof === 'self'); return parts(high, high + h).map(([a, b]) => { const g = areaOf((z) => wide(z - high), a, b); return { a, b, A: g.A, z: g.y, p: pw(qz(kzAt(g.y)), K.roofCf) }; }); };
  }
  /** Its average between two heights (AWWA D100, Paw). */
  const paw = (a, b) => { let s = 0; for (const q of zones) s += q.p * Math.max(0, Math.min(q.b, b) - Math.max(q.a, a)); return s / (b - a); };
  if (!w.by) say('nobody');

  // ---- the plates for its stability ----
  const bare = !api || w.bare === 'yes', CA = S.courses.map((c) => c.CA ?? v.liquid.ca), ts = T.map((t, k) => t - (bare ? CA[k] : 0)), z0 = []; let up = 0; for (const c of S.courses) { z0.push(up); up += c.h; } if (ts.some((t) => t < 0.5)) return { given: w, why: [{ code: 'thin', vars: {} }] };
  if (api && Math.max(...CA) > 0) say(bare ? 'bare' : 'nominal', {}, R.bare);
  const at = (z) => { const k = z0.findIndex((a, j) => z <= a + S.courses[j].h + 1e-6); return k < 0 ? z0.length - 1 : k; }, seams = z0.slice(1);
  const mats = [...new Set(S.courses.map((c) => c.mat))], strange = new Set(), fyOf = (list) => { let y = us ? 30000 : 210; for (const m of list) { const q = yieldLow(m, v); if (q === null) { strange.add(m); return null; } y = Math.min(y, us ? Math.round(q) : q); } return y; };
  const band = (z, mid) => { const t = ts[at(z)]; if (!api) return Math.min(K.band * t, K.root * Math.sqrt(D / 2 * t)); return mid ? K.strip[i] * Math.sqrt(d * t / Th) * Th : K.band * t; }, ringHas = (q, z, mid) => ringZ(q, ts[at(z)], Math.min(band(z, mid), high - z), Math.min(band(z, mid), z)), edgeHas = (q) => edgeZ(q, ts.at(-1), band(high, false), q.up ?? 0, (K.upright ?? Infinity) * q.t);
  /** Asked of a ring that holds the height h (mm): mm³, or null when a steel is not known. ref: where the formula is. */
  const zNeed = (h, own, ref, sym, [a, b]) => {
    if (now) { const Fy = fyOf([...mats, ...(own ? [own] : [])]); if (Fy === null) return null; const dd = Math.min(d, sym === 'H2' ? (us ? 200 : 61) : Infinity), val = K.Z[i] * (h / L) * dd * dd / (0.5 * Fy) * P.ring / K.ref[i]; return { mm3: val * cube, f: `Z = ${K.Z[i]} ${sym} D² / (0.5 Fy) × Pwd / ${K.ref[i]}`, n: `${K.Z[i]} × ${f2(h / L)} × ${f2(dd)}² / (0.5 × ${Fy}) × ${f2(P.ring)} / ${K.ref[i]}`, v: val, ref }; }
    if (api) { const val = K.Z[i] * d * d * (h / L) * ratio; return { mm3: val * cube, f: us ? `Z = 0.0001 D² ${sym} (V / 100)²` : `Z = D² ${sym} / 17 × (V / 160)²`, n: us ? `0.0001 × ${f2(d)}² × ${f2(h / L)} × (${f2(V)} / 100)²` : `${f2(d)}² × ${f2(h / L)} / 17 × (${f2(V)} / 160)²`, v: val, ref }; }
    const p = paw(a, b), val = K.Z[i] * (h / L) * d * d * p; return { mm3: us ? val * cube : val, f: us ? `S = 0.0001 ${sym} D² Paw / 18` : `S = 0.06713 ${sym} D² Paw / 1000`, n: us ? `0.0001 × ${f2(h / L)} × ${f2(d)}² × ${f2(p)} / 18` : `0.06713 × ${f2(h / L)} × ${f2(d)}² × ${f2(p)} / 1000`, v: us ? val : val / 1000, ref };
  };
  const told = (id, q, vars = {}) => { step(id, q.f, q.n, q.v, uZ, q.ref); Object.assign(steps.at(-1), vars); }, angles = w.angles || [], listed = (...z) => (z.some((x) => high - x <= NEAR_TOP) ? angles.filter((q) => [q.a, q.b].every((x) => x >= RANGE.leg[0] && x <= RANGE.leg[1]) && q.t >= RANGE.t[0] && q.t <= RANGE.t[1]) : angles), leg = OPEN_ANGLE[v.code] ? [us ? OPEN_ANGLE[v.code][0][1] * IN : OPEN_ANGLE[v.code][0][0], us ? OPEN_ANGLE[v.code][1][1] * IN : OPEN_ANGLE[v.code][1][0]].map((x, k) => Math.min(x, OPEN_ANGLE[v.code][k][1] * IN)) : null;

  // ---- the ring or angle at the top of an open tank ----
  const G = w.rings, E = w.top, sec = G && { a: G.a, b: G.b, t: G.t }, lack = [], held = (e) => ({ top: e?.name ?? null, leg: e && e.leg !== standsOf(E) && e.long ? e.leg : null, long: e?.long ?? null }), lie = G ? [...G.at].sort((a, b) => b - a) : [], out = { given: w, why: [], V, uV, P, steps, notes, fails, open, slideRef: R.slide, anchorRef: R.uplift, top: null, shell: null, plan: null, rings: [], over: null, slide: null, anchors: null }; let topRing = null;
  if (roof === 'open') {
    const q = zNeed(high, E?.mat ?? G?.mat ?? null, R.Z, now || api ? 'H2' : 'H', [0, high]); if (!q) { out.top = { need: null, has: null, by: null, ok: null, picks: [] }; open.push('wind-top'); } else {
      // the steel of the ring counts too: asked again for the piece that is there
      const own = E ? zNeed(high, E.mat, R.Z, now || api ? 'H2' : 'H', [0, high]) : null, inTop = lie.length > 0 && lie[0] >= z0.at(-1), under = us ? K.girder[1] * IN : K.girder[0], first = inTop && high + (E?.up ?? 0) - lie[0] <= under + 0.05 ? lie[0] : null, rq = first !== null ? zNeed(high, G.mat, R.Z, now || api ? 'H2' : 'H', [0, high]) : null, eh = E && own ? edgeHas(E) : null, rh = rq ? ringHas(sec, first, false) : null;
      const useRing = first !== null && (eh === null || (eh < own.mm3 && (rh ?? 0) > eh)) ; const need = useRing ? rq : E ? own : q, has = useRing ? rh : eh; if (useRing) topRing = first;
      if (need) told('Ztop', need); out.top = { need: need?.mm3 ?? null, has, by: useRing ? 'ring' : E ? 'angle' : null, z: useRing ? first : E ? high : null, ok: need ? has !== null && has >= need.mm3 : null, picks: [] }; if (!need) open.push('wind-top');
      const edge = edgePick(listed(high), E, v, T.at(-1), (a) => edgeHas(a), q.mm3, leg), low = high - (us ? IN : UNDER_EDGE), rneed = zNeed(high, G?.mat ?? null, R.Z, 'H2', [0, high])?.mm3 ?? Infinity, ringPick = pick(listed(low), (a) => ringHas(a, low, false), rneed, leg); out.top.picks = [{ at: 'edge', name: edge?.name ?? null, long: edge?.long ?? null }, { at: 'ring', name: ringPick?.name ?? null, z: low }]; if (!edge && !ringPick) say('no-angle', {}, R.Z);
      if (need && !out.top.ok) { if (E && !useRing) lack.push(held(edge)); else lack.push({ z: first ?? low, mm3: rneed, mid: false }); if (inTop && first === null) say('ring-low', { H: high - lie[0], far: under }, R.girder); } else if (need && out.top.by === 'angle' && rings16(E)) lack.push(held(edge));   // it has enough, but its level leg needs supports
      if (need && !out.top.ok) fail('top', has === null ? 'top-none' : 'top-short', { need: need.mm3, has }, R.Z);
      if (out.top.by === 'angle' && K.upright && E.a > K.upright * E.t + 0.05) say('leg-16', { b: E.a, t: E.t }, R.upright);
      const far = CURB[v.code] && (us ? CURB[v.code].far[1] * IN : CURB[v.code].far[0]); if (useRing && far && high - first > far + 0.05) { const c = CURB[v.code][T.at(-1) <= 3 / 16 * IN + 0.3 ? 'thin' : 'thick'], s = [Math.min(c[0][0], c[0][1] * IN), Math.min(c[1][0], c[1][1] * IN)]; if (!E || Math.min(E.a, E.b) + 0.005 < s[0] || E.t + 0.005 < s[1]) { fail('top', 'curb', { leg: us ? c[0][1] * IN : c[0][0], t: us ? c[1][1] * IN : c[1][0], far }, R.curb); lack.push(E ? held(edgePick(listed(high), E, v, T.at(-1), () => 1, 0, s)) : { curb: true, top: null }); } }   // with no angle at the edge the form has none to change: said, not put
    }
  } else if (roof === null) open.push('wind-top');
  const brace = (part, q) => { if (q && q.b > BRACE * q.t + 0.05) fail(part, 'brace', { b: q.b, t: q.t }, R.brace); }; if (roof === 'open' && out.top?.by === 'angle') brace('top', E);

  // ---- does the shell keep its shape between its top and its bottom, and where do rings go ----
  const thin = K.thinnest === false ? ts.at(-1) : Math.min(...ts), wide = S.courses.map((c, k) => c.h * (thin / ts[k]) ** 2.5), sum = wide.reduce((a, b) => a + b, 0), high0 = (a, b) => { let s = 0; S.courses.forEach((c, k) => { s += Math.max(0, Math.min(b, z0[k] + c.h) - Math.max(a, z0[k])) * wide[k] / c.h; }); return s; };
  let holds, most = null, partOf = () => null; const sh = { t: thin, wide, sum };
  if (api) {
    const c = K.H1[i] * thin / Th * Math.sqrt((thin / Th / d) ** 3), val = now ? c * K.ref[i] / P.ring : c / ratio; most = val * L; step('H1', now ? `H1 = ${K.H1[i]} t sqrt((t / D)³) × ${K.ref[i]} / Pwd` : `H1 = ${K.H1[i]} t sqrt((t / D)³) × (${K.V0[i]} / V)²`, now ? `${K.H1[i]} × ${fig(thin / Th)} sqrt((${fig(thin / Th)} / ${f2(d)})³) × ${K.ref[i]} / ${f2(P.ring)}` : `${K.H1[i]} × ${fig(thin / Th)} sqrt((${fig(thin / Th)} / ${f2(d)})³) × (${K.V0[i]} / ${f2(V)})²`, val, us ? 'ft' : 'm', R.H1);
    S.courses.forEach((q, k) => { step('Wtr', 'Wtr = W sqrt((t1 / t)^5)', `${f2(q.h / L)} sqrt((${fig(thin / Th)} / ${fig(ts[k] / Th)})^5)`, wide[k] / L, us ? 'ft' : 'm', R.trans); steps.at(-1).n1 = q.n; }); step('sum', 'Wtr1 + Wtr2 + ...', wide.map((x) => f2(x / L)).join(' + '), sum / L, us ? 'ft' : 'm', R.trans);   // i18n-ignore: formulas
    holds = (a, b) => high0(a, b) <= most + 0.5; sh.need = !holds(0, high);
  } else {
    sh.sum = high;
    const avg = (a, b) => { let s = 0; S.courses.forEach((c, k) => { s += Math.max(0, Math.min(b, z0[k] + c.h) - Math.max(a, z0[k])) * ts[k]; }); return s / (b - a); }, free = (a, b) => { const t = avg(a, b), p = paw(a, b); return { t, p, h: K.h[i] * (t / Th) / (p * (d / (t / Th)) ** 1.5) * L }; };
    /** From the support above down: at every height the shell may stand free at least that much (3.5.3.2). The first height where it may not, or null. */
    const stop = (a, b) => { const l = b - a, n = Math.max(20, Math.ceil(l / 50)); for (let k = 1; k <= n; k++) { const x = l * k / n; if (free(b - x, b).h + 0.5 < x) return x; } return null; };
    holds = (a, b) => stop(a, b) === null; const x = stop(0, high), q = free(high - (x ?? high), high); most = q.h; partOf = (a, b) => { const x = stop(a, b); return x === null ? null : { a, b, most: free(b - x, b).h }; }; sh.need = x !== null; step('h', us ? 'h = 10.625 × 10^6 t / (Paw (D / t)^1.5)' : 'h = 8025 t / (Paw (D / t)^1.5)', us ? `10.625 × 10^6 × ${fig(q.t / IN)} / (${f2(q.p)} × (${f2(d)} / ${fig(q.t / IN)})^1.5)` : `8025 × ${f2(q.t)} / (${f2(q.p)} × (${f2(d)} / ${f2(q.t)})^1.5)`, q.h / L, us ? 'ft' : 'm', R.H1); steps.at(-1).over = x ?? high;
  }
  const mids = lie.filter((z) => z !== topRing && z < high - 1), stops = [high, ...mids, 0], spans = stops.slice(1).map((z, k) => ({ a: z, b: stops[k], h: api ? high0(z, stops[k]) : stops[k] - z, ok: holds(z, stops[k]) }));
  Object.assign(sh, { most, spans, ok: !sh.need || spans.every((q) => q.ok), part: sh.need && mids.length ? spans.map((q) => partOf(q.a, q.b)).find(Boolean) ?? null : null, at: [], picks: [], fine: true });
  if (sh.need) {
    if (roof === null) say('top-held');
    // equal parts of the transposed shell; a ring too near a level seam goes under it, or over it when under it the shell above would stand too high
    const back = (y) => { let left = y; for (let k = S.courses.length - 1; k >= 0; k--) { if (left <= wide[k] + 1e-6) return z0[k] + S.courses[k].h - left / wide[k] * S.courses[k].h; left -= wide[k]; } return 0; }, off = us ? K.seam[1] * IN : K.seam[0], g5 = (z) => Math.round(z / 5) * 5, clear = (z) => seams.every((s) => Math.abs(z - s) >= off - 0.05) && z > 150 && z < high - 150;
    for (let n = 1; n <= MOST_RINGS && !sh.at.length; n++) {
      const tries = Array.from({ length: n }, (_, k) => { const z = g5(back(sum * (k + 1) / (n + 1))), near = seams.filter((s) => Math.abs(z - s) < off).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0]; return near === undefined ? [z] : [Math.floor((near - off) / 5) * 5, Math.ceil((near + off) / 5) * 5]; });
      let sets = [[]]; for (const l of tries) sets = sets.flatMap((s) => l.map((z) => [...s, z])); const good = sets.find((s) => s.every((z, k) => clear(z) && (!k || z < s[k - 1] - 150)) && [high, ...s, 0].slice(1).every((z, k) => holds(z, [high, ...s][k]))); if (good) sh.at = good;
    }
    if (sh.at.length > 2 && api) say('many', { n: sh.at.length }, R.place); if (sh.at.length > 1) say('h1-next', {}, R.Zi); if (!sh.at.length) say('no-place', { n: MOST_RINGS }, R.place);
    const need = sh.at.map((z, k) => zNeed((k ? sh.at[k - 1] : high) - z, G?.mat ?? null, R.Zi, api ? 'h1' : 'h', [z, k ? sh.at[k - 1] : high])); sh.need3 = need.map((q) => q?.mm3 ?? null);
    if (need.some((q) => !q)) { open.push('wind-shell'); sh.fine = false; } else if (sh.at.length) { need.forEach((q, k) => told('Zmid', q, { z: sh.at[k], plan: true })); const best = pick(listed(...sh.at), (a) => Math.min(...sh.at.map((z, k) => ringHas(a, z, true) / need[k].mm3)), 1, leg); sh.pick = best?.name ?? null; sh.has = best ? sh.at.map((z) => ringHas(best, z, true)) : null; }
    out.rings = mids.map((z, k) => { const from = k ? mids[k - 1] : high, q = zNeed(from - z, G.mat, R.Zi, api ? 'h1' : 'h', [z, from]), has = ringHas(sec, z, true), near = api ? seams.find((s) => Math.abs(z - s) < off - 0.05) : undefined; if (q) told('Zmid', q, { z }); return { z, need: q?.mm3 ?? null, has, ok: q ? has >= q.mm3 : null, h1: from - z, near: near ?? null }; });
    if (!sh.ok) fail('rings', mids.length ? 'rings-few' : 'rings-none', { most: sh.part?.most ?? most, sum: sh.part ? sh.part.b - sh.part.a : sh.sum, ...(sh.part ? { a: sh.part.a, b: sh.part.b } : {}), n: sh.at.length }, R.place); for (const q of out.rings) { if (q.ok === false) fail('rings', 'ring-short', { z: q.z, need: q.need, has: q.has }, R.Zi); if (q.near !== null) fail('rings', 'ring-seam', { z: q.z, seam: q.near, far: off }, R.seam); } if (mids.length) brace('rings', sec);
  } else out.rings = mids.map((z) => ({ z, need: null, has: ringHas(sec, z, true), ok: true, h1: null, near: null, free: true }));
  if (topRing !== null) brace('rings', sec);
  if (strange.size) say('fy', { name: [...strange].join(', ') });
  out.shell = sh;
  // what the button puts in: a larger angle at the edge; and the rings, all of one section, as the form has them: those that are there when they stand where they can, else at the heights worked out
  const top0 = lack.find((q) => q.z !== undefined), edge0 = lack.find((q) => 'top' in q), badly = sh.need && (!sh.ok || out.rings.some((q) => q.near !== null)), weak = out.rings.some((q) => q.ok === false) || rings16(sec);
  if (edge0 || top0 || badly || weak) {
    const at0 = badly ? sh.at : mids, all = [...at0.map((z, k) => ({ z, mid: true, mm3: sh.need ? zNeed((k ? at0[k - 1] : high) - z, G?.mat ?? null, R.Zi, 'h1', [z, k ? at0[k - 1] : high])?.mm3 ?? Infinity : 0 })), ...(top0 ? [top0] : topRing !== null ? [{ z: topRing, mid: false, mm3: out.top.need }] : [])], best = all.length ? pick(listed(...all.map((q) => q.z)), (a) => Math.min(...all.map((q) => ringHas(a, q.z, q.mid) / Math.max(q.mm3, 1e-6))), 1, leg) : null, rings = all.length && (top0 || badly || weak);
    out.plan = { top: edge0?.top ?? null, leg: edge0?.leg ?? null, long: edge0?.long ?? null, rings: rings && best && !(badly && !sh.at.length) ? { at: all.map((q) => q.z).sort((a, b) => a - b), sec: best.name } : null, lacks: !!(edge0 && !edge0.top) || (badly && !sh.at.length) || !!(rings && !best) }; if (rings && !best && sh.at.length) say('no-angle-rings', {}, R.Zi);
  }

  // ---- overturning ----
  const m = D / 1000, lift = P.roof, B = v.bottom, floor = B.t !== null ? { t: B.t, CA: bottom.CA ?? 0, R: B.out ?? D / 2 } : null, A = v.ring && v.ring.t !== null ? { t: v.ring.t, CA: ring.CA ?? bottom.CA ?? 0, Ri: v.ring.in, Ro: v.ring.out } : null, ringed = A && A.Ri !== null && A.Ro !== null;
  const roofed = roof === 'supported' || roof === 'self', W = weights(D, S.courses.map((c, k) => ({ h: c.h, t: T[k], CA: CA[k] })), { bottom: floor, ring: ringed ? A : null, plate: roofed ? w.plate ?? 0 : 0, frame: roofed ? w.frame ?? 0 : 0, stiff: [...(E ? [{ ...E, CA: CA.at(-1) }] : []), ...lie.map((z) => ({ ...sec, CA: CA[at(z)] }))] }), area = Math.PI * m * m / 4, arm = m / 2; out.W = W;
  let F = 0, Mws = 0, Mr = 0, Fr = 0; const rise = !now && roofed ? w.rise ?? null : 0;
  if (api) { const p = si(P.shell); F = p * m * high / 1000; Mws = F * high / 2000; } else for (const q of zones) { const f = q.p * (us ? psf : 1) * q.A / 1e6; F += f; Mws += f * q.z / 1000; }
  if (roof === null) { open.push('wind-over', 'wind-slide'); say('roof-ask', {}, R.over); out.over = { rows: [], ok: null }; out.slide = { ok: null }; return out; }
  if (rise === null) { open.push('wind-over', 'wind-slide'); say('rise', {}, R.press); out.over = { rows: [], ok: null }; out.slide = { ok: null }; return out; }
  if (rise > 0) { if (api) { const wide2 = roofWidth(D, rise, roof === 'self'), g = areaOf(wide2, 0, rise), p = step('Proof', `p = ${K.roof[i]} (V / ${K.V0[i]})²`, `${K.roof[i]} × (${f2(V)} / ${K.V0[i]})²`, K.roof[i] * ratio, uP, R.press); Fr = si(p) * g.A / 1e6; Mr = Fr * (high + g.y) / 1000; } else for (const q of zones.roof(rise)) { const f = q.p * (us ? psf : 1) * q.A / 1e6; Fr += f; Mr += f * q.z / 1000; } if (roof === 'self') say('dome'); }
  if (roofed && ((w.plate ?? null) === null || (roof === 'supported' && (w.frame ?? null) === null))) say('roof-weight'); if (v.loads.press) say('press-typed'); else say('no-press', {}, R.over);
  const M = Mws + Mr, up2 = si(lift) * area, rows = [], row = (id, left, right, ref, ok = left < right) => rows.push({ id, left, right, ok, ref }); let hold = null;
  if (now) {
    const DL = (W.shell + W.frame) * arm, DR = W.plate * arm;
    if (roof === 'supported') row('cone', Mws, DL / 1.5 + DR, R.cone);
    else {
      const Mw = Mws + up2 * arm; row('uplift', 0.6 * Mw, DL / 1.5 + DR, R.over);
      // the liquid that stands on the bottom beside the shell. Thicker annular plates count when they reach far enough in; else the thinner of the two does
      let tb = null, by = null, c0 = 0; if (floor || A) { const inside = ringed && B.out !== null ? D / 2 - T[0] / 2 - B.out : null, plate = A || floor; tb = plate.t; c0 = plate.CA; by = A ? v.ring.mat : B.mat; if (A && floor && A.t > floor.t) { const q = yieldLow(by, v), x = q === null ? null : holdDown(K.hold, { sys: v.units, D, H: level.H0, G: v.liquid.G, tb, CA: c0, Fy: q }); if (!x || inside === null || inside + 0.5 < x.wide) { tb = floor.t; c0 = floor.CA; if (x) say('hold-narrow', { d: x.wide }, R.wide); } } }
      const cap = T[0] - CA[0], Fy = by ? yieldLow(by, v) : null; if (tb !== null && Fy !== null) { const net = Math.min(tb - c0, cap); if (tb - c0 > cap + 0.005) say('hold-shell', { t: cap }, R.hold); hold = holdDown(K.hold, { sys: v.units, D, H: level.H0, G: v.liquid.G, tb: net, CA: 0, Fy: us ? Math.round(Fy) : Fy });
        const hh = level.H0 / L, g = hold.G / 0.7, li = g < 1 ? ` × ${f2(hold.G)} / 0.7` : '', FyU = us ? Math.round(Fy) : Fy, uW = us ? 'lbf/ft' : 'N/m'; step('wL1', `wL = ${K.hold.flat[i]} H D${g < 1 ? ' G / 0.7' : ''}`, `${K.hold.flat[i]} × ${f2(hh)} × ${f2(d)}${li}`, hold.flat, uW, R.hold); step('wL2', `wL = ${K.hold.root[i]} (tb - CA) sqrt(Fby H${g < 1 ? ' G / 0.7' : ''})`, `${K.hold.root[i]} × ${fig(net / Th)} sqrt(${FyU} × ${f2(hh)}${li})`, hold.root, uW, R.hold); if (g < 1) say('hold-light', { G: hold.G }, R.hold); }   // i18n-ignore: units
      const right = (DL + (hold?.M ?? 0)) / 2 + DR; row('liquid', Mw, right, R.over, Mw < right ? true : hold ? false : null); row('empty', Mws, DL / 1.5 + DR, R.over); if (rows[1].ok === null) say('hold-ask', {}, R.hold); if (hold) say('level-hold', { H: level.H0 }, R.hold);
    }
  } else if (api) row('dead', M, 2 / 3 * (W.shellBare + W.plate + W.frame) * arm, R.over, M <= 2 / 3 * (W.shellBare + W.plate + W.frame) * arm);
  else row('net', 4 * M / m, W.shellBare + W.plate + W.frame + W.stiff, R.over, 4 * M / m <= W.shellBare + W.plate + W.frame + W.stiff);
  if (api && W.stiff > 0) say('stiff', {}, R.over);
  const no = rows.some((q) => q.ok === false), ok = no ? false : rows.some((q) => q.ok === null) ? null : true; out.over = { rows, ok, Mws, Mr, M, F, Fr, up: up2, hold }; if (ok === null) open.push('wind-over');
  if (no || w.n) {
    const dead = W.shellBare + W.plate + W.frame + W.stiff, U = up2 + 4 * M / m - dead, q = anchorsOf({ least: K.least, spacing: us ? K.spacing[1] * IN : K.spacing[0] }, { U, Do: D + T[0], n: w.n ?? null }); out.anchors = { ...q, asked: no, least: K.least, up: up2, M, dead, typed: w.n ?? null };
    if (no) { if (U <= 0) say('anchor-none', {}, R.anchor); if (!api) say('circle', {}, R.uplift); if (!w.made) fail('over', 'anchor', { n: q.n, U: q.U, each: q.each }, R.anchor); if (v.code === 'api650-10') say('least-10', { n: K.least }); } else if (rows.length && ok) say('anchor-idle', {}, R.anchor); if (q.few && no) fail('over', 'anchor-few', { n: q.n, need: q.need }, R.spacing);
  }

  // ---- sliding of the empty tank ----
  const push = F + Fr, down = Math.max(0, W.shellBare + W.floorBare + W.plate + W.frame + W.stiff - up2), s = { F: push, W: down, mu: down > 0 ? push / down : Infinity, floor: !!floor }; if (!floor) say('slide-floor');
  if (api) { s.most = K.slide * down; s.ok = push <= s.most ? true : floor ? false : null; s.deep = s.ok ? 0 : (push / K.slide - down) / (v.liquid.G * 9806.65 * area) * 1000; if (s.ok === false) fail('slide', 'slide', { F: push, most: s.most, deep: s.deep }, R.slide); else if (s.ok === null) open.push('wind-slide'); } else { s.ok = null; open.push('wind-slide'); say('slide-d100', { mu: s.mu }, R.slide); }
  out.slide = s; return out;
}
const rings16 = (q) => !!q && q.b > BRACE * q.t + 0.05;
/** Where the first leg of the angle at the top goes: as the record says it, never read from its legs, for two that are alike do not tell. */
const standsOf = (E) => E?.leg ?? (E && E.a > E.b ? 'up' : 'level');
/** An angle of the list at the edge with its first leg `leg`, and over the edge what its upper weld needs. */
const stood = (q, leg, E, v, t) => { const first = q.first ?? Math.max(q.a, q.b), other = q.a + q.b - first, [a, b] = leg === 'up' ? [first, other] : [other, first]; return { ...q, a, b, leg, long: Math.abs(a - b) < 0.05 ? null : a > b ? 'up' : 'level', up: E ? Math.max(E.up ?? 0, leastFillet(v, Math.min(q.t, t)).size ?? 0) : 0 }; };
/** The lightest for the edge, standing as the one there does; only when none is enough so, one that stands the other way. */
function edgePick(list, E, v, t, z, need, least) { const now = standsOf(E); for (const leg of [now, now === 'up' ? 'level' : 'up']) { const q = pick(list.map((a) => stood(a, leg, E, v, t)), z, need, least); if (q) return q; } return null; }
