/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-diff.js — what changed between two revisions of a reference model: pieces new, gone, moved, or with another shape. No DOM.
 *
 *   compareModels(was, now, { was: { k, up }, now: { k, up } }) → { state: 'ok', by: 'id' | 'place', news: Set(i of now), moved: Map(i of now → mm), shape: Set(i of now), words: Set(i of now),
 *     gone: Set(i of was), to: Map(i of now → i of was), same, off: [x, y, z] | null }
 * The same piece is the one with the same GlobalId; where the file has none, one with the same name and type in the same place, then with the same name and shape nearest by. `off`: when most of
 * the pieces went the same way, that way in mm: the file's zero changed, more likely than all of its pieces.
 */
const GID = /^[0-3][0-9A-Za-z_$]{21}$/, TOL = 1;   // mm
export function compareModels(was, now, { was: W, now: N }) {
  const A = facts(was, W), B = facts(now, N), byId = share(was) > 0.5 && share(now) > 0.5, to = new Map(), left = new Set(Array.from({ length: was.n }, (_, i) => i));
  if (byId) { const k = new Map(was.keys.map((x, i) => [x, i])); now.keys.forEach((x, i) => { const j = k.get(x); if (j !== undefined) { to.set(i, j); left.delete(j); } }); }
  else {
    const by = new Map(); for (let j = 0; j < was.n; j++) { const k = label(was, j); (by.get(k) || by.set(k, []).get(k)).push(j); }
    const rest = [];
    for (let i = 0; i < now.n; i++) { const j = (by.get(label(now, i)) || []).slice(0, 2000).find((q) => left.has(q) && far(A.mid(q), B.mid(i)) < TOL && far(A.size(q), B.size(i)) < TOL); if (j === undefined) rest.push(i); else { to.set(i, j); left.delete(j); } }
    let budget = 4e6;   // then the nearest one with the same name
    for (const i of rest) { let best = -1, d = Infinity; for (const j of by.get(label(now, i)) || []) { if (!left.has(j) || --budget < 0) continue; const e = far(A.mid(j), B.mid(i)) + 10 * far(A.size(j), B.size(i)); if (e < d) { d = e; best = j; } } if (best >= 0 && (was.names[best] || d < 1000)) { to.set(i, best); left.delete(best); } }
  }
  const news = new Set(), moved = new Map(), shape = new Set(), words = new Set(), ways = new Map(); let same = 0;
  for (let i = 0; i < now.n; i++) {
    const j = to.get(i); if (j === undefined) { news.add(i); continue; } const a = A.mid(j), b = B.mid(i), d = far(a, b); let any = false;
    const tol = Math.max(TOL, 1e-6 * Math.hypot(...B.size(i))), va = A.vol(j), vb = B.vol(i);
    if (far(A.size(j), B.size(i)) > tol || Math.abs(va - vb) > 1e-3 * Math.max(va, vb) + 1) { shape.add(i); any = true; }
    if (d > tol) { if (!shape.has(i) || d > 0.51 * far(A.size(j), B.size(i)) + tol) { moved.set(i, d); any = true; const k = b.map((v, q) => Math.round((v - a[q]) / 2)).join(); ways.set(k, (ways.get(k) || 0) + 1); } }
    if (was.names[j] !== now.names[i] || said(was, j) !== said(now, i)) { words.add(i); any = true; }
    if (!any) same++;
  }
  const top = [...ways].sort((p, q) => q[1] - p[1])[0], off = top && top[1] > 0.6 * to.size && to.size > 1 ? top[0].split(',').map((v) => 2 * v) : null;
  return { state: 'ok', by: byId ? 'id' : 'place', news, moved, shape, words, gone: left, to, same, off };
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const share = (f) => { let n = 0; const most = Math.min(f.n, 500); for (let i = 0; i < most; i++) if (GID.test(f.keys[i])) n++; return most ? n / most : 0; };
const label = (f, i) => f.names[i] + '\u0001' + f.groups.type[f.of.type[i]];
const said = (f, i) => f.groups.type[f.of.type[i]] + '\u0001' + f.groups.layer[f.of.layer[i]] + '\u0001' + f.setsOf[i].map((s) => f.sets[s].name + JSON.stringify(f.sets[s].rows)).join('\u0001');
/** Its middles, sizes and volumes in mm, in the file's own directions with z up: two revisions of one place compare whatever the place is. */
function facts(f, { k, up }) { const turn = (v) => (up === 'y' ? [v[0] * k, -v[2] * k, v[1] * k] : [v[0] * k, v[1] * k, v[2] * k]), B = f.box, o = f.origin; return { mid: (i) => turn([0, 1, 2].map((a) => (B[6 * i + a] + B[6 * i + a + 3]) / 2 + o[a])), size: (i) => turn([0, 1, 2].map((a) => B[6 * i + a + 3] - B[6 * i + a])).map(Math.abs), vol: (i) => f.vol[i] * k ** 3 }; }
