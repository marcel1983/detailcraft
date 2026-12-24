/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/ufm.js — the forces on the edges of a bracing gusset. No DOM, imports nothing. Any consistent units (N and mm here).
 *
 *   cornerForces({ P, theta, eb, ec, alphaBar, betaBar, stiff, method, dVb, sh, leh, clip, R, A, columnParts, side, up })
 *     The Uniform Force Method for a gusset at a beam and a column: AISC Manual, 16th ed., Part 13, pp. 13-4 to 13-14, Eqs. 13-1 to 13-29.
 *     P          brace force, tension positive
 *     theta      degrees between the brace and the column's axis, over 0 and under 90
 *     eb, ec     half the beam's depth; half the column's depth, 0 for a column web. method 'case4': from the column's axis to the center of the bolts
 *     alphaBar   from the column's face to the center of the gusset-to-beam connection
 *     betaBar    from the beam's flange to the center of the gusset-to-column connection
 *     method     'general' (default)
 *                'case1'  work point at the gusset's corner: shear only on the edges, moments in beam and column
 *                'case2'  less shear between beam and column: dVb of the gusset-to-beam normal force moves to the column. dVb: a size, or 'all'
 *                'case3'  gusset on the beam only
 *                'case4'  single plate with its bolts outside a column's flanges
 *     stiff      which edge takes the moment when alphaBar and betaBar do not fit the brace's angle: 'beam', 'column' or 'both' (least eccentricities).
 *                With only one of the two lengths given the other is the ideal one, and there is no moment.
 *     sh, leh, clip   case 4: bolt spacing and end distance along the beam, and the clip of the gusset's corner (mm, 19.05 = 3/4 in.), for the weld's length
 *     R          the beam's own end reaction, positive down on the column. A: force passed on from the next bay to this beam, tension positive
 *     columnParts   case 1: 2 for an intermediate floor (half the moment to each), 1 where the column ends at the joint
 *     side, up   1 or -1: beam to the right or the left of the column, brace above or below the beam. They change `free`, and `up` the shear between beam and column
 *   → { ok: true, method, brace: { P, H, V }, K, alpha, beta, r, alphaBar, betaBar,
 *       gussetColumn: { shear, normal, moment }, gussetBeam: { shear, normal, moment }, beamColumn: { shear, axial, moment, shearWorst, axialWorst },
 *       beam: { moment }, column: { moment }, weldLength (case 4), eqs, notes, free: { gusset, beam, column } }
 *   | { ok: false, reason: 'input' | 'method' | 'lengths' | 'stiff' | 'dVb', field? }
 *
 *   Signs. normal: tension positive, so a tension brace gives positive forces and compression turns every one of them round. The moments follow the
 *   Manual's equations; with the beam to the right and the brace above, a positive gussetBeam.moment turns the gusset clockwise and a positive
 *   gussetColumn.moment turns it anticlockwise. beamColumn: shear up on the beam, axial tension, moment anticlockwise on the beam. The Worst ones are the
 *   sizes added, for forces that can turn round (the ± of the Manual). beam.moment (case 1) and column.moment (case 1, in each part of the column) come from the
 *   brace alone; R at the column's face also turns the column by R·ec.
 *   notes: 'alpha-negative', 'beta-negative': the ideal point is on the far side of the corner; the forces still balance, but the edge's shear is reversed.
 *   'dVb-over': more was moved than there is. 'end-moment': the beam-to-column connection must take a moment.
 *
 *   free: what acts on each body, [{ id, x, y, fx, fy, m }] from the crossing of the beam's and the column's axes, x to the right, y up, m anticlockwise,
 *   in the drawing's own directions. residual(list) → { fx, fy, m } about that crossing: zero for each of them.
 *
 *   baseForces({ H, V, e, ec, beta })
 *     A gusset at a column and its base plate: AISC Design Guide 29, 4.3, Fig. 4-22. H, V: the brace's force away from the column and up. e: from the top of the base plate up to where
 *     the brace's line crosses the column's axis. ec: from that axis to the column's face. beta: from the top of the base plate to the middle of the gusset-to-column connection.
 *     All of V goes to the column; a couple of two forces along H does the rest, so no edge has a moment and nothing pulls the base plate's top.
 *   → { ok: true, Hc, Hb, V }: Hc square to the column (over 0 pulls the gusset away), Hb along the base plate
 *
 *   chevron({ P1, P2, theta1, theta2, e, L1, L2, h, above })
 *     Two braces and one gusset at a beam: AISC Design Guide 29, pp. 22, 23, Figs. 4-5 to 4-7.
 *     Brace 1 on the left. theta from the vertical. e: from the work point to the gusset's edge at the beam. L1, L2: from under the work point to the gusset's left
 *     and right ends. h: gusset depth at the middle of its edge. above: the gusset is over the beam (V bracing).
 *   → { ok: true, H1, V1, H2, V2, L, delta, M1, M2, edge: { normal, shear, moment }, middle: { normal, shear, moment }, free: { gusset, left } }
 *     edge: section a-a, along the beam. middle: section b-b, through the gusset at half its length, on the left part.
 */
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const RAD = Math.PI / 180;
const no = (reason, field) => ({ ok: false, reason, ...(field ? { field } : {}) });
const angle = (t) => fin(t) && t > 0 && t < 90;

/** Eq. 13-21. */
export const ufmK = (eb, ec, tan) => eb * tan - ec;
/** Eqs. 13-1, 13-15, 13-20. */
export const idealAlpha = (eb, ec, tan, beta) => ufmK(eb, ec, tan) + beta * tan;
/** Eq. 13-23. */
export const idealBeta = (eb, ec, tan, alpha) => (alpha - ufmK(eb, ec, tan)) / tan;
/** Eqs. 13-26 to 13-29: the point of Eq. 13-1 whose distances from the real centers, each over its own length, have the least sum of squares (Eq. 13-25). */
export function leastEccentricity(eb, ec, tan, alphaBar, betaBar) {
  const K = ufmK(eb, ec, tan), q = alphaBar / betaBar, D = tan * tan + q * q, K1 = alphaBar * (tan + q);
  return { alpha: (K1 * tan + K * q * q) / D, beta: (K1 - K * tan) / D };
}

export function residual(list) {
  return list.reduce((s, f) => ({ fx: s.fx + f.fx, fy: s.fy + f.fy, m: s.m + f.m + f.x * f.fy - f.y * f.fx }), { fx: 0, fy: 0, m: 0 });
}

const at = (id, x, y, fx, fy, m = 0) => ({ id, x, y, fx, fy, m });
/** The same action on the other body. */
const back = (id, f) => at(id, f.x, f.y, -f.fx, -f.fy, -f.m);
const turned = (list, sx, sy) => list.map((f) => at(f.id, f.x * sx, f.y * sy, f.fx * sx, f.fy * sy, f.m * sx * sy));

export function cornerForces(o = {}) {
  const { P, theta, eb, ec, stiff, method = 'general', dVb, R = 0, A = 0, columnParts = 2, side = 1, up = 1 } = o, Rl = R * up;                   // Rl: in the picture with the brace above
  if (!['general', 'case1', 'case2', 'case3', 'case4'].includes(method)) return no('method');
  if (!fin(P)) return no('input', 'P');
  if (!angle(theta)) return no('input', 'theta');
  if (!(fin(eb) && eb > 0)) return no('input', 'eb');
  if (!(fin(ec) && ec >= 0)) return no('input', 'ec');
  if (!fin(R)) return no('input', 'R');
  if (!fin(A)) return no('input', 'A');
  if (columnParts !== 1 && columnParts !== 2) return no('input', 'columnParts');
  if (Math.abs(side) !== 1) return no('input', 'side');
  if (Math.abs(up) !== 1) return no('input', 'up');
  let { alphaBar, betaBar } = o;
  for (const [k, v] of [['alphaBar', alphaBar], ['betaBar', betaBar]]) if (v !== undefined && v !== null && !(fin(v) && v > 0)) return no('input', k);
  const hasA = fin(alphaBar), hasB = fin(betaBar);

  const s = Math.sin(theta * RAD), c = Math.cos(theta * RAD), tan = s / c, H = P * s, V = P * c, K = ufmK(eb, ec, tan);
  const notes = [], eqs = [];
  let alpha = null, beta = null, r = null, Vc, Hc, Vb, Hb, Mb = 0, Mc = 0, endM = 0, beamM = 0, colM = 0, weldLength;

  if (method === 'case1') {
    // the brace's line goes through the corner, so both edges have shear only wherever their centers are
    [Vc, Hc, Vb, Hb] = [V, 0, 0, H];
    beamM = Hb * eb;
    colM = (Vc * ec) / columnParts;
    alphaBar = hasA ? alphaBar : 0;
    betaBar = hasB ? betaBar : 0;
    eqs.push('13-7', '13-8', '13-9', '13-10', '13-11', '13-12');
  } else if (method === 'case3') {
    beta = 0;
    alpha = K;
    if (!hasA && !(alpha > 0)) return no('lengths', 'alphaBar');
    alphaBar = hasA ? alphaBar : alpha;
    betaBar = 0;
    [Vc, Hc, Vb, Hb] = [0, 0, V, H];
    r = Math.hypot(alpha + ec, eb);
    Mb = Vb * (alpha - alphaBar);
    endM = V * ec;                                          // Manual p. 13-10: a column flange; none at a web, where ec = 0
    eqs.push('13-1', '13-14');
  } else {
    if (method === 'case4' ? !hasB : !hasA && !hasB) return no('lengths', hasA ? 'betaBar' : undefined);
    if (method === 'case4' || !hasA) {
      beta = betaBar;
      alpha = idealAlpha(eb, ec, tan, beta);
      eqs.push(method === 'case4' ? '13-15' : '13-1');
      if (!hasA) { if (!(alpha > 0)) return no('lengths', 'betaBar'); alphaBar = alpha; }
    } else if (!hasB) {
      alpha = alphaBar;
      beta = idealBeta(eb, ec, tan, alpha);
      eqs.push('13-1');
      if (!(beta > 0)) return no('lengths', 'alphaBar');
      betaBar = beta;
    } else if (Math.abs(alphaBar - betaBar * tan - K) <= 1e-9 * (alphaBar + betaBar * tan + eb * tan + ec)) {
      [alpha, beta] = [alphaBar, betaBar];
      eqs.push('13-1');
    } else if (stiff === 'beam') {
      [beta, alpha] = [betaBar, idealAlpha(eb, ec, tan, betaBar)];
      eqs.push('13-20', '13-21', '13-22');
    } else if (stiff === 'column') {
      [alpha, beta] = [alphaBar, idealBeta(eb, ec, tan, alphaBar)];
      eqs.push('13-21', '13-23', '13-24');
    } else if (stiff === 'both') {
      ({ alpha, beta } = leastEccentricity(eb, ec, tan, alphaBar, betaBar));
      eqs.push('13-21', '13-22', '13-24', '13-26', '13-27', '13-28', '13-29');
    } else return no('stiff');
    if (!(beta + eb > 0)) return no('lengths');              // the brace would have to run the other way
    r = Math.hypot(alpha + ec, beta + eb);
    [Vc, Hc, Vb, Hb] = [beta, ec, eb, alpha].map((v) => (v / r) * P);
    eqs.push('13-2', '13-3', '13-4', '13-5', '13-6');
    Mb = Vb * (alpha - alphaBar);
    Mc = Hc * (beta - betaBar);
    if (method === 'case2') {
      const most = Math.abs(Vb), d = dVb === 'all' ? most : dVb;
      if (!(fin(d) && d >= 0)) return no('dVb');
      if (d > most * (1 + 1e-9)) notes.push('dVb-over');
      const move = d * Math.sign(P);
      Vc += move;
      Vb -= move;
      Mb += move * alphaBar;                                 // Eq. 13-13, where alphaBar = alpha; Design Guide 29, Eq. 4-10, for any other
      eqs.push('13-13');
    } else if (method === 'case4') {
      const F = (Vb * ec) / (eb + beta);
      Hc += F;
      Hb -= F;
      Mb += F * beta;
      endM = -Vb * ec;                                       // by statics, F at eb + beta from the beam's axis
      eqs.push('13-18', '13-19');
      const { sh, leh, clip = 19.05 } = o;
      if (sh !== undefined || leh !== undefined) {
        if (!(fin(sh) && sh >= 0)) return no('input', 'sh');
        if (!(fin(leh) && leh > 0)) return no('input', 'leh');
        if (!(fin(clip) && clip >= 0)) return no('input', 'clip');
        weldLength = 2 * (alphaBar - (sh / 2 + leh + clip));
        eqs.push('13-16', '13-17');
        if (!(weldLength > 0)) return no('lengths', 'betaBar');
      }
    }
  }
  if (alpha !== null && alpha < 0) notes.push('alpha-negative');
  if (beta !== null && beta < 0) notes.push('beta-negative');
  if (endM) notes.push('end-moment');

  const end = { shear: R - up * Vb, axial: A - (H - Hb) };
  // The three bodies, drawn with the beam to the right and the brace above. The brace's force stands where its line crosses the edge or the axes.
  const corner = method === 'case1';
  const onCol = at('column', ec, eb + betaBar, -Hc, -Vc, Mc), onBeam = at('beam', ec + alphaBar, eb, -Hb, -Vb, -Mb);
  const beamEnd = at('column', ec, 0, -end.axial, up * end.shear, endM);
  const free = {
    gusset: [at('brace', corner ? ec : 0, corner ? eb : 0, H, V), onCol, onBeam],
    beam: [back('gusset', onBeam), beamEnd, at('span', ec, 0, A - H, -Rl, beamM)],
    column: [back('gusset', onCol), back('beam', beamEnd), at('shaft', 0, 0, 0, Rl - V, Rl * ec - colM * columnParts), at('bay', 0, 0, -A, 0)],
  };
  return {
    ok: true, method, brace: { P, H, V }, K, alpha, beta, r, alphaBar, betaBar,
    gussetColumn: { shear: Vc, normal: Hc, moment: Mc }, gussetBeam: { shear: Hb, normal: Vb, moment: Mb },
    beamColumn: { ...end, moment: endM, shearWorst: Math.abs(R) + Math.abs(Vb), axialWorst: Math.abs(A) + Math.abs(H - Hb) },
    beam: { moment: beamM }, column: { moment: colM }, ...(weldLength !== undefined ? { weldLength } : {}), eqs, notes,
    free: Object.fromEntries(Object.entries(free).map(([k, list]) => [k, turned(list, side, up)])),
  };
}

export function baseForces({ H, V, e, ec, beta } = {}) {
  for (const [k, v] of [['H', H], ['V', V], ['e', e]]) if (!fin(v)) return no('input', k);
  if (!(fin(ec) && ec >= 0)) return no('input', 'ec'); if (!(fin(beta) && beta > 0)) return no('lengths', 'beta');
  const Hc = (H * e + V * ec) / beta; return { ok: true, Hc, Hb: H - Hc, V };
}

export function chevron({ P1, P2, theta1, theta2, e, L1, L2, h, above = false } = {}) {
  for (const [k, v] of [['P1', P1], ['P2', P2]]) if (!fin(v)) return no('input', k);
  for (const [k, v] of [['theta1', theta1], ['theta2', theta2]]) if (!angle(v)) return no('input', k);
  for (const [k, v] of [['L1', L1], ['L2', L2], ['h', h]]) if (!(fin(v) && v > 0)) return no('input', k);
  if (!(fin(e) && e >= 0)) return no('input', 'e');
  const [H1, H2] = [P1 * Math.sin(theta1 * RAD), P2 * Math.sin(theta2 * RAD)], [V1, V2] = [P1 * Math.cos(theta1 * RAD), P2 * Math.cos(theta2 * RAD)];
  const L = L1 + L2, delta = (L2 - L1) / 2, M1 = H1 * e + V1 * delta, M2 = H2 * e - V2 * delta;
  const edge = { normal: V1 + V2, shear: H1 - H2, moment: M1 - M2 };
  const half = (H, V, M) => (V * L) / 8 - (H * h) / 4 - M / 2;
  const middle = { normal: (H1 + H2) / 2, shear: (V1 - V2) / 2 - (2 * edge.moment) / L, moment: half(H1, V1, M1) + half(H2, V2, M2) };
  // from the work point, gusset under the beam; the edge's moment is spread as two equal blocks, each a quarter of the length from the middle
  const brace1 = at('brace1', 0, 0, -H1, -V1);
  const gusset = [brace1, at('brace2', 0, 0, H2, -V2), at('edge', delta, -e, edge.shear, edge.normal, -edge.moment)];
  const left = [brace1, at('edge', delta - L / 4, -e, edge.shear / 2, edge.normal / 2 + (2 * edge.moment) / L), at('middle', delta, -e - h / 2, middle.normal, middle.shear, middle.moment)];
  const sy = above ? -1 : 1;
  return { ok: true, H1, V1, H2, V2, L, delta, M1, M2, edge, middle, free: { gusset: turned(gusset, 1, sy), left: turned(left, 1, sy) } };
}
