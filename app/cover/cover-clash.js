/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/cover-clash.js — the sheets, trims, gutters, downspouts and pour stops of roofs, walls and decks in the clash check: their bodies for clash-mesh.js, what of them is meant to touch, and when something goes through a sheet. No DOM. Millimetres.
 *
 *   coverPieces(state, built, { keep, put, marks })    gives `put` (clash-mesh.js) one piece for each element of the IFC (cover-ifc.js): a sheet, a run of trim, a part of a gutter with all its boxes, a leg of a downspout, a run of pour stop.
 *        key    the seed of its GlobalId: 'cover' + 'l1.12.2', 'cover' + 'l1.t.ridge.1', 'cover' + 'l1.g.eave.1' + '/2', 'cover' + 'l1.d.eave.1.2' + '/1', 'cover' + 'l1.t.c1.0'
 *        on     the members that hold its surface        slab   of a deck: its slab        wall, deck        sheet   only of a sheet and a pour stop: { thin, near(box, pad), rough(pad), skins(gap) }
 *        An edge of bent plate is steel and no piece of this. Shear studs are in no group: they go through the deck on purpose
 *   meantToMeet(a, b, built) → may these two touch, whatever the rule
 *   edgePlates(built) → Map(member of an edge of bent plate → the keys of its slab and its deck)        ownEdge(edges, a, b) → is one of these two such a plate, and the other what it closes
 *   sheetMeets(a, b, rule, row) → what between() of clash-dist.js gives, or null        row.ribs: how many pairs came as far as the ribs, or the legs of a stop
 *
 * A sheet is tested in three steps, so that two thousand are quick: the box of the other piece, turned to the sheet; a flat box as deep as the ribs; and only then the folds.
 * It is a clash when something goes THROUGH it: the sheet is taken twice, `gap` further out and `gap` further in, and `gap` shorter at its four sides, and both have to be cut. What lies against it or presses it from one side is never told,
 * and how deep it is in has no meaning: such an item says `through`. A thing thinner than twice the gap that lies exactly in the sheet is not seen.
 */
import { pieceBody, foldsOf } from './body.js';
import { pointAt } from './cover-rec.js';
import { pieceId, coverMarks } from './marks.js';
import { trimBody } from './trim-body.js';
import { boxesOf, pipeBoxes } from './gutter-body.js';
import { stopBody, stopSkin } from './stop-body.js';
import { shapeName, trimName, drainName, pipeName, stopName } from './cover-words.js';
import { cross } from '../geom.js';
import { solid, between, cuts } from '../clash-dist.js';
import { inBox, alongRay, rayTri } from '../rmod-tree.js';

export const FOOT = 25;   // mm a plate of a member may stand over the foot of a wall sheet: the base plates of door jambs, where the sheet is cut on site. Our proposal, no value of a table
const STEEL = new Set(['members', 'plates', 'stairs']), OURS = new Set(['sheets', 'trims', 'gutters', 'stops']), E = 1e-6;

/** Faces of any number of corners → triangles. */
function soup(faces) { const pos = [], idx = []; for (const Q of faces) { const b = pos.length / 3; for (const p of Q) pos.push(p[0], p[1], p[2]); for (let i = 1; i + 1 < Q.length; i++) idx.push(b, b + i, b + i + 1); } return { pos, idx }; }
const shut = (A, B) => [A, B, ...[0, 1, 2, 3].map((i) => [A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]])];
const boxFaces = ({ c, ax, h }) => { const at = (i, j, k) => c.map((v, q) => v + ax[0][q] * h[0] * i + ax[1][q] * h[1] * j + ax[2][q] * h[2] * k), ring = (k) => [at(-1, -1, k), at(1, -1, k), at(1, 1, k), at(-1, 1, k)]; return shut(ring(-1), ring(1)); };
const areaOf = ({ pos, idx }) => { let s = 0; const P = (i) => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]; for (let i = 0; i < idx.length; i += 3) { const a = P(idx[i]), b = P(idx[i + 1]), c = P(idx[i + 2]); s += Math.hypot(...cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]))) / 2; } return s; };
const spanOf = (all) => ({ lo: [0, 1, 2].map((k) => Math.min(...all.map((q) => q[k]))), hi: [0, 1, 2].map((k) => Math.max(...all.map((q) => q[k]))) });

/** The folds of a piece with g taken off at its two sides and at every end of its ribs, those at an opening too. */
function shorter(faces, p, g) {
  const lo = p.u0 + g, hi = p.u1 - g, out = [];
  for (const [a, b, c, d] of faces) {   // a and b at its lower end, d and c at its upper one
    const flat = b[0] - a[0] > E, at = (x, y, u) => { const k = (u - x[0]) / (y[0] - x[0]); return [u, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]; }, u0 = Math.max(a[0], lo), u1 = Math.min(b[0], hi); if (flat ? u1 - u0 < E : a[0] < lo || a[0] > hi) continue;
    const Q = flat ? [at(a, b, u0), at(a, b, u1), at(d, c, u1), at(d, c, u0)] : [a, b, c, d].map((q) => [...q]); Q[0][1] += g; Q[1][1] += g; Q[2][1] -= g; Q[3][1] -= g;
    if (Q[3][1] <= Q[0][1] && Q[2][1] <= Q[1][1]) continue; for (const [i, j] of [[0, 3], [1, 2]]) if (Q[j][1] < Q[i][1]) Q[i][1] = Q[j][1] = (Q[i][1] + Q[j][1]) / 2; out.push(Q);
  }
  return out;
}

export function coverPieces(state, built, { keep = () => true, put, marks = false }) {
  const covers = built.covers; if (!covers?.size) return; const marked = marks ? coverMarks(state, built).of : new Map();
  for (const m of covers.values()) {
    if (!keep(m.w.phase)) continue; const { u, s } = m.plane, n = cross(u, s), W = ([a, b, h]) => pointAt(m.plane, [a, b]).map((v, i) => v + n[i] * h), pieces = m.laid.pieces, hs = pieces.length ? foldsOf(m.shape, 0, m.shape.cover).flatMap((f) => [f[1], f[3]]) : [], low = Math.min(0, ...hs), top = Math.max(0, ...hs), thin = top - low < 1;
    const on = new Set(m.supports.flatMap((q) => q.ids || [q.id])), base = { ref: { kind: 'cover', id: m.id }, host: 'cover' + m.id, on, wall: m.kind === 'wall', deck: m.kind === 'deck', slab: m.w.on?.slab || null }, of = (group, key, of, name) => { const mark = marked.get(pieceId(m, { key: of })) || ''; return { key: 'cover' + pieceId(m, { key }), group, name, mark, sort: mark, ...base }; };
    for (const p of pieces) {
      const C = (h, g = 0) => [[p.u0 - g, p.s0 - g, h], [p.u1 + g, p.s0 - g, h], [p.u1 + g, p.s1 + g, h], [p.u0 - g, p.s1 + g, h]].map(W), faces = () => pieceBody(m, p, true), mid = W([(p.u0 + p.u1) / 2, (p.s0 + p.s1) / 2, (low + top) / 2]), half = [(p.u1 - p.u0) / 2, (p.s1 - p.s0) / 2, (top - low) / 2]; let rough = null, skins = null;
      put({ ...of('sheets', p.key, p.key, shapeName(m.w.shape, state.coverShapes)), faces: true, volume: (mesh) => areaOf(mesh) * (m.t || 0), sheet: { thin,
        near: ({ lo, hi }, pad) => [u, s, n].every((x, k) => { let d = 0, r = 0; for (let i = 0; i < 3; i++) { d += x[i] * ((lo[i] + hi[i]) / 2 - mid[i]); r += Math.abs(x[i]) * (hi[i] - lo[i]) / 2; } return Math.abs(d) <= r + half[k] + pad; }),
        rough: (pad) => { if (rough?.pad !== pad) { const q = soup(shut(C(low - pad), C(top + pad))); rough = { pad, S: solid(q.pos, q.idx) }; } return rough.S; },
        skins: (g) => { if (skins?.g !== g) { const F = shorter(faces(), p, g); skins = { g, S: [g, -g].map((k) => { const q = soup(F.map((Q) => Q.map(([a, b, h]) => W([a, b, h + k])))); return solid(q.pos, q.idx, { closed: false }); }) }; } return skins.S; },
      } }, () => soup(faces().map((Q) => Q.map(W))), spanOf([...C(low), ...C(top)]));
    }
    for (const q of m.trims || []) { if (!q.n || !(q.legs?.length || q.rib)) continue; put({ ...of('trims', q.key, q.key + '.1', trimName(q.trim, state.trimShapes)), faces: true, volume: (mesh) => areaOf(mesh) * (q.t || 0) }, () => soup(trimBody(q, m.shape?.depth || 0, covers.get(q.mate?.id)?.shape?.depth ?? null).faces)); }
    for (const g of m.gutters || []) {
      g.parts.forEach((p, i) => put(of('gutters', g.key + '/' + (i + 1), g.key + '.1', drainName(g.rec)), () => soup(boxesOf({ ...g, parts: [p] }).flatMap(boxFaces))));
      for (const d of g.downs) if (d.legs.length) pipeBoxes(g, d).forEach((b, i) => put(of('gutters', d.key + '/' + (i + 1), d.key + '.1', pipeName(d.pipe)), () => soup(boxFaces(b))));
    }
    for (const q of m.stops || []) {
      if (q.kind === 'plate' || !(q.len > 0.001)) continue; const { faces } = stopBody(q), all = faces.flat(), d = q.b.map((v, i) => (v - q.a[i]) / q.len), ax = [d, q.in, [0, 0, 1]], on2 = ax.map((x) => { const v = all.map((p) => x[0] * p[0] + x[1] * p[1] + x[2] * p[2]); return [Math.min(...v), Math.max(...v)]; }), half = on2.map(([a, b]) => (b - a) / 2), mid = on2.map(([a, b]) => (a + b) / 2), c = [0, 1, 2].map((i) => ax.reduce((v, x, k) => v + x[i] * mid[k], 0)); let rough = null, skins = null;
      put({ ...of('stops', q.key, q.key + '.1', stopName(q)), on: new Set([...on, ...q.beams]), faces: true, volume: (mesh) => areaOf(mesh) * (q.t || 0), sheet: { thin: true,
        near: ({ lo, hi }, pad) => ax.every((x, k) => { let v = 0, r = 0; for (let i = 0; i < 3; i++) { v += x[i] * ((lo[i] + hi[i]) / 2 - c[i]); r += Math.abs(x[i]) * (hi[i] - lo[i]) / 2; } return Math.abs(v) <= r + half[k] + pad; }),
        rough: (pad) => { if (rough?.pad !== pad) { const b = soup(boxFaces({ c, ax, h: half.map((h) => h + pad) })); rough = { pad, S: solid(b.pos, b.idx) }; } return rough.S; },
        skins: (g) => { if (skins?.g !== g) skins = { g, S: [-g, g].map((k) => { const b = soup(stopSkin(q, k, g)); return solid(b.pos, b.idx, { closed: false }); }) }; return skins.S; },
      } }, () => soup(faces), spanOf(all));
    }
  }
}

/** Is it a column of steel, or the web or a flange of one that is welded of plates. */
const isColumn = (p, built) => p?.type === 'column' || (!!p?.builtRole && built.byId.get(p.attachTo)?.type === 'column');

export function meantToMeet(a, b, built) {
  const [c, x] = OURS.has(a.group) ? [a, b] : [b, a]; if (!OURS.has(c.group)) return false; if (OURS.has(x.group)) return true;   // trims lie on sheets, and two surfaces meet at every corner
  if (x.group === 'concrete') return c.deck && !!c.slab && x.key === 'rc' + c.slab; if (!STEEL.has(x.group) || c.group === 'gutters') return false; if (x.member && c.on.has(x.member)) return true;
  if (c.deck && isColumn(built.byId.get(x.part), built)) return true;   // the deck is cut round the columns that go on up, on site: every floor has them
  return !!c.sheet && c.wall && x.group === 'plates' && !!built.byId.get(x.part)?.attachTo && x.box.hi[2] - c.box.lo[2] <= FOOT;
}

/** The plates that a person had made along an edge of a slab are steel like any other, but what they close is not in their way: the slab, its deck and the stops beside them. */
export function edgePlates(built) { const out = new Map(); for (const m of built.covers?.values() || []) for (const q of m.stops || []) if (q.kind === 'plate') for (const id of q.ids) out.set(id, new Set(['rc' + m.slab, 'cover' + m.id])); return out; }
export const ownEdge = (edges, a, b) => !!edges.size && [[a, b], [b, a]].some(([p, x]) => !!p.member && !!x.host && !!edges.get(p.member)?.has(x.host));

/** The middle of where the two cross: the edges of each through the faces of the other. null: none was found. */
function meeting(A, B) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], P = (S, i) => { const k = 3 * S.idx[i]; return [S.pos[k], S.pos[k + 1], S.pos[k + 2]]; };
  for (const [X, Y] of [[A, B], [B, A]]) {
    let left = 4000; inBox(X.tree, Y.lo, Y.hi, (t) => {
      for (let j = 0; j < 3; j++) { const p = P(X, 3 * t + j), q = P(X, 3 * t + (j + 1) % 3), L = Math.hypot(...q.map((v, k) => v - p[k])); if (!(L > 0)) continue; const d = q.map((v, k) => (v - p[k]) / L); alongRay(Y.tree, p, d, (i, far) => { const h = rayTri(p, d, Y.pos, Y.idx[3 * i], Y.idx[3 * i + 1], Y.idx[3 * i + 2]); if (h && h[0] <= L) for (let k = 0; k < 3; k++) { const w = p[k] + d[k] * h[0]; lo[k] = Math.min(lo[k], w); hi[k] = Math.max(hi[k], w); } return far; }, L); }
      return --left <= 0;
    });
  }
  return lo[0] <= hi[0] ? lo.map((v, k) => (v + hi[k]) / 2) : null;
}

export function sheetMeets(a, b, rule, row = {}) {
  const [c, x] = a.sheet ? [a, b] : [b, a], clear = rule.kind === 'clear', far = clear ? rule.gap : 0, pad = !clear && c.sheet.thin ? rule.gap : 0; row.ribs ??= 0; if (!c.sheet.near(x.box, far + pad + 0.01)) return null;
  const S = x.solid(), q = between(c.sheet.rough(pad), S, { near: far, tol: 0.01 }); if (!q || !(clear || q.d < 0 || q.cross)) return null; row.ribs++;
  if (clear) return between(a.solid(), b.solid(), { near: rule.gap, tol: 0.01 });
  const [out, into] = c.sheet.skins(rule.gap), one = cuts(out, S); if (!one || !cuts(into, S)) return null; const at = meeting(c.solid(), S) || one; return { d: 0, at, pa: at, pb: at, through: true };
}
