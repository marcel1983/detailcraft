/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/joints.js — what joins the steel of a stair, with the forces of its frame, to ANSI/AISC 360-22 chapter J and AISC Design Guide 1. No DOM. N, mm, MPa.
 *
 *   checkJoints(cx)                  cx: see members.js. Welds of G.welds by what they are for, base plates and their anchors; and the joints stair-joint.js makes (G.joints: tabs, end plates,
 *                                    feet, caps, gussets, wall plates). An end that has no joint yet, and any part of one that is not worked out here, is a row "not checked" with its reason
 *   endSegs(profile, w)              → the fillet round or along the end of a profile, for weldgroup.js: x across, y along its depth
 *   conventionalE(a, n)              the eccentricity on the bolts of a single plate: half of the way from weld to bolts for up to five in standard holes, as aisc/kinds.js takes it
 */
import { S as strength, YIELD } from '../aisc/strength.js';
import { elastic, elasticLimit, line as weldLine } from '../aisc/weldgroup.js';
import { boltStress } from '../aisc/materials.js';
import { grossShear, netShear, grossTension, netTension, netBending } from '../aisc/elements.js';
import { basePlate } from '../aisc/base.js';
import * as B from '../aisc/bolts.js';
import * as X from './section.js';
import { flatBar, ring } from './plates.js';
import { anchorsOf, concrete, pulled } from './concrete.js';

export const conventionalE = (a, n) => (n <= 5 ? a / 2 : a);
export function endSegs(p, w) {
  const s = (a, b, n = 1) => ({ a, b, w, n }), h = (p.depth ?? p.b) / 2, b = (p.bf ?? p.width ?? p.t) / 2;
  if (p.kind === 'RHS') return ring(p.width, p.depth, w);
  if (p.kind === 'CHS') { const r = p.width / 2, N = 16, at = (i) => [r * Math.cos(2 * Math.PI * i / N), r * Math.sin(2 * Math.PI * i / N)]; return Array.from({ length: N }, (_, i) => s(at(i), at(i + 1))); }
  if (p.kind === 'PL') return [-1, 1].map((k) => s([k * p.t / 2, -p.b / 2], [k * p.t / 2, p.b / 2]));
  if (p.kind === 'C') return [s([-b, -h], [-b, h]), s([-b, -h], [b, -h]), s([-b, h], [b, h])];
  return [s([0, -h], [0, h], p.kind === 'I' ? 2 : 1), s([-b, -h], [b, -h]), s([-b, h], [b, h])];
}

export function checkJoints(cx) {
  const { rec, G, set, F, sol, fam, profileOf, steelOf, assume, confirm } = cx, parts = new Map(G.parts.map((p) => [p.key, p])), J = fam.of('joints'), K = fam.of('bases'), lim = elasticLimit(set.fexx), Z = G.Z, chainOf = new Map(F.chains.map((c) => [c.key, c])), made = new Map((G.joints || []).map((j) => [j.key, j]));
  const weldsAt = (where) => G.welds.filter((w) => w.where === where), sets = sol.sets;
  const stationsOf = new Map(), stationsFor = (c) => { if (!stationsOf.has(c.key)) stationsOf.set(c.key, sets.map((_, i) => sol.at(c, i))); return stationsOf.get(c.key); };
  /** The worst weld stress of all the combinations at one end of a chain. */
  function endWeld(who, c, end, p, w, place, fix, pullOnly = false) {
    let worst = null; stationsFor(c).forEach((st, i) => { const q = st[end ? st.length - 1 : 0], f = { Fx: q.Vy, Fy: q.Vz, Fz: pullOnly ? Math.max(0, q.N) : q.N, Mx: q.My, My: q.Mz, Mz: q.T }, g = elastic(endSegs(p, w.size), f); if (g && (!worst || g.most > worst.g.most)) worst = { g, f, set: sets[i].id }; }); if (!worst) return;
    J.look(who, (Q) => Q.add('weld', place, { ...lim, inputs: [...lim.inputs, ['w', w.size, 'mm'], ['l', worst.g.length, 'mm'], ...Object.entries(worst.f).filter(([, v]) => Math.abs(v) > 1).map(([k, v]) => [k.replace('F', 'P'), v, k[0] === 'F' ? 'N' : 'Nmm'])] }, worst.g.most, { unit: 'MPa', vars: { set: worst.set } }), { fix, part: c.key });
  }
  const resultant = (c, s) => { let v = { V: 0, N: 0, H: 0, set: null }; stationsFor(c).forEach((st, i) => { const q = s === 0 ? st[0] : s === 1 ? st[st.length - 1] : st.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)), V = Math.hypot(q.N, q.Vz, q.Vy); if (V > v.V) v = { V, N: q.N, H: Math.abs(q.Vy), M: Math.abs(q.My), set: sets[i].id }; }); return v; };

  const lengthOf = (q) => Math.hypot(...q.end.map((v, i) => v - q.start[i])), dot3 = (q, u) => q.end.reduce((a, v, i) => a + (v - q.start[i]) * u[i], 0) / lengthOf(q);

  // ---- the landings' frames ----
  for (const c of F.chains.filter((q) => q.kind === 'beam')) {
    const p = profileOf(c.part.profileName), w = weldsAt('landing frame corner').find((q) => q.between.includes(c.part.key)); if (!p) continue;
    if (w) for (const e of [0, 1]) endWeld(c.name, c, e, p, w, 'corner', 'land.beam');
  }
  if (weldsAt('deck to landing steel').length) assume.add('deck-bears'); if (weldsAt('riser to stringer').length || weldsAt('riser to tread').length) assume.add('riser-idle');
  if (weldsAt('stringer bend').length) { assume.add('cjp'); confirm.add('cjp'); }
  if (weldsAt('landing beam to bracket').length) assume.add('beam-bears');
  // ---- posts ----
  for (const c of F.chains.filter((q) => q.kind === 'post')) {
    const p = profileOf(c.part.profileName); if (!p) continue; const w = weldsAt('landing post to beam').find((q) => q.between.includes(c.key)), cap = made.get(c.key + 'cap'); if (w) endWeld(c.name, c, 1, p, w, 'postTop', 'hold.post');
    else if (!cap) J.look(c.name, (Q) => Q.open('weld', 'postTop', '', 'no-joint'));
    if (parts.has(c.key + 'base')) base(c, p); else if (G.supports.find((q) => q.key === c.key)?.kind === 'post-on-landing') { if (!w) J.look(c.name, (Q) => Q.open('weld', 'postFoot', '', 'no-joint')); } else K.look(c.name, (Q) => Q.open('base', 'plate', '', 'no-joint'));
  }
  // ---- brackets ----
  for (const c of F.chains.filter((q) => q.kind === 'strut')) { const w = weldsAt('bracket strut to arm').find((q) => q.between.includes(c.key)), p = profileOf(c.part.profileName); if (w && p) endWeld(c.name, c, 1, p, w, 'strut', 'hold.bracket'); else J.look(c.name, (Q) => Q.open('weld', 'strut', '', 'no-joint')); }
  for (const c of F.chains.filter((q) => q.kind === 'arm' || q.kind === 'strut')) { const j = made.get(c.key + 'wall'); if (j) wall(c, j); else K.look(c.name, (Q) => Q.open('fix', 'wall', '', 'no-joint')); }
  // ---- hangers ----
  for (const c of F.chains.filter((q) => q.kind === 'hanger')) {
    const low = made.get(c.key + 'low'), up = made.get(c.key + 'up'), r = resultant(c, 1);
    if (!low) J.look(c.name, (Q) => Q.open('fix', 'rodLow', '', 'no-joint')); else J.look(c.name, (Q) => Q.open('bend', 'washer', 'DG34 6.3', 'washer'));
    if (!up) J.look(c.name, (Q) => Q.open('fix', 'rodUp', '', 'no-joint'));
    else { const w = G.welds.find((q) => q.between.includes(c.key) && q.between.includes(up.key)); if (w) J.look(c.name, (Q) => Q.add('weld', 'rodUp', weldLine({ length: w.length, w: w.size, fexx: set.fexx }), r.V)); if (up.bolts) anchors(c.name, up, reactionOf(c.key), 'up', parts.get(up.parts?.[0] || up.key), up.face); K.look(c.name, (Q) => Q.open('bend', 'hangerPlate', '', 'hanger-plate')); }
  }
  // ---- braces ----
  for (const c of F.chains.filter((q) => q.kind === 'brace')) {
    const j = (G.joints || []).find((q) => q.kind === 'gusset' && (q.brace === c.key || q.parts?.some((k) => k.endsWith('gus' + c.key.slice(-2))))); if (!j) { J.look(c.name, (Q) => Q.open('gusset', 'brace', '', 'no-joint')); continue; } gusset(c, j);
  }
  // ---- the ends of the flights ----
  for (const c of F.chains.filter((q) => q.kind === 'stringer')) for (const [e, tag] of [[0, 'lo'], [1, 'hi']]) {
    const l = c.lines[e ? c.lines.length - 1 : 0], piece = l.piece.key, room = G.rooms.find((r) => r.kind === 'end' && (r.key === piece + ':' + tag || (r.part === piece && r.key.endsWith(':' + tag)))), own = (G.joints || []).filter((q) => q.stringer === piece || q.on === piece || q.key.startsWith(piece)), j = made.get(piece + tag) || own.find((q) => q.key.endsWith(tag)) || (e === 0 ? own.find((q) => /^foot/.test(q.kind)) : null);
    if (!room && !j) continue; const place = room?.to === 'floor' ? 'foot' : e ? 'head' : 'low';
    if (!j) { (place === 'foot' ? K : J).look(c.name, (Q) => Q.open('fix', place, 'DG34 6', 'no-joint')); continue; }
    ending(c, e, j, room);
  }
  for (const j of G.joints || []) if (j.kind === 'splice') splice(j); else if (!['weld', 'tab', 'plate', 'edge', 'foot-angle', 'foot-plate', 'base', 'cap', 'gusset', 'cross', 'hanger', 'hanger-top', 'wall'].includes(j.kind)) J.look({ what: 'joint', n: 0, side: j.kind }, (Q) => Q.open('fix', 'other', '', 'joint-kind'));
  for (const j of (G.joints || []).filter((q) => q.kind === 'cap')) { const c = chainOf.get(j.on); if (c) capped(c, j); }
  if (set.seis) K.look({ what: 'stair' }, (Q) => Q.open('fix', 'building', 'A7 Table 13.5-1', 'seis-fix'));
  if (G.supports.some((s) => s.kind === 'structure')) K.look({ what: 'stair' }, (Q) => Q.open('fix', 'structure', '', 'building'));

  function reactionOf(key) { return sol.reactions.find((r) => r.hold.key === key) || null; }
  /** Anchors in steel; the concrete round them is not worked out. way: 'down' stands on it, 'up' hangs from it, 'side' is on a wall or an edge. */
  function anchors(who, j, r, way, part = null, along = null) {
    if (!r) return; const n = j.bolts, d = j.d, level = Math.hypot(r.x, r.y), plumb = Math.max(Math.abs(r.up), Math.abs(r.down)), T = way === 'down' ? Math.max(0, -r.down) : way === 'up' ? plumb : level, V = way === 'side' ? plumb : level, bs = boltStress(set.anchor, { d, thread: 'N' });
    K.look(who, (Q) => {
      if (!bs.ok) Q.open('anchor', 'steel', 'J3-1', 'bolt', { d }); else {
        const st = { ...bs, fnv: bs.fnvN }; if (V > 1) Q.add('anchor', 'shear', B.boltShear({ d, stress: st }), V / n, { vars: { n } });
        if (T > 1) Q.add('anchor', 'tension', B.boltBoth({ d, stress: st, frv: V / n / B.area(d), method: set.method, Fnv: st.fnv }), T / n, { vars: { n } });
      }
      const at = anchorsOf(G, part, n, along), [A, C] = at?.axes || [], comp = (u) => (u ? Math.abs(u[0]) * r.x + Math.abs(u[1]) * r.y : 0), pf = at && profileOf(part.profileName);
      if (at && pf?.kind === 'PL') at.plate = Math.abs(dot3(part, A)) > 0.7 ? [part.length ?? lengthOf(part), pf.b] : [pf.b, part.length ?? lengthOf(part)];
      concrete(Q, cx, { at, N: Array(n).fill(T / n), V: way === 'side' ? [comp(A), plumb] : [comp(A), comp(C)], fix: { embed: rec.joints ? 'joints.embed' : null, size: rec.joints ? 'joints.anchor' : null } });
      if (Math.max(r.mx, r.my) > 1e5) Q.open('anchor', 'concrete', 'ACI 318 17', 'anc-moment'); assume.add('anchors-share');
    });
  }
  function base(c, p) {
    const bp = parts.get(c.key + 'base'), q = profileOf(bp.profileName), j = made.get(c.key + 'base'), r = reactionOf(c.key), mat = q && steelOf(q, bp.material), w = weldsAt('post to base plate').find((o) => o.between.includes(c.key)); if (!r || !q) return;
    if (w) endWeld(c.name, c, 0, p, w, 'postFoot', 'hold.post');
    K.look(c.name, (Q) => {
      if (!mat) return void Q.open('grade', 'steel', '', 'grade', { grade: bp.material });
      const N = bp.length, Bw = q.b, P = Math.max(0, r.up), g = basePlate({ P, M: 0, N, B: Bw, d: p.depth, bf: p.width, hss: p.kind === 'CHS' ? 'round' : p.kind === 'RHS' ? 'rect' : null, f: 0, fc: set.fc, A2: N * Bw, method: set.method });
      Q.add('bearing', 'concrete', g.bearing, P); Q.add('bend', 'plate', flatBar(Bw, q.t, mat.fy), g.mpl * Bw, { unit: 'Nmm', vars: { fix: 'hold.baseT' } });
      if (r.down < -1) { const at = anchorsOf(G, bp, (bp.holes || []).length); if (at && /^(CHS|RHS)$/.test(p.kind) && !p.solid) { const k = p.kind === 'CHS' ? 0.8 : 0.95; pulled(Q, 'plateUp', { at, one: -r.down / at.pts.length, size: [N, Bw], hold: [k * p.depth, k * p.width].map((_, __, l) => Math.min(...l)), t: q.t, fy: mat.fy, fix: 'hold.baseT' }); } else Q.open('bend', 'plateUp', 'DG1 4.3', 'uplift'); }
    });
    const n = (bp.holes || []).length; if (n) anchors(c.name, { bolts: n, d: j?.d || c.land?.hold?.anchor || (bp.holes[0].d - 6) }, r, 'down', bp); else K.look(c.name, (Q) => Q.open('anchor', 'steel', '', 'no-joint'));
  }
  function wall(c, j) {
    const r = reactionOf(c.key), p = profileOf(c.part.profileName), w = G.welds.find((q) => q.between.includes(c.key) && q.between.includes(j.key)); if (!r) return; if (w && p) endWeld(c.name, c, 0, p, w, 'wall', 'hold.bracket'); const wp = parts.get(j.parts?.[0] || j.key), pw = wp && profileOf(wp.profileName), mw = pw && steelOf(pw, wp.material), at = wp && anchorsOf(G, wp, j.bolts); anchors(c.name, j, r, 'side', wp);
    // pushed or pulled by the level force; an open section holds the plate at the far side of its outline, a brace of any slope by its least measure
    K.look(c.name, (Q) => {
      if (!at || !mw || !p) return void Q.open('bend', 'wallPlate', '', 'wall-plate'); const level = Math.hypot(r.x, r.y), one = level / at.pts.length, up = Math.abs(dot3(wp, [0, 0, 1])) > 0.7, L = lengthOf(wp), wide = p.width ?? p.bf ?? p.t, deep = p.depth ?? p.b, strut = c.kind === 'strut', open = !/^(CHS|RHS)$/.test(p.kind) || p.solid;
      pulled(Q, 'wallPlate', { at, one, size: up ? [pw.b, L] : [L, pw.b], hold: strut ? (open ? [-1, -1].map((s) => s * Math.max(wide, deep)) : [Math.min(wide, deep), Math.min(wide, deep)]) : [open ? -wide : wide, deep], t: pw.t, fy: mw.fy, push: level, fc: set.fc, fix: rec.joints ? 'joints.wallT' : null });
    });
  }
  function capped(c, j) {
    const p = profileOf(c.part.profileName), w = G.welds.find((q) => q.where === 'post to cap plate' && q.between.includes(c.key)); if (w && p) endWeld(c.name, c, 1, p, w, 'postTop', 'hold.post');
    let T = 0, V = 0; stationsFor(c).forEach((st) => { const q = st[st.length - 1]; T = Math.max(T, q.N); V = Math.max(V, Math.hypot(q.Vy, q.Vz)); });
    J.look(c.name, (Q) => { const bs = boltStress('A325', { d: j.d, thread: 'N' }); if (!bs.ok) Q.open('bolt', 'cap', 'J3-1', 'bolt', { d: j.d }); else { const st = { ...bs, fnv: bs.fnvN }; Q.add('bolt', 'cap', B.boltShear({ d: j.d, stress: st }), V / j.bolts); if (T > 1) Q.add('bolt', 'capPull', B.boltBoth({ d: j.d, stress: st, frv: V / j.bolts / B.area(j.d), method: set.method, Fnv: st.fnv }), T / j.bolts); } Q.open('bend', 'cap', '', 'cap'); });
  }
  function gusset(c, j) {
    const P = Math.max(...stationsFor(c).map((st) => Math.max(...st.map((q) => Math.abs(q.N))))), key = (j.parts || []).find((k) => k.endsWith('gus' + c.key.slice(-2))) || j.key, g = parts.get(key), pg = g && profileOf(g.profileName), mg = pg && steelOf(pg, g.material), p = profileOf(c.part.profileName), mat = steelOf(p, c.part.material), n = 2, w = G.welds.find((q) => q.between.includes(key) && q.where === 'gusset to post');
    J.look(c.name, (Q) => {
      const bs = boltStress('A325', { d: j.d, thread: 'N' }); if (!bs.ok || !mg || !mat) return void Q.open('bolt', 'brace', '', 'bolt', { d: j.d });
      const st = { ...bs, fnv: bs.fnvN }, le = 1.5 * j.d, lc = le - (j.d + 2) / 2; Q.add('bolt', 'brace', B.boltShear({ d: j.d, stress: st }), P / n);
      Q.add('bearing', 'gusset', B.bearing({ d: j.d, t: pg.t, fu: mg.fu }), P / n); Q.add('bearing', 'brace', B.bearing({ d: j.d, t: p.t, fu: mat.fu }), P / n); Q.add('tear', 'brace', B.tearout({ lc, t: p.t, fu: mat.fu }), P / n);
      const pitch = 3 * j.d, wW = 2 * pitch * Math.tan(Math.PI / 6); Q.add('tens', 'whitmore', grossTension({ A: wW * pg.t, fy: mg.fy }), P); Q.add('tens', 'net', netTension({ A: X.sectionFor(p, mat).A - (j.d + 4) * p.t, fu: mat.fu, U: 0.6, eq: 'D2-2' }), P);
      if (w) Q.add('weld', 'gusset', weldLine({ length: w.length, w: w.size, n: 2, fexx: set.fexx }), P); Q.open('block', 'brace', 'J4-5', 'block');
    }, { fix: 'hold.braceSec' }); assume.add('gusset');
  }
  function ending(c, e, j, room) {
    if (j.kind === 'weld') { const w = G.welds.find((q) => q.between.includes(j.stringer) && q.between.includes(j.to)), p = profileOf(c.part.profileName); if (w && p) endWeld(c.name, c, e, p, w, 'endFix', 'stringer'); else J.look(c.name, (Q) => Q.open('weld', 'endFix', '', 'no-joint')); return; }
    const r = resultant(c, e), S = c.part, t = j.t, d = j.d, n = j.bolts || 0, fl = parts.get(j.parts?.[0] || j.key), pf = fl && profileOf(fl.profileName), mf = pf && steelOf(pf, fl.material), ms = steelOf(profileOf(S.profileName), rec.material), what = j.kind;
    const conc = what === 'edge' || /^foot/.test(what) || j.to === 'edge' || j.to === 'floor' || j.to === 'conc' || (what === 'plate' && !parts.has(j.to) && !String(j.to).startsWith('@'));
    const FM = conc ? K : J, own = room ? sol.reactions.find((q) => q.hold.key === room.key) : null;
    if (conc) {
      anchors(c.name, { bolts: n, d }, own, /^foot/.test(what) ? 'down' : 'side', fl, j.dir); const w = G.welds.find((q) => q.between.includes(j.key)); FM.look(c.name, (Q) => { if (w) Q.add('weld', 'endFix', weldLine({ length: w.length, w: w.size, fexx: set.fexx }), r.V); Q.open('bend', what === 'foot-angle' ? 'footAngle' : 'footPlate', '', 'foot-plate'); }); return;
    }
    FM.look(c.name, (Q) => {
      const bs = boltStress('A325', { d, thread: 'N' }); if (!bs.ok || !mf || !n) return void Q.open('bolt', 'end', 'J3-1', 'bolt', { d });
      const st = { ...bs, fnv: bs.fnvN }, H = j.H || pf.b, tabs = what === 'tab', a = tabs ? j.eccentric || 0 : 0, ecc = tabs ? conventionalE(a, n) : 0, s = n > 1 ? (H - 3 * d) / (n - 1) : 0, I = s ? s * s * n * (n * n - 1) / 12 : 0, M = r.V * ecc, mx = I ? M * s * (n - 1) / 2 / I : M ? Infinity : 0, Vb = Math.hypot(r.V / n, mx), note = { set: r.set, n };
      if (!Number.isFinite(Vb)) return void Q.open('bolt', 'end', 'M 10', 'one-bolt');
      Q.add('bolt', 'end', B.boltShear({ d, stress: st }), Vb, { vars: note }); Q.add('bearing', 'endPlate', B.bearing({ d, t, fu: mf.fu }), Vb, { vars: note }); const lc = 1.5 * d - (d + 2) / 2; Q.add('tear', 'endPlate', B.tearout({ lc, t, fu: mf.fu }), Vb, { vars: note });
      const webT = tabs ? Z.tw : hostWeb(j.to); if (webT && ms) Q.add('bearing', 'web', B.bearing({ d, t: webT, fu: ms.fu }), Vb, { vars: note });
      Q.add('shear', 'gross', grossShear({ A: H * t, fy: mf.fy }), r.V, { vars: note }); Q.add('shear', 'net', netShear({ A: (H - n * (d + 4)) * t, fu: mf.fu }), r.V, { vars: note });
      if (tabs) { const Mc = flatBar(t, H, mf.fy); Q.add('bend', 'tab', strength('F11-1', Mc.Rn, ...YIELD, Mc.inputs), r.V * a, { unit: 'Nmm', vars: note }); }
      else { let T = 0; stationsFor(c).forEach((x) => { T = Math.max(T, x[e ? x.length - 1 : 0].N); }); if (T > 1) { Q.add('bolt', 'endPull', B.boltBoth({ d, stress: st, frv: r.V / n / B.area(d), method: set.method, Fnv: st.fnv }), T / n, { vars: note }); Q.open('pry', 'endPlate', 'M 9', 'pry'); } }
      const w = G.welds.find((q) => q.between.includes(j.key)); if (w) Q.add('weld', 'endFix', weldLine({ length: w.length, w: w.size, n: w.both ? 2 : 1, fexx: set.fexx }), r.V, { vars: note }); else Q.open('weld', 'endFix', 'J2-4', 'no-joint');
      Q.open('block', 'endPlate', 'J4-5', 'block'); if (String(j.to).startsWith('@')) Q.open('fix', 'building', '', 'building');
    }, { part: c.key });
    assume.add('end-pin');
  }
  /** Plates bolted to the web where a long flight is cut: the bolts on one side of the cut with the bending, the shear and the pull there. */
  function splice(j) {
    const c = F.chains.find((q) => q.kind === 'stringer' && q.lines.some((l) => l.key === j.stringer || j.stringer.startsWith(l.key))), pl = parts.get(j.parts[0]), pp = pl && profileOf(pl.profileName), mp = pp && steelOf(pp, pl.material), ms = steelOf(Z.p, rec.material); if (!c || !mp || !ms) return void J.look({ what: 'joint', n: 0, side: j.kind }, (Q) => Q.open('fix', 'splice', '', 'joint-kind'));
    const p = F.inv(j.p); let s0 = 0, best = null; for (const l of c.lines) { const d = l.b.map((v, i) => v - l.a[i]), t = Math.min(1, Math.max(0, d.reduce((a, v, i) => a + v * (p[i] - l.a[i]), 0) / (l.len * l.len))), off = Math.hypot(...d.map((v, i) => l.a[i] + v * t - p[i])); if (!best || off < best.off) best = { off, s: s0 + t * l.len }; s0 += l.len; }
    const xs = pl.holes || [], mid = xs.reduce((a, h) => a + h.x, 0) / Math.max(1, xs.length), half = xs.filter((h) => h.x > mid), n = half.length, cx0 = half.reduce((a, h) => a + h.x, 0) / n, cy0 = half.reduce((a, h) => a + h.y, 0) / n, I = half.reduce((a, h) => a + (h.x - cx0) ** 2 + (h.y - cy0) ** 2, 0), bs = boltStress('A325', { d: j.d, thread: 'N' });
    if (!n || !I || !bs.ok) return void J.look(c.name, (Q) => Q.open('fix', 'splice', '', 'joint-kind'));
    let w = { v: 0 }; stationsFor(c).forEach((st, i) => { const q = st.reduce((a, b) => (Math.abs(b.s - best.s) < Math.abs(a.s - best.s) ? b : a)), V = Math.abs(q.Vz), M = Math.abs(q.My) + V * (cx0 - mid), N = Math.abs(q.N); for (const h of half) { const v = Math.hypot(N / n + M * Math.abs(h.y - cy0) / I, V / n + M * Math.abs(h.x - cx0) / I); if (v > w.v) w = { v, M: Math.abs(q.My), V, N, set: sets[i].id }; } });
    const H = j.H || pp.b, t = pp.t, rows = new Set(half.map((h) => Math.round(h.y))).size, note = { set: w.set, n };
    J.look(c.name, (Q) => {
      Q.add('bolt', 'splice', B.boltShear({ d: j.d, stress: { ...bs, fnv: bs.fnvN } }), w.v, { vars: note }); Q.add('bearing', 'splice', B.bearing({ d: j.d, t: Math.min(t, Z.tw), fu: Math.min(mp.fu, ms.fu) }), w.v, { vars: note });
      const g = flatBar(t, H, mp.fy), Zn = t * H * H / 4 - half.filter((h) => Math.round(h.x) === Math.round(half[0].x)).reduce((a, h) => a + (j.d + 4) * t * Math.abs(h.y - cy0), 0); Q.add('bend', 'splice', g, w.M || 0, { unit: 'Nmm', vars: note }); Q.add('bend', 'spliceNet', netBending({ Znet: Zn, fu: mp.fu }), w.M || 0, { unit: 'Nmm', vars: note });
      Q.add('shear', 'splice', grossShear({ A: H * t, fy: mp.fy }), w.V || 0, { vars: note }); Q.add('shear', 'spliceNet', netShear({ A: (H - rows * (j.d + 4)) * t, fu: mp.fu }), w.V || 0, { vars: note }); Q.open('block', 'splice', 'J4-5', 'block'); Q.open('bend', 'spliceWeb', 'F13', 'web-holes');
    });
  }
  function hostWeb(k) { const q = parts.get(k), p = q && profileOf(q.profileName); return p ? p.tw || p.t : 0; }
}
