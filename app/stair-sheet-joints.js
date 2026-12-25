/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-sheet-joints.js — the joints of a stair (steelstair/stair-joint.js G.joints), one detail of each kind, two views each, as many to a sheet as fit. No DOM.
 *   jointSheets(X) → [sheet]        X as stair-sheet.js makes it
 *   jointKinds(X)  → [{ j, own, at: [where …] }]      joints alike together: made of the same parts by mark, between the same pieces, or the same mirrored
 */
import { t } from './i18n.js';
import { add, sub, mul, dot, cross, norm } from './geom.js';
import { cornersOf } from './stair-sheet-more.js';
import { railJoints } from './stair-sheet-rail.js';
import { plateText, lenText, sizeText, holeText } from './dim-style.js';
import { sheetScale } from './sheet-context.js';
import { boltSolids, partSolid } from './solidview.js';
import { hardware } from './bolt-size.js';
import { boltLen } from './bolt-text.js';

/** An anchor: its nut on the plate, the rod over it, and the rod with the nut at its end in the concrete. */
const anchorSolids = (b) => [...boltSolids({ ...b, head: add(b.head, mul(b.axis, b.proj)), length: b.length - b.proj, grip: b.length - b.proj - (hardware(b)?.nut || 0.9 * b.d) }), boltSolids({ ...b, length: b.proj })[1]];

const Z = [0, 0, 1], TOP = { 'rail-base': 1, 'rail-post': 1, 'rail-arm': 1, 'rail-wall': 1, 'rail-end': 1, 'rail-cast': 1, 'foot-angle': 1, 'foot-plate': 1, base: 1, 'hanger-top': 1, cap: -1 };
const idOf = (X, key) => (key?.[0] === '@' ? key.slice(1) : X.st.id + '.' + key);

export function jointKinds(X) {
  const { ctx: { built, marks }, G } = X, by = new Map(), mark = (key) => { const p = built.byId.get(idOf(X, key)); return p ? marks.partMark.get(p.id) || p.profileName : key || ''; }, section = (key) => built.byId.get(idOf(X, key))?.profileName || key || '';
  for (const j of [...(G.joints || []), ...railJoints(X)]) {
    const main = j.stringer || j.on, s = built.byId.get(idOf(X, main)), k = JSON.stringify([j.kind, j.parts.map(mark).sort(), section(main), section(j.to), j.bolts, j.d, j.t, j.weld, j.site, Math.round(j.L || 0), Math.round(j.H || 0), s ? Math.round(Math.abs(s.frame.x[2]) * 200) : 0]);
    if (j.where) { const q = by.get(k) || by.set(k, { j, n: 0, at: new Map() }).get(k); q.n++; q.at.set(j.where, (q.at.get(j.where) || 0) + 1); continue; }
    const n = j.flight ? G.flights.find((f) => f.id === j.flight).n : G.landings.find((l) => l.id === j.land).n, where = t(j.flight ? 'sheet.st.at.flight' : 'sheet.st.at.land', { n }), q = by.get(k) || by.set(k, { j, n: 0, at: new Map() }).get(k); q.n++; q.at.set(where, (q.at.get(where) || 0) + 1);
  }
  return [...by.values()].map((q) => ({ j: q.j, n: q.n, at: [...q.at].map(([w, n]) => w + (n > 1 ? ' ×' + n : '')) }));
}

/** What a detail is drawn from: drawings.js detailView's `g`, and its two views. */
function detailOf(X, j) {
  const { ctx: { built }, st, own, G } = X, find = (key) => built.byId.get(idOf(X, key)), plates = j.parts.map(find).filter(Boolean), mains = [...new Set([j.stringer || j.on, j.to, j.brace].map(find).filter(Boolean))].filter((p) => !plates.includes(p)), all = [...own, ...mains.filter((p) => p.stair !== st.id)];
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; const take = (p) => { lo = lo.map((v, i) => Math.min(v, p[i])); hi = hi.map((v, i) => Math.max(v, p[i])); };
  const some = j.box ? [] : j.kind === 'gusset' ? plates.filter((p) => Math.hypot(...sub(mul(add(p.start, p.end), 0.5), j.p)) < 250) : plates; const nuts = j.kind === 'hanger' ? G.hard.filter((h) => h.on === j.on) : [];
  for (const p of some) cornersOf(p).forEach(take); if (j.box) j.box.forEach(take); else if (!some.length) { take(add(j.p, [-60, -60, -j.H / 2 || -60])); take(add(j.p, [60, 60, j.H / 2 || 60])); }
  const inBox = (p, m) => p.every((v, i) => v > lo[i] - m && v < hi[i] + m), bolts = built.bolts.filter((b) => (!j.rail || ['rail-base', 'rail-plate', 'rail-wall'].includes(j.kind)) && b.stair === st.id && inBox(add(b.head, mul(b.axis, (b.kind === 'ANCHORBOLT' ? b.proj : 0) + (b.grip || 0) / 2)), 12)), o = mul(add(lo, hi), 0.5);
  const face = norm([j.face[0], j.face[1], 0]), N1 = Math.hypot(...face) > 0.5 ? face : norm([j.dir[0], j.dir[1], 0]), R1 = cross(Z, N1), top = TOP[j.kind], N2 = top ? [0, 0, top] : ['edge', 'plate', 'hanger'].includes(j.kind) ? norm(cross(Z, N1)) : mul(norm([j.dir[0], j.dir[1], 0]), j.kind === 'gusset' && mains[0] && dot(sub(j.p, mains[0].start), j.dir) > 0 ? 1 : -1), R2 = top ? mul(R1, 1) : cross(Z, N2), U2 = top ? cross(N2, R2) : Z;
  const solids = all.map(partSolid), heads = bolts.flatMap((b) => (b.kind === 'ANCHORBOLT' ? anchorSolids(b) : boltSolids(b))).concat(nuts.map((h) => boltSolids({ d: h.d, head: h.at, axis: [0, 0, -1], grip: 0, length: h.d })[2])), pts = some.flatMap(cornersOf), M = j.kind === 'base' ? 45 : j.kind === 'cap' || j.box ? 60 : 75;
  const view = (R, U, N, near) => { const at = (p) => { const q = sub(p, o); return [dot(q, R), dot(q, U), dot(q, N)]; }, c = (pts.length ? pts : [lo, hi]).map(at), e = bolts.flatMap((b) => [b.head, add(b.head, mul(b.axis, b.kind === 'ANCHORBOLT' ? b.proj + b.grip + 20 : b.length))]).map(at), l = [...c, ...e], w = [0, 1].flatMap((i) => [Math.min(...l.map((p) => p[i])) - M, Math.max(...l.map((p) => p[i])) + M]); return { R, U, N, win: w, near: near(c, e), far: Math.min(...l.map((p) => p[2])) - 400, solids: [...solids, ...heads] }; };
  const front = (c, e) => Math.max(...c.map((p) => p[2]), ...e.map((p) => p[2])) + 14, thick = (key, N) => { const p = find(key); return p ? Math.max(...cornersOf(p).filter((q) => inBox(q, 5000)).map((q) => dot(sub(q, o), N))) + 1 : -Infinity; };
  const s = j.stringer || j.on, through = ['tab', 'foot-angle', 'foot-plate', 'splice', 'weld'].includes(j.kind);
  const v1 = view(R1, Z, N1, (c, e) => (through ? Math.max(front(c, e), thick(s, N1)) : ['base', 'cap', 'hanger', 'hanger-top'].includes(j.kind) ? (j.kind === 'hanger' ? 3 : thick(s, N1)) : front(c, e))), v2 = view(R2, U2, N2, (c, e) => (top ? Math.max(...c.map((p) => p[2])) + 22 : j.kind === 'hanger' ? 3 : front(c, e)));   // a hanger is cut through its rod: the web of the beam would hide it
  return { g: { o, nuts, parts: mains, plates: some, bolts, as: 'stair', cornersOf, conn: {}, fieldWelds: [], shopWelds: [], solids }, v1, v2 };
}

export function jointSheets(X) {
  const { kit, ctx: { marks } } = X, kinds = jointKinds(X); if (!kinds.length) return [];
  const A = kit.area(), aw = A.x1 - A.x0, ah = A.y1 - A.y0, cols = Math.max(1, Math.floor(aw / 180)), rows = Math.max(1, Math.floor(ah / (ah > 300 ? 120 : 100))), per = cols * rows, cw = aw / cols, ch = ah / rows, out = [], pages = Math.ceil(kinds.length / per), infos = new Map();
  for (let k = 0; k < pages; k++) {
    const S = kit.sheetBuilder(), scales = new Set(), title = X.title(X.st.gen === 3 ? 'joints.rail' : 'joints') + (pages > 1 ? ' ' + (k + 1) + ' / ' + pages : ''); kit.frameOfSheet(S); S.T(title, A.x0 + 2, A.y1 + 8, 3.5, { bold: true }); S.T(t('sheet.st.joints.sub') + ' ' + t('sheet.st.note.check'), A.x0 + 2, A.y1 + 3.5, 2);
    kinds.slice(k * per, (k + 1) * per).forEach((q, i) => {
      const { j } = q, { g, v1, v2 } = detailOf(X, j), x0 = A.x0 + (i % cols) * cw, y1 = A.y1 - 2 - Math.floor(i / cols) * ch, notes = notesOf(X, q, g), foot = 3.4 * notes.length + 5, wide = [v1, v2].reduce((a, v) => a + v.win[1] - v.win[0], 0), high = Math.max(...[v1, v2].map((v) => v.win[3] - v.win[2]));
      const n = sheetScale('views', kit.SCALES.find((s) => wide / s <= cw - 10 - 2 * 20 && high / s <= ch - 27 - foot) || kit.SCALES[kit.SCALES.length - 1]); scales.add(n); const name = 'J' + (k * per + i + 1);
      S.as('cut', () => { S.C([x0 + 6, y1 - 4.5], 4, { w: 0.35 }); S.T(name, x0 + 6, y1 - 5.4, 2.6, { bold: true, align: 'center' }); }); const alike = kinds.filter((o) => o.j.kind === j.kind); S.T(t('sheet.st.kind.' + j.kind) + (alike.length > 1 ? ` ${alike.indexOf(q) + 1} / ${alike.length}` : '') + '  ' + kit.ratio(n), x0 + 12, y1 - 4, 3, { bold: true });
      let list = ''; for (const w of q.at) { const next = list + (list ? ', ' : '') + w; if (list && kit.textBox(next, 0, 0, 2.1, {}).x1 > cw - 40) { list += ' …'; break; } list = next; } S.T(t('sheet.field.places', { n: q.n }) + ': ' + list, x0 + 12, y1 - 8, 2.1);
      const free = Math.max(0, (cw - 8 - wide / n - 40) / 3), cy = y1 - 14 - (ch - 27 - foot) / 2; let x = x0 + 4;
      [v1, v2].forEach((v, m) => { x += free + 18; const w = (v.win[1] - v.win[0]) / n, vw = 'field:' + name + ':' + m; S.toView(vw); kit.detailView(S, g, v, x + w / 2, cy, n, marks, m === 0, vw, infos);
        if (m) S.T(t(v.N[2] > 0.99 ? 'sheet.view.top' : v.N[2] < -0.99 ? 'sheet.st.view.below' : 'sheet.st.view.side'), x + w / 2, cy + (v.win[3] - v.win[2]) / 2 / n + 2, 2.1, { align: 'center', bold: true }); x += w; });
      S.toView(null); let y = y1 - ch + 4 + foot - 5; for (const s of notes) { S.T(s, x0 + 4, y, 2.1); y -= 3.4; }
    });
    out.push(X.sheet('J' + (k + 1), title, S, scales.size === 1 ? kit.ratio([...scales][0]) : t('sheet.field.scales')));
  }
  return out;
}

function notesOf(X, { j }, g) {
  const { ctx: { marks } } = X, out = [], by = new Map(), pl = new Map();
  for (const b of g.bolts) { const rod = b.kind === 'ANCHORBOLT', s = rod ? t('sheet.st.anchor', { d: sizeText(b.d), length: sizeText(b.length), grade: b.grade, proj: sizeText(b.proj) }) : t('sheet.loose.bolt', { n: '#', d: sizeText(b.d), length: boltLen(b), grade: b.grade }); by.set(s, (by.get(s) || 0) + 1); }
  for (const [s, n] of by) out.push(s.includes('#') ? s.replace('#', n) : n + ' × ' + s);
  for (const p of g.plates) { const s = marks.partMark.get(p.id) + '  ' + plateText(p.profileName) + ' x ' + lenText(p.length) + '  ' + p.material; pl.set(s, (pl.get(s) || 0) + 1); } for (const [s, n] of pl) out.push(n + ' × ' + s);
  for (const h of g.nuts) out.push(t('sheet.st.nut', { d: sizeText(h.d), l: lenText(h.thread) }));
  if (j.site) out.push(t('sheet.st.weld.site.round', { size: sizeText(j.site) })); if (j.kind === 'rail-cast') out.push(t('sheet.st.rail.cast', { v: lenText(j.H) }));
  if (j.weld) out.push(t(j.kind === 'weld' ? 'sheet.st.weld.site' : 'sheet.st.weld', { size: sizeText(j.weld) }));
  if (j.slide && j.hole) out.push(t('sheet.st.holes', { d: holeText(j.hole) }));
  if (j.slot) out.push(t('sheet.st.slot', { d: sizeText(j.d + 2), l: lenText(j.slot), v: lenText(j.slide) })); else if (j.slide) out.push(t('sheet.st.slide', { v: lenText(j.slide) }));
  return out;
}
