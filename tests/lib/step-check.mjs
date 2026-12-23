/* SPDX-License-Identifier: Apache-2.0 */
/**
 * step-check.mjs — reads the solids of a STEP file on its own, sharing no code with the app, and measures them.
 *   readSolids(text) → { solids: [{ name, faces, bad: [text], volume, box: [[min], [max]], bores }], tree: [{ parent, child, name }], products: [name], placed: [{ name, up, pts }], entities: Map }
 *     bad: an edge not used exactly twice, once each way; a curve that does not pass through its ends; a face turned inside out
 *     volume: by the divergence theorem over the true surfaces (plane, cylinder, cone, torus), from the edge loops alone          bores: { d, at, dir, lo, hi, round }, by the axis of the faces that look inward; round: the whole way about
 */
const V = { add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: (a) => Math.hypot(...a) };
const unit = (a) => { const l = V.len(a); return a.map((v) => v / l); };

function values(s) {   // the parameters of one record: numbers, 'texts', .WORDS., #refs, $ and lists
  let i = 0;
  const list = () => { const out = []; i++; for (;;) { while (/[\s,]/.test(s[i])) i++; if (s[i] === ')') { i++; return out; } if (i >= s.length) throw new Error('open list'); out.push(one()); } };
  const one = () => {
    if (s[i] === '(') return list();
    if (s[i] === "'") { let t = ''; i++; for (;;) { if (s[i] === "'" && s[i + 1] === "'") { t += "'"; i += 2; } else if (s[i] === "'") { i++; return t; } else t += s[i++]; } }
    const m = /^(#\d+|\$|\*|\.[A-Z0-9_]+\.|[-+]?\d[\dEe.+-]*)/.exec(s.slice(i, i + 60)); if (!m) throw new Error('cannot read ' + s.slice(i, i + 30)); i += m[0].length;
    return m[0][0] === '#' || /^[$*.]/.test(m[0]) ? m[0] : Number(m[0]);
  };
  return list();
}

export function readSolids(text) {
  const E = new Map(); for (const m of text.matchAll(/^#(\d+)=([A-Z_0-9]*)(\(.*\));$/gm)) E.set('#' + m[1], { type: m[2], raw: m[3] });
  const get = (id) => { const e = E.get(id); if (!e) throw new Error('no ' + id); if (e.type) e.v ||= values(e.raw); return e; }, P = (id) => get(id).v[1];
  const axes = (id) => { const [, o, z, x] = get(id).v, a = unit(P(z)), r = P(x), u = unit(V.sub(r, a.map((q) => q * V.dot(r, a)))); return { o: P(o), z: a, x: u, y: V.cross(a, u) }; }, at = (A, x, y, z = 0) => V.add(V.add(V.add(A.o, A.x, x), A.y, y), A.z, z);
  /** The points of an edge from its start to its end, close together. */
  function points(id, bad) {
    const e = get(id); if (e.pts) return e.pts;
    const [, a, b, c, same] = e.v, A = P(get(a).v[1]), B = P(get(b).v[1]), g = get(c); let pts;
    if (g.type === 'LINE') pts = [A, B];
    else if (g.type === 'CIRCLE' || g.type === 'ELLIPSE') {
      const X = axes(g.v[1]), r = g.v[2], q = g.type === 'CIRCLE' ? r : g.v[3], ang = (p) => { const d = V.sub(p, X.o); return Math.atan2(V.dot(d, X.y) / q, V.dot(d, X.x) / r); };
      const s = ang(A); let t = ang(B) - s; if (same === '.T.') { while (t <= 1e-9) t += 2 * Math.PI; } else while (t >= -1e-9) t -= 2 * Math.PI;
      const n = Math.max(4, Math.ceil(Math.abs(t) * 160)); pts = Array.from({ length: n + 1 }, (_, i) => at(X, r * Math.cos(s + t * i / n), q * Math.sin(s + t * i / n)));
    } else if (g.type === 'B_SPLINE_CURVE_WITH_KNOTS') {
      if (g.v[1] !== 3 || !g.v[6].every((m, i, l) => m === (i && i < l.length - 1 ? 3 : 4))) throw new Error('a spline of another kind'); const C = g.v[2].map(P); pts = [C[0]];
      for (let i = 0; i + 3 < C.length; i += 3) for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; pts.push([0, 1, 2].map((j) => w[0] * C[i][j] + w[1] * C[i + 1][j] + w[2] * C[i + 2][j] + w[3] * C[i + 3][j])); }
      if (same === '.F.') pts.reverse();
    } else throw new Error('curve ' + g.type);
    if (V.len(V.sub(pts[0], A)) > 1e-3 || V.len(V.sub(pts.at(-1), B)) > 1e-3) bad.push('a curve misses its ends: ' + id + ' ' + g.type);
    return (e.pts = pts);
  }
  function solid(id) {
    const [name, shell] = get(id).v, out = { name, faces: 0, bad: [], volume: 0, box: [[1e99, 1e99, 1e99], [-1e99, -1e99, -1e99]], bores: [] }, used = new Map(), bores = new Map();
    for (const f of get(shell).v[1]) {
      const [, bounds, surf, sense] = get(f).v, S = get(surf), X = axes(S.v[1]), r = S.v[2]; out.faces++;
      let vol = 0, area = 0;
      for (const b of bounds) {
        const [, loop, turn] = get(b).v, loopPts = [];
        const list = get(loop).v[1].map((o) => { const [, , , e, way] = get(o).v; const fwd = (way === '.T.') === (turn === '.T.'); const k = used.get(e) || [0, 0]; k[fwd ? 0 : 1]++; used.set(e, k); const p = points(e, out.bad); return way === '.T.' ? p : [...p].reverse(); });
        list.forEach((p, i) => { const next = list[(i + 1) % list.length]; if (V.len(V.sub(p.at(-1), next[0])) > 1e-3) out.bad.push('a loop is open'); loopPts.push(...p.slice(0, -1)); });
        if (turn === '.F.') loopPts.reverse();
        for (const p of loopPts) for (let i = 0; i < 3; i++) { out.box[0][i] = Math.min(out.box[0][i], p[i]); out.box[1][i] = Math.max(out.box[1][i], p[i]); }
        if (S.type === 'PLANE') { let n = [0, 0, 0]; loopPts.forEach((p, i) => { n = V.add(n, V.cross(V.sub(p, X.o), V.sub(loopPts[(i + 1) % loopPts.length], X.o)), 0.5); }); vol += V.dot(n, X.o) / 3; area += V.dot(n, X.z); for (const p of loopPts) if (Math.abs(V.dot(V.sub(p, X.o), X.z)) > 2e-3) { out.bad.push('off its plane'); break; } continue; }
        const uv = []; let last = 0;
        for (const p of loopPts) {
          const d = V.sub(p, X.o); let a = Math.atan2(V.dot(d, X.y), V.dot(d, X.x)); if (uv.length) while (a - last > Math.PI) a -= 2 * Math.PI; if (uv.length) while (a - last < -Math.PI) a += 2 * Math.PI; last = a;
          const h = V.dot(d, X.z), rad = Math.hypot(V.dot(d, X.x), V.dot(d, X.y)); let w = h;
          const off = S.type === 'CYLINDRICAL_SURFACE' ? rad - r : S.type === 'CONICAL_SURFACE' ? rad - r - h * Math.tan(S.v[3]) : (w = Math.atan2(h, rad - r), Math.hypot(rad - r, h) - S.v[3]);
          if (Math.abs(off) > 0.02) { out.bad.push(S.type + ' off by ' + off.toFixed(4)); }
          if (S.type === 'TOROIDAL_SURFACE' && uv.length) { while (w - uv.at(-1)[1] > Math.PI) w -= 2 * Math.PI; while (w - uv.at(-1)[1] < -Math.PI) w += 2 * Math.PI; }
          uv.push([a, w]);
        }
        const wind = uv[0][0] - last; if (Math.abs(wind) > Math.PI) { out.bad.push('a loop runs round its surface'); continue; }
        for (let i = 0; i < uv.length; i++) {
          const [a, z] = uv[i], [b2, z2] = uv[(i + 1) % uv.length], th = (a + b2) / 2, w = (z + z2) / 2, da = b2 - a, e = V.add(X.x.map((v) => v * Math.cos(th)), X.y, Math.sin(th)), oe = V.dot(X.o, e);
          if (S.type === 'CYLINDRICAL_SURFACE') { vol -= (oe + r) * r * w * da / 3; area -= r * w * da; }
          else if (S.type === 'CONICAL_SURFACE') { const t = Math.tan(S.v[3]), c = Math.cos(S.v[3]), g = V.dot(X.o, V.add(e.map((v) => v * c), X.z, -Math.sin(S.v[3]))) + r * c; const F = (r * w + t * w * w / 2) / c; vol -= g * F * da / 3; area -= F * da; }
          else if (S.type === 'TOROIDAL_SURFACE') { const q = S.v[3], A = oe + r, B = V.dot(X.o, X.z); const F = (y) => A * r * Math.sin(y) - B * r * Math.cos(y) + q * r * y + A * q * (y / 2 + Math.sin(2 * y) / 4) + B * q * Math.sin(y) ** 2 / 2 + q * q * Math.sin(y), G = (y) => r * y + q * Math.sin(y); vol -= q * F(w) * da / 3; area -= q * G(w) * da; }
          else throw new Error('surface ' + S.type);
        }
      }
      if ((area > 0) !== (sense === '.T.')) out.bad.push('a face is inside out: ' + S.type);
      if (S.type === 'CYLINDRICAL_SURFACE' && sense === '.F.') { const z = X.z.map((v) => v * (X.z.find((q) => Math.abs(q) > 1e-6) < 0 ? -1 : 1)), p = V.add(X.o, z, -V.dot(X.o, z)), k = [r, ...p, ...z].map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join(); const q = bores.get(k) || { d: 2 * r, area: 0, at: p, dir: z, lo: 1e99, hi: -1e99 }; q.area += Math.abs(area); bores.set(k, q); for (const b of bounds) for (const o of get(get(b).v[1]).v[1]) for (const p2 of points(get(o).v[3], out.bad)) { const h = V.dot(p2, z); q.lo = Math.min(q.lo, h); q.hi = Math.max(q.hi, h); } }
      out.volume += vol;
    }
    for (const [e, [a, b]] of used) if (a !== 1 || b !== 1) out.bad.push('edge ' + e + ' used ' + a + '/' + b);
    out.bores = [...bores.values()].map((q) => ({ ...q, round: Math.abs(q.area - Math.PI * q.d * (q.hi - q.lo)) < 0.02 * q.area })); return out;
  }
  /** Every placed solid: its name and its corner points where the tree of assemblies puts them. */
  function placed() {
    const kids = new Map(), isKid = new Set(), solidOf = new Map(), link = (id) => { const m = /REPRESENTATION_RELATIONSHIP\('[^']*','[^']*',(#\d+),(#\d+)\)REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION\((#\d+)\)/.exec(E.get(id).raw); return m.slice(1); };
    for (const [id, e] of E) {
      if (e.type === 'CONTEXT_DEPENDENT_SHAPE_REPRESENTATION') { const [child, parent, tr] = link(get(id).v[0]), t = get(tr).v, from = axes(t[2]), to = axes(t[3]); if (!kids.has(parent)) kids.set(parent, []); kids.get(parent).push({ child, move: (p) => { const d = V.sub(p, from.o); return at(to, V.dot(d, from.x), V.dot(d, from.y), V.dot(d, from.z)); } }); isKid.add(child); }
      if (e.type === 'ADVANCED_BREP_SHAPE_REPRESENTATION') solidOf.set(id, get(id).v[1].filter((q) => get(q).type === 'MANIFOLD_SOLID_BREP'));
      if (e.type === 'SHAPE_REPRESENTATION') solidOf.set(id, solidOf.get(id) || []);
    }
    for (const [id, e] of E) if (e.type === 'SHAPE_REPRESENTATION_RELATIONSHIP') { const [, , a, b] = get(id).v; if (solidOf.get(b)?.length) solidOf.set(a, solidOf.get(b)); }
    const out = [], corners = (id) => { const pts = new Set(); for (const f of get(get(id).v[1]).v[1]) for (const b of get(f).v[1]) for (const o of get(get(b).v[1]).v[1]) { const e = get(get(o).v[3]).v; pts.add(e[1]).add(e[2]); } return [...pts].map((v) => P(get(v).v[1])); };
    const walk = (rep, f, up) => { for (const s of solidOf.get(rep) || []) out.push({ name: get(s).v[0], up, pts: corners(s).map(f) }); for (const k of kids.get(rep) || []) walk(k.child, (p) => f(k.move(p)), [...up, rep]); };
    for (const rep of solidOf.keys()) if (!isKid.has(rep) && (kids.get(rep) || []).length) walk(rep, (p) => p, []);
    return out;
  }
  const solids = [], tree = [], products = []; const nameOf = (pd) => get(get(get(pd).v[2]).v[2]).v[0];
  for (const [id, e] of E) { if (e.type === 'MANIFOLD_SOLID_BREP') solids.push(solid(id)); if (e.type === 'PRODUCT') products.push(get(id).v[0]); if (e.type === 'NEXT_ASSEMBLY_USAGE_OCCURRENCE') { const v = get(id).v; tree.push({ parent: nameOf(v[3]), child: nameOf(v[4]), name: v[1] }); } }
  return { solids, tree, products, placed: placed(), entities: E };
}
