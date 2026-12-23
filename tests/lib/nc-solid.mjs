/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-solid.mjs — a test's own reader of DSTV NC files, written from the text of the standard alone (7th edition, July 1998). It shares no code with
 * the app: it has its own lines, arcs and geometry, so a mistake in the app's writer is not hidden by the app's reader.
 *
 *   solid(text) → { head, code, L, size, walls, angles, steel(X, Y, Z) → is there steel, rows(type), ka, sc, marks }
 * X, Y, Z are those of p. 7: X along the piece, Y from the bottom (u) to the top (o), Z from behind (h) to the front (v).
 */
const TAU = Math.PI * 2;
/** Fields of a line: a letter ends a number and starts a flag (p. 5). */
function cells(line) {
  const out = []; let s = line.trim(), face = null;
  const f = s.match(/^([ovuh])(?=[\s\d.+-])/); if (f) { face = f[1]; s = s.slice(1); }
  for (const m of s.matchAll(/([+-]?\d*\.?\d+)([a-z]?)/g)) out.push({ v: parseFloat(m[1]), f: m[2] });
  return { face, n: out.map((c) => c.v), f: out.map((c) => c.f), raw: line };
}
/** From a to b along a circle of radius |R|, + counter-clockwise, at most half a turn (p. 13). */
function arc(a, b, R) {
  const dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy), r = Math.max(Math.abs(R), c / 2), h = Math.sqrt(r * r - c * c / 4), s = Math.sign(R);
  const o = [(a[0] + b[0]) / 2 - s * h * dy / c, (a[1] + b[1]) / 2 + s * h * dx / c], a0 = Math.atan2(a[1] - o[1], a[0] - o[0]); let d = Math.atan2(b[1] - o[1], b[0] - o[0]) - a0;
  while (s * d < 0) d += s * TAU; while (s * d > TAU) d -= s * TAU;
  const n = Math.max(2, Math.ceil(Math.abs(d) / 0.04)); return Array.from({ length: n }, (_, i) => [o[0] + r * Math.cos(a0 + d * i / n), o[1] + r * Math.sin(a0 + d * i / n)]);
}
const inside = (l, x, y) => { let k = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < l[i][0] + (y - l[i][1]) * (l[j][0] - l[i][0]) / (l[j][1] - l[i][1])) k = !k; return k; };
export const turn = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export function solid(text) {
  const lines = text.split('\r\n'); if (lines[0] !== 'ST' || lines.at(-2) !== 'EN' || lines.at(-1) !== '') throw new Error('ST … EN');
  const head = [], blocks = []; let i = 1;
  for (; head.length < 24; i++) if (!lines[i].startsWith('**')) { if (!lines[i].startsWith('  ')) throw new Error('header line ' + i + ': ' + lines[i]); head.push(lines[i].slice(2).trim()); }
  for (; i < lines.length - 1; i++) { if (/^[A-Z][A-Z0-9]$/.test(lines[i])) blocks.push({ type: lines[i], rows: [] }); else if (lines[i].startsWith('  ')) blocks.at(-1).rows.push(lines[i]); else throw new Error('line ' + i + ': ' + lines[i]); }
  const num = head.slice(8, 20).map((v) => parseFloat(v)); if (num.some((v) => !Number.isFinite(v)) || /NaN|undefined|Infinity/.test(text)) throw new Error('a number that is none');
  const [L, h, b, tf, tw, rad, , , ...angles] = num, code = head[7], walls = new Map(), wall = (k) => { if (!walls.has(k)) walls.set(k, { ak: [], ik: [], bo: [], ko: [], prep: [] }); return walls.get(k); };
  for (const B of blocks) {
    if (['AK', 'IK', 'KO', 'PU'].includes(B.type)) {
      let face = null; const p = B.rows.map((r) => { const c = cells(r); if (c.face) face = c.face; return c; }), a = p[0].n, z = p.at(-1).n;
      if (a[0] !== z[0] || a[1] !== z[1]) throw new Error(B.type + ' is not closed');
      if (new Set(p.slice(0, -1).map((c) => c.n[0] + '/' + c.n[1])).size !== p.length - 1) throw new Error(B.type + ': a point twice');
      const loop = []; p.slice(0, -1).forEach((c, k) => { const n = p[k + 1].n, R = c.n[2] || 0; if (R) loop.push(...arc(c.n, n, R)); else loop.push([c.n[0], c.n[1]]); });
      const s = turn(loop); if ((B.type === 'IK') === (s > 0)) throw new Error(B.type + ' runs the wrong way');
      const W = wall(face); if (B.type === 'AK') { W.ak.push(loop); p.slice(0, -1).forEach((c, k) => { if (c.n.length > 3) W.prep.push({ a: c.n.slice(0, 2), b: p[k + 1].n.slice(0, 2), v: c.n.slice(3) }); }); } else if (B.type === 'IK') W.ik.push(loop); else W.ko.push({ type: B.type, loop });
    } else if (B.type === 'BO') for (const r of B.rows) { const c = cells(r), [x, y, d, , w = 0, hh = 0, g = 0] = c.n; if (c.f[3] && c.f[3] !== 'l') throw new Error('hole flag ' + c.f[3]); const a = g * Math.PI / 180; wall(c.face).bo.push({ x, y, d, dx: w * Math.cos(a) - hh * Math.sin(a), dy: w * Math.sin(a) + hh * Math.cos(a) }); }
  }
  const rows = (type) => blocks.filter((B) => B.type === type).flatMap((B) => B.rows), pr = rows('PR').map((r) => { const m = r.trim().match(/^([+-])\s+(.*)$/); return { s: m[1], p: m[2].trim().split(/\s+/).map(Number) }; });
  const sec = pr.filter((q) => q.s === '+').map((q) => q.p.slice(0, 2)), sc = rows('SC').map((r) => r.trim().split(/\s+/).map(Number)), ka = rows('KA').map((r) => r.trim().split(/\s+/).map(Number));
  if (sec.length && (sec[0][0] !== sec.at(-1)[0] || sec[0][1] !== sec.at(-1)[1])) throw new Error('PR is not closed');
  const drilled = (W, x, y) => W.bo.some((q) => { const l2 = q.dx * q.dx + q.dy * q.dy, t = l2 ? Math.max(0, Math.min(1, ((x - q.x) * q.dx + (y - q.y) * q.dy) / l2)) : 0; return Math.hypot(x - q.x - t * q.dx, y - q.y - t * q.dy) < q.d / 2; });
  /** Steel of one face's plate at its x, y. A face the file leaves out is whole. */
  const plate = (k, x, y, w) => { const W = walls.get(k); if (!W) return x > 0 && x < L && y > 0 && y < w; if (W.ak.length ? !W.ak.some((l) => inside(l, x, y)) : !(x > 0 && x < L && y > 0 && y < w)) return false; return !W.ik.some((l) => inside(l, x, y)) && !drilled(W, x, y); };
  const seam = Number((text.match(/Y=0 AT (\d+) DEG/) || [])[1]);
  function steel(X, Y, Z) {
    if (code === 'I') { if (Y > h - tf) return plate('o', X, Z, b); if (Y < tf) return plate('u', X, Z, b); return Math.abs(Z - b / 2) < tw / 2 && plate('v', X, Y, h); }
    if (code === 'U') { if (Y > h - tf) return plate('o', X, Z, b); if (Y < tf) return plate('u', X, Z, b); return Z < tw && plate('v', X, Y, h); }
    if (code === 'L') return Z < tw ? plate('v', X, Y, h) : Y < tf && plate('u', X, Z, b);
    if (code === 'T') return Z < tf ? plate('v', X, Y, b) : Math.abs(Y - b / 2) < tw / 2 && plate('u', X, Z, h);
    if (code === 'M') { if (Y > h - tf) return plate('o', X, Z, b); if (Y < tf) return plate('u', X, Z, b); return (Z < tw && plate('h', X, Y, h)) || (Z > b - tw && plate('v', X, Y, h)); }
    if (code === 'B') {   // its bevels (p. 14): +Phi takes the front off above the size Y, −Phi the back under it; measured square to the edge
      if (!(Z > 0 && Z < tw && plate('v', X, Y, h))) return false;
      return !(walls.get('v')?.prep || []).some((q) => { const l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), off = Math.abs((X - q.a[0]) * (q.b[1] - q.a[1]) - (Y - q.a[1]) * (q.b[0] - q.a[0])) / l; for (let i = 0; i < q.v.length; i += 2) { const [phi, y] = [q.v[i], q.v[i + 1]], deep = phi > 0 ? Z - y : tw - y - Z; if (deep > 0 && off < deep * Math.tan(Math.abs(phi) * Math.PI / 180)) return true; } return false; });
    }
    if (code === 'RO') {   // y round the outside from the line the file names (degrees from the top by the front), up at the front
      const R = h / 2, y = Y - R, z = Z - R, r = Math.hypot(y, z); if (r > R || r < R - tw) return false;
      let a = Math.atan2(y, z) - (90 - seam) * Math.PI / 180; a = ((a % TAU) + TAU) % TAU;
      const W = walls.get('v'); if (!W.ak.some((l) => inside(l, X, a * R)) || W.ik.some((l) => inside(l, X, a * R))) return false;
      return !W.bo.some((q) => { const g = a - q.y / R, across = r * Math.sin(g), t = q.dx ? Math.max(0, Math.min(1, (X - q.x) / q.dx)) : 0; return Math.cos(g) > 0 && Math.hypot(X - q.x - t * q.dx, across) < q.d / 2; });
    }
    if (code === 'SO') {
      if (!inside(sec.slice(0, -1), Y, Z)) return false;
      if (sc.length ? sc.some((c) => (X - c[0]) * c[3] + (Y - c[1]) * c[4] + (Z - c[2]) * c[5] > 0) : X < 0 || X > L) return false;
      const flat = (k, x, y) => walls.has(k) && drilled(walls.get(k), x, y);
      return !((Y < tf && flat('u', X, Z)) || (Y > h - tf && flat('o', X, Z)) || (Y > tf && Y < h - tf && flat('v', X, Y)));
    }
    throw new Error('code ' + code);
  }
  return { head, code, L, h, b, tf, tw, rad, angles, walls, steel, rows, ka, sc, blocks: blocks.map((B) => B.type), seam };
}
