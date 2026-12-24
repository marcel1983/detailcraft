// SPDX-License-Identifier: Apache-2.0
/**
 * rail-tube.js: the pieces of a railing: a rail along a line with its bends, miters or elbows, its cope on a post, a plumb post or bar, a cap, a panel. Host-free. Millimetres, model coordinates.
 *
 *   tools(kit) → { rail(o) → [keys], upright(o) → key, cap(o), sheet(o), size(sec) → { p, kind, round, w (across), d (along or high) } }
 *   rail({ key(n), group, role, sec, pts: [{ p, th, style, r, t }], ends: { start, end }, attach, main })   a rail through pts; each bend by its style: 'bent' one piece, 'miter' two pieces joined on the
 *        halving plane, 'elbow' a bought elbow between two pieces. ends: { post: { p, size, turn } } copes or cuts it on a post, { plane: { n, p } } cuts it, none: square
 *   upright({ …, at: [x, y], z0, z1, heading, head: { p, dir, size } (the rail over it), foot: { n, p } })    a post or a bar; its top fits the rail over it, its foot the plane it stands on
 *   sheet({ …, at, x (unit, along), up (unit), n, t, shape (outline: x along, y up from the middle; two points: a disc between them), more })    a flat piece: a panel, a plate, a cap
 * Fields of a part that rail-build.js reads: `saddles` { start, end: { o, x, d } } (round ends that sit on a round tube: a point and the way of its middle line, its size); `line` { pts, r: [] } (bent in one piece);
 * `shape` (a plate's outline), `density` (kg/m3, a bought panel that is not steel).
 */
import { sub, add, mul, dot, len, unit, cross } from './rail-line.js';

/** geom.js frame, and the turn that puts a piece's v along `want`. */
export function frameOf(s, e, rotation = 0) {
  const x = unit(sub(e, s)); let v = Math.abs(x[2]) > 0.999999 ? [1, 0, 0] : unit(sub([0, 0, 1], mul(x, x[2]))), u = cross(v, x);
  if (rotation) { const a = rotation * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); [u, v] = [add(mul(u, c), mul(v, n)), add(mul(u, -n), mul(v, c))]; }
  return { o: s, x, u, v };
}
export const turnTo = (s, e, want) => { const f = frameOf(s, e), a = Math.atan2(-dot(want, f.u), dot(want, f.v)) * 180 / Math.PI; return (Math.round(a * 1e6) / 1e6 + 360) % 360; };

export function tools(kit) {
  const size = (sec) => { const p = kit.prof(sec); if (!p) return null; const pl = p.kind === 'PL'; return { p, kind: p.kind, round: p.kind === 'CHS', w: pl ? p.b : p.width, d: pl ? p.t : p.depth }; };
  /** The end of a rail at a post: its cope on a round one, a cut on the face of a square or flat one. */
  function endAt(e, from, dir) {   // dir: away from the post
    if (!e?.post) return e?.plane ? { plane: e.plane } : {};
    const q = e.post, ax = q.axis || [0, 0, 1];
    if (q.size.round) return { saddle: { o: q.p, x: ax, d: q.size.d } };
    const f = [Math.cos(q.turn), Math.sin(q.turn), 0], g = [-f[1], f[0], 0], a = dot(dir, f), b = dot(dir, g), [n, h] = Math.abs(a) * q.size.w >= Math.abs(b) * q.size.d ? [mul(f, Math.sign(a)), q.size.d / 2] : [mul(g, Math.sign(b)), q.size.w / 2];
    return { plane: { n: mul(n, -1), p: add(q.p, mul(n, h)) } };
  }
  function rail({ key, group, role, sec, pts, ends = {}, attach = null, elbow = 'Rail elbow', more = {} }) {
    const s = size(sec); if (!s) return [];
    const P = pts.map((v) => ({ ...v })), keys = [], last = P.length - 1; let n = 0;
    const emit = (list, a, b, extra = {}) => {   // one piece through list; a, b its ends
      const S0 = list[0].p, E0 = list[list.length - 1].p, d0 = unit(sub(list[1].p, S0)), d1 = unit(sub(E0, list[list.length - 2].p)), planes = {}, saddles = {};
      if (a.plane) planes.start = a.plane; if (b.plane) planes.end = b.plane; if (a.saddle) saddles.start = a.saddle; if (b.saddle) saddles.end = b.saddle;
      const bends = list.slice(1, -1), k = kit.add({ key: key(++n), type: 'stringer', markAs: 'hr', group, role, profileName: sec, material: kit.mat(s.p), start: S0, end: E0, attachTo: keys[0] || attach, ...more,
        ...(Object.keys(planes).length ? { planes } : {}), ...(Object.keys(saddles).length ? { saddles } : {}), ...(bends.length ? { line: { pts: list.map((q) => q.p), r: bends.map((q) => q.r) }, cutLength: len(sub(E0, S0)) } : {}), ...extra });
      if (k) { const before = keys[keys.length - 1]; keys.push(k); if (before) kit.weld({ between: [before, k], kind: 'cjp', size: 0, length: s.round ? Math.PI * s.d : 2 * (s.w + s.d), allRound: true, where: 'rail joint' }); }   // i18n-ignore
      return [d0, d1];
    };
    let from = { ...P[0] }, list = [from], a = endAt(ends.start, P[0].p, unit(sub(P[1].p, P[0].p)));
    for (let i = 1; i < last; i++) {
      const v = P[i], d0 = unit(sub(v.p, P[i - 1].p)), d1 = unit(sub(P[i + 1].p, v.p));
      if (v.style === 'bent') { list.push(v); continue; }
      if (v.style === 'elbow') {
        const A = sub(v.p, mul(d0, v.t)), B = add(v.p, mul(d1, v.t));
        list.push({ p: A }); if (len(sub(A, list[list.length - 2].p)) > 1 || !keys.length) emit(list, a, {}); else keys.push(keys[keys.length - 1]);   // an elbow right after an elbow
        emit([{ p: A }, v, { p: B }], {}, {}, { role: elbow, bought: true, label: `Elbow ${Math.round(v.th * 1800 / Math.PI) / 10} ${sec} R${Math.round(v.r)}` });   // i18n-ignore
        list = [{ p: B }]; a = {}; continue;
      }
      const h = unit(add(d0, d1)); list.push({ p: v.p }); emit(list, a, { plane: { n: h, p: v.p } }); list = [{ p: v.p }]; a = { plane: { n: mul(h, -1), p: v.p } };
    }
    list.push({ p: P[last].p }); emit(list, a, endAt(ends.end, P[last].p, unit(sub(P[last - 1].p, P[last].p))));
    return keys;
  }
  function upright({ key, group, role, sec, at, z0, z1, heading, head, foot, attach = null, type = 'column', holes = [], more = {} }) {
    const s = size(sec); if (!s) return null; const planes = {}, saddles = {}, A = [...at, z0], B = [...at, z1];
    if (foot) planes.start = foot;
    if (head) {
      if (s.round && head.size.round && s.d <= head.size.d + 0.01 && s.p.family !== 'custom') saddles.end = { o: head.p, x: head.dir, d: head.size.d };
      else { const up = unit(sub([0, 0, 1], mul(head.dir, head.dir[2]))); planes.end = { n: up, p: sub(head.p, mul(up, head.size.d / 2)) }; }
    }
    return kit.add({ key, type, markAs: 'hr', group, role, profileName: sec, material: kit.mat(s.p), start: A, end: B, rotation: (heading * 180 / Math.PI + (s.kind === 'PL' && s.w === s.d ? 90 : 0) + 720) % 360, attachTo: attach, holes, ...(Object.keys(planes).length ? { planes } : {}), ...(Object.keys(saddles).length ? { saddles } : {}), ...more });
  }
  function sheet({ key, group, role, at, x, up, n, t, shape, attach = null, holes = [], more = {} }) {
    const xs = shape.map((q) => q[0]), ys = shape.map((q) => q[1]), disc = shape.length === 2, y0 = disc ? shape[0][0] : Math.min(...ys), y1 = disc ? shape[1][0] : Math.max(...ys), my = (y0 + y1) / 2, x0 = Math.min(...xs), L = Math.max(...xs) - x0, w = Math.round((y1 - y0) * 1000) / 1000, S0 = add(add(at, mul(x, x0)), mul(up, my)), E0 = add(S0, mul(x, L)), f = frameOf(S0, E0, turnTo(S0, E0, n)), sg = Math.sign(dot(f.u, up)) || 1;
    return kit.add({ key, type: 'plate', markAs: 'p', group, role, profileName: 'PL' + t + 'x' + w, material: kit.rec.material, start: S0, end: E0, rotation: turnTo(S0, E0, n), attachTo: attach, shape: shape.map(([a, b, c]) => [a - x0, (b - my) * sg, ...(c ? [c * sg] : [])]), holes: holes.map((h) => ({ face: 'plate', x: h.x - x0, y: (h.y - my) * sg, d: h.d })), ...more });
  }
  /** What closes the end of a tube: a disc or a square as thick as t, at p, facing n. */
  function cap({ key, group, sec, p, n, t = 4, attach }) {
    const s = size(sec); if (!s) return null; const up = Math.abs(n[2]) > 0.99 ? null : unit(sub([0, 0, 1], mul(n, n[2]))), x = up ? cross(up, n) : (attach && kit.part(attach) && Math.abs(n[2]) > 0.99 ? [Math.cos((kit.part(attach).rotation || 0) * Math.PI / 180), Math.sin((kit.part(attach).rotation || 0) * Math.PI / 180), 0] : [1, 0, 0]), y = up || cross(n, x), a = s.round ? s.d / 2 : (up ? s.w : s.d) / 2, b = s.round ? a : (up ? s.d : s.w) / 2;
    const k = sheet({ key, group, role: 'Rail end cap', at: add(p, mul(n, t / 2)), x, up: y, n, t, shape: s.round ? [[-a, 0, 1], [a, 0, 1]] : [[-a, -b], [a, -b], [a, b], [-a, b]], attach });   // i18n-ignore
    if (k && attach) kit.weld({ between: [attach, k], size: 3, length: s.round ? Math.PI * s.d : 2 * (s.w + s.d), allRound: true, where: 'cap to rail' });   // i18n-ignore
    return k;
  }
  return { size, rail, upright, sheet, cap };
}
