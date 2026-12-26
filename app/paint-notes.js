/* SPDX-License-Identifier: Apache-2.0 */
/**
 * paint-notes.js — where a piece gets no paint (the word 'paint' of sheet-says.js): the contact faces of slip-critical bolts, beside welds made on site, and the flange that gets its studs on site. No DOM. mm.
 * What is asked, read in its own text: RCSC 2020, 3.2.2: inside the pattern of the bolts, and from the edge of each hole a bolt's diameter, 1 in. at least; galvanized faces are not wire brushed.
 * AISC 360-22, M3.5: 2 in. (50 mm) from a weld made on site. M3.3: a joint in bearing may be painted, so nothing is said of it. Both pieces of a joint have it on their sheets, the support too.
 * The finish is that of the part whose face it is. Every piece of a mark is looked at, laid on the first one as the sheet draws it (lies-on.js): those that are not alike are told by place (place-words.js), and what can go in two ways round is left bare
 * for both, also when only the heads of its shop bolts tell the ways apart: that does not keep it from going in turned. A bolt by hand or of a generator does not say how it is tightened: nothing is known of it, and the note says nothing.
 *
 *   isFieldWeld(X, w)            is it made on site: it says so, or it joins pieces that ship apart
 *   barePlaces(X) → Map(part id → [{ kind: 'slip', at, n, r, face, key } | { kind: 'weld', spot, pts } | { kind: 'stud', side }])   in the model: at, pts places, n the way the face looks, spot as member-welds.js
 *   bareEdge(d)                  from the edge of a hole, whole millimeters or 1/16 in., never less than asked
 *   paintNotes(X, row, { before, plain, cut }) → [text]      of an assembly's sheet. before: how far the sheet's left end is before the main part's own; plain: a sheet that is not drawn from a left end: no figures and no sides; cut: the figures start at the main part's own end, as on the stacked views
 *   paintLines(X, row) → [text]  of a part's own sheet: all of it when it ships by itself, else on which sheet it is said
 *   paintSee(X, row) → text      that sheet alone, for a part's sheet that has no room for the rest
 */
import { dot, toLocal, toWorld } from './geom.js';
import { boltedHoles } from './bolt-limits.js';
import { slipCritical } from './conn-slots.js';
import { weldSpotOn } from './member-welds.js';
import { partSolid } from './solidview.js';
import { partMiddle } from './weld-list.js';
import { laysOn, best, alike } from './lies-on.js';
import { asDrawn } from './marked-end.js';
import { onFace } from './sheet-anchor.js';
import { placeWords, wordLines } from './place-words.js';
import { dimStyle, lenText } from './dim-style.js';
import { says } from './sheet-says.js';
import { zincOf } from './finish-words.js';
import { t } from './i18n.js';

const NEAR = 1.5, DONE = new WeakMap(), ONE = 25.4, ALONG = 0.98, CLEAR = 0.8, OPEN = 8;   // NEAR: two pieces of one mark may be this much apart, mm
const inches = () => dimStyle().units === 'ftin';
export const bareEdge = (d) => { const r = Math.max(d, ONE), s = inches() ? ONE / 16 : 1; return Math.ceil(r / s - 1e-6) * s; };
const strip = () => (inches() ? 2 * ONE : 50), size = (v) => lenText(v) + (inches() ? '' : ' mm');

export const isFieldWeld = ({ marks }, w) => !!w.field || new Set(w.between.map((id) => marks.asmOf.get(id) || id)).size > 1;

/** Where two parts meet: the ends of the stretches of each one's edges that run through the other's box, OPEN mm larger all round for a gap left for the weld. World points; none: they do not meet there. only: { of, v } the stretch of the height of one of them that counts. */
function meeting(a, b, only = null) {
  const box = (p) => { const l = partSolid(p).edges.flatMap((e) => [e.a, e.b]).map((q) => toLocal(p.frame, q, p.voff || 0)); return ['x', 'u', 'v'].map((k) => [Math.min(...l.map((q) => q[k])), Math.max(...l.map((q) => q[k]))]).map((q, i) => (i === 2 && only?.of === p ? only.v : q)); }, out = [];
  for (const [p, o] of [[a, b], [b, a]]) {
    const B = box(o); for (const e of partSolid(p).edges) {
      const [m, n] = [e.a, e.b].map((q) => { const l = toLocal(o.frame, q, o.voff || 0); return [l.x, l.u, l.v]; }); let f = 0, g = 1; if (only?.of === p) { const [lo, hi] = only.v, m = toLocal(p.frame, e.a, p.voff || 0).v, d = toLocal(p.frame, e.b, p.voff || 0).v - m; if (Math.abs(d) < 1e-9) { if (m < lo - 0.1 || m > hi + 0.1) g = -1; } else { f = Math.min((lo - m) / d, (hi - m) / d); g = Math.max((lo - m) / d, (hi - m) / d); f = Math.max(f, 0); g = Math.min(g, 1); } }
      for (let i = 0; i < 3; i++) { const d = n[i] - m[i], lo = B[i][0] - OPEN - m[i], hi = B[i][1] + OPEN - m[i]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) g = -1; continue; } f = Math.max(f, Math.min(lo / d, hi / d)); g = Math.min(g, Math.max(lo / d, hi / d)); }
      if (f <= g) for (const k of [f, g]) out.push(e.a.map((v, i) => v + (e.b[i] - v) * k));
    }
  }
  return out;
}

/** When the end of an I-shape b is welded to a, one weld to each flange and one to the web (w.zone): which of its height this weld is on. */
function flangeOf(a, b, w) {
  if (w.zone === undefined || b.profile.kind !== 'I') return null; let on = null; try { on = weldSpotOn(b, a, w)?.on; } catch { on = null; } if (on !== 'end') return null;
  const h = b.profile.depth / 2, i = h - b.profile.tf; return { of: b, v: w.zone > 0 ? [i, h] : w.zone < 0 ? [-h, -i] : [-i, i] };
}

export function barePlaces(X) {
  const had = DONE.get(X.built); if (had?.marks === X.marks && had.conns === X.state.connections) return had.of;
  const { built, state } = X, of = new Map(), put = (id, q) => { const l = of.get(id); if (l) l.push(q); else of.set(id, [q]); };
  const slip = new Set(state.connections.filter(slipCritical).map((c) => c.id)), hard = (b) => b.kind === 'BOLT' && (slip.has(b.conn) || slip.has(b.also));
  // of each ply the faces that lie on the next one along the bolt; fillers and finger shims are plies too
  const by = new Map(); if (slip.size) for (const h of boltedHoles(built, hard)) { const l = by.get(h.bolt); if (l) l.push(h); else by.set(h.bolt, [h]); }
  for (const [b, plies] of by) {
    plies.sort((p, q) => p.along - q.along);
    plies.forEach((h, i) => { for (const s of [-1, 1]) if (plies[i + s] && plies[i + s].part !== h.part) put(h.part.id, { kind: 'slip', at: h.at.map((v, j) => v + b.axis[j] * s * h.t / 2), n: b.axis.map((v) => v * s), d: b.d, face: h.h.face, key: b.conn + '|' + (b.also || '') }); });
  }
  (built.welds || []).forEach((w, i) => {
    if (!isFieldWeld(X, w)) return;
    for (const id of new Set(w.between)) {
      const p = built.byId.get(id), o = built.byId.get(w.between.find((q) => q !== id)); if (!p) continue;
      let spot = null; try { spot = o && !p.shell && !p.bends && !p.curve ? weldSpotOn(p, o, w) : null; } catch { spot = null; }   // a shape it does not know: without its place
      const line = w.path?.length ? [...w.path, ...(w.pathFar || [])] : null, pts = line || (spot && !o.shell && !o.bends && !o.curve ? meeting(p, o, flangeOf(p, o, w)) : []);
      put(id, { kind: 'weld', spot: spot && { on: spot.on, end: spot.end, side: spot.side, zone: spot.on === 'end' ? w.zone : undefined }, pts });
    }
  });
  for (const [id, s] of built.studs || []) if (s.spec.where === 'field') put(id, { kind: 'stud', side: s.side });
  DONE.set(built, { marks: X.marks, conns: state.connections, of }); return of;
}

const GROUPS = new WeakMap();
/** The parts of each assembly. */
function partsOf({ built, marks }, id) {
  let m = GROUPS.get(marks); if (!m) { GROUPS.set(marks, m = new Map()); for (const p of built.parts) { const a = marks.asmOf.get(p.id) || p.id, l = m.get(a); if (l) l.push(p); else m.set(a, [p]); } }
  return m.get(id) || [];
}
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Which way a direction [x, u, v] of the first piece looks on its sheet, '' where it is between two of the six: an end plate that follows a slope still has its left face. face: the sheet looks at the plate's own face. */
function lookOf(d, face) {
  const s = face ? [d[0], -d[2], d[1]] : d, i = s.findIndex((v) => Math.abs(v) > CLEAR);
  return i < 0 ? '' : [['left', 'right'], ['near', 'far'], ['bottom', 'top']][i][s[i] > 0 ? 1 : 0];
}

/** What one piece has, in words: Map(note → { where: Map(what → [[from, to]]), two }), what stands for each sentence. */
function ofPiece(X, id, C) {
  const { first, face, alone, plain, before, seen } = C, { built, marks } = X, main = built.byId.get(id), all = alone ? [main] : partsOf(X, id), list = barePlaces(X), mine = all.filter((p) => list.has(p.id)), out = new Map(); if (!mine.length) return out;
  const loose = plain || !!main.curve || !!main.bends || !!main.shell, laid = C.lay(id), ways = laid && (C.bare ? alike(first, best(laid)) : asDrawn(main, laid, face ? 1 : 2, true));
  if (!loose && !ways?.length) { out.set('unknown', null); return out; }
  const finishOf = (p) => p.finish || main.finish || '';   // of the part whose face it is; one that says none has that of the piece it is on
  const snap = (x) => { const had = seen.find((v) => Math.abs(v - x) <= NEAR); if (had !== undefined) return had; seen.push(x); return x; };
  const say = (p, kind, key, what, span) => { const f = finishOf(p), z = zincOf(f), n = JSON.stringify(z.zinc ? [kind + '-zinc', key, 1, f] : [kind, key, z.coat ? 1 : 0, '']); let m = out.get(n); if (!m) out.set(n, m = new Map()); const l = m.get(what); if (l) { if (span) l.push(span); } else m.set(what, span ? [span] : []); };
  const L = main.length, kindOf = (p) => p.profile.kind, name = (p) => (p === main ? '' : marks.partMark.get(p.id) || '');
  /** One way the piece can lie: every place on the sheet. */
  const lay = (w) => {
    const dir = (n) => w.to(AX.map((_, i) => dot(n, [main.frame.x, main.frame.u, main.frame.v][i]))), turn = w.to(AX[0])[0] < 0, X0 = (q) => { const x = toLocal(main.frame, q, main.voff || 0).x; return snap((turn ? L - x : x) + before); }, span = (pts, own) => { if (!pts.length) return null; const l = pts.map((q) => { const x = X0(q); return own ? snap(Math.min(Math.max(x, before), before + L)) : x; }); return [Math.min(...l), Math.max(...l)]; };   // own: of the main part, which the other one may pass
    /** Which of the places of the first piece a part stands in: two plates of one mark are told apart by it, whichever way the piece lies. */
    const stand = (p) => { const l = toLocal(main.frame, partMiddle(p), main.voff || 0), o = w.to([0, l.u, l.v]), c = [turn ? L - l.x : l.x, o[1], o[2]]; let i = C.stands.findIndex((q) => Math.hypot(...q.map((v, k) => v - c[k])) < 5); if (i < 0) i = C.stands.push(c) - 1; return i + 1; };
    /** Is a flange, or a hole in it, at the top of the sheet. */
    const flange = (v) => { const o = w.to([0, 0, v]); return Math.abs(o[2]) > ALONG ? (o[2] > 0 ? 'top-flange' : 'bottom-flange') : 'flange'; }, joint = new Map();
    for (const p of mine) for (const q of list.get(p.id)) {
      const own = p === main && ['I', 'C'].includes(kindOf(p));
      if (q.kind === 'slip') {
        const side = lookOf(dir(q.n), face), fl = own && (q.face === 'top' || q.face === 'bottom'), up = q.face === 'top' ? 1 : -1, what = JSON.stringify([name(p), fl ? flange(up) : own ? 'web' : '', fl ? (dot(q.n, p.frame.v) * up > 0 ? 'outer' : 'inner') : side || 'each', p === main ? 0 : stand(p)]), k = [p.id, bareEdge(q.d), what, q.key].join('|'), l = joint.get(k); if (l) l.pts.push(q.at); else joint.set(k, { p, r: bareEdge(q.d), what, pts: [q.at] });
      } else if (q.kind === 'stud') say(p, 'stud', '', JSON.stringify([name(p), flange(q.side), '']), null);
      else {
        const s = q.spot; if (p !== main || !s) { say(p, 'weld', '', JSON.stringify([name(p), '', '']), span(q.pts)); continue; }
        if (s.on === 'end') { const e = lookOf(dir(main.frame.x.map((v) => v * s.end)), false); say(p, 'weld', '', JSON.stringify(['', own && s.zone ? flange(s.zone) : '', 'end-' + e]), null); continue; }
        const v = own && s.on !== 'web', n = s.on === 'web' ? (s.side ? main.frame.u.map((c) => c * (s.side === 'F' ? 1 : -1)) : null) : main.frame.v.map((c) => c * (s.on === 'top' ? 1 : -1));
        say(p, 'weld', '', JSON.stringify(['', v ? flange(s.on === 'top' ? 1 : -1) : '', v ? '' : n ? lookOf(dir(n), face) : 'both']), span(q.pts, true));
      }
    }
    for (const q of joint.values()) say(q.p, 'slip', q.r, q.what, span(q.pts));
  };
  if (loose) {   // no left end, or a bar drawn as it was before it was bent: which piece it is, and no more
    for (const p of mine) for (const q of list.get(p.id)) say(p, q.kind, q.kind === 'slip' ? bareEdge(q.d) : '', JSON.stringify([marks.partMark.get(p.id) || '', '', q.kind === 'stud' ? 'stud' : '']), null);
    return out;
  }
  lay(ways[0]); const one = JSON.stringify([...out].map(([k, m]) => [k, [...m].map(([w, l]) => [w, spans(l)]).sort()]));
  for (const w of ways.slice(1)) lay(w);
  if (JSON.stringify([...out].map(([k, m]) => [k, [...m].map(([w, l]) => [w, spans(l)]).sort()])) !== one) out.two = true;
  return out;
}
/** Stretches along the piece, each once and those that meet as one. */
function spans(l) {
  const s = l.map((q) => [...q]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), out = [];
  for (const q of s) { const p = out.at(-1); if (p && q[0] <= p[1] + 0.01) p[1] = Math.max(p[1], q[1]); else out.push(q); }
  return out;
}
const PAIRS = [['near', 'far'], ['outer', 'inner'], ['top', 'bottom'], ['left', 'right']];
/** The places of one note in one line. flat: a loose flat plate whose bare face can be either one. */
function whereWords(m, flat) {
  let l = [...m].map(([k, v]) => { const [mark, el, side, id = ''] = JSON.parse(k); return { mark, el, side, id, at: spans(v).map(([a, b]) => (Math.round(b - a) < 1 ? t('sheet.paint.at', { at: lenText(a) }) : t('sheet.paint.span', { a: lenText(a), b: lenText(b) }))).join(', ') }; });
  const same = (a, b) => a !== b && a.mark === b.mark && a.el === b.el && a.at === b.at, across = (a, b) => a.side !== b.side && PAIRS.some((p) => p.includes(a.side) && p.includes(b.side));
  for (const q of l) { const o = !q.gone && l.find((r) => !r.gone && r.id === q.id && same(q, r) && across(q, r)); if (o) { o.gone = true; q.side = flat ? 'either' : q.mark || q.el !== 'web' ? 'faces' : 'both'; } }
  l = l.filter((q) => !q.gone); for (const q of l) if (q.mark && l.some((r) => r.id !== q.id && same(q, r) && across(q, r))) q.each = true;   // two plates of one mark, one over and one under: not a plate with two bare faces
  const whole = new Set(l.filter((q) => !q.mark && !q.el && q.side.startsWith('end-')).map((q) => q.side));
  l = l.filter((q) => q.mark || !q.el || !whole.has(q.side));   // the whole end, and so its flanges
  const out = l.map((q) => { const side = q.each ? 'each' : q.side, w = [q.mark, q.el && t('sheet.paint.el.' + q.el), side && t('sheet.paint.side.' + side)].filter(Boolean).join(', '); return [w, q.at].filter(Boolean).join(', '); });
  return [...new Set(out)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join('; ');
}
const sentence = (k, where) => { const [kind, r, painted, finish] = JSON.parse(k); return (painted ? '' : t('sheet.paint.if') + ' ') + t('sheet.paint.' + kind, { r: size(kind.startsWith('slip') ? r : strip()), finish, where }); };

function notesOf(X, ids, C) {
  const of = new Map(ids.map((id) => [id, ofPiece(X, id, C)])), kinds = [...new Set([...of.values()].flatMap((m) => [...m.keys()]))].filter((k) => k !== 'unknown').sort(), row = { ids }, out = [], figures = [...of.values()].some((m) => [...m].some(([k, w]) => k !== 'unknown' && [...w.values()].some((l) => l.length)));
  const flat = C.alone && C.first.profile.kind === 'PL';
  for (const k of kinds) {
    const g = placeWords(X, row, (id) => { const m = of.get(id); if (m.has('unknown')) return t('sheet.paint.unknown'); const w = m.get(k); if (!w) return t('sheet.paint.none'); const s = whereWords(w, flat && m.two); return s + (m.two && !(flat && s.includes(t('sheet.paint.side.either'))) ? '. ' + t('sheet.paint.either') : ''); });
    if (g.length < 2) out.push(sentence(k, g[0].word)); else out.push(sentence(k, t('sheet.paint.by-place')), ...wordLines(g));
  }
  if (!kinds.length && [...of.values()].some((m) => m.has('unknown'))) { const g = placeWords(X, row, (id) => (of.get(id).has('unknown') ? t('sheet.paint.unknown') : t('sheet.paint.none'))); out.push(...wordLines(g).map((s) => t('sheet.paint.places', { where: s }))); }
  if (figures) out.push(t((C.cut ? 'sheet.paint.cut' : 'sheet.paint.from') + (kinds.some((k) => JSON.parse(k)[0].startsWith('slip')) ? '-bolts' : ''), { view: t('sheet.stack.F') }));
  return out;
}
const bareBar = (X, p, one) => { const k = p.profile; return one && !p.holes.length && !p.cuts.length && !p.endCuts && !p.endBevels && !X.marks.lies(p.id).bolts.length && (k.kind === 'CHS' || k.kind === 'RHS' || (k.kind === 'L' && !p.curve && !p.camber)); };

export function paintNotes(X, row, { before = 0, plain = false, cut = false } = {}) {
  if (!says(X.state, 'paint')) return [];
  const first = X.built.byId.get(row.ids[0]); if (!first) return [];
  return notesOf(X, row.ids, { first, face: onFace(first, row.members.length > 1), lay: laysOn(X, first.id), bare: bareBar(X, first, row.members.length < 2), alone: false, plain, cut, before, seen: [], stands: [] });
}
export function paintLines(X, row) {
  if (!says(X.state, 'paint')) return [];
  const list = barePlaces(X), ids = row.ids.filter((id) => X.built.byId.has(id)), first = X.built.byId.get(ids[0]), one = ids.filter((id) => partsOf(X, id).length === 1), rest = ids.filter((id) => !one.includes(id) && list.has(id));
  const out = one.some((id) => list.has(id)) ? notesOf(X, one, { first, face: first.profile.kind === 'PL', lay: laysOn(X, first.id, true), bare: bareBar(X, first, true), alone: true, plain: false, before: 0, seen: [], stands: [] }) : [];
  if (rest.length) out.push(paintSee(X, { ids: rest }));
  return out;
}
export const paintSee = (X, row) => t('sheet.paint.see', { list: [...new Set(row.ids.map((id) => X.marks.asmMark.get(X.marks.asmOf.get(id) || id) || ''))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).join(', ') });
