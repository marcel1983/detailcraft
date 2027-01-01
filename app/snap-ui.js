/* SPDX-License-Identifier: Apache-2.0 */
/**
 * snap-ui.js — asking for a point in the view: what the pointer catches (snaps.js), typed points (point-input.js), the point one measures from,
 * and the "Points" block of the tool panel. mountSnaps(ctx) is called once by start().
 *
 *   take(n)          a click or a typed point goes to the tool in hand (or becomes the point to measure from)
 *   toolStarted(t)   a tool was chosen
 *   block()          the panel of the tool in hand
 *   hovered(n)       the sign beside the pointer, and the words of the "At" box
 *   planeNow()       the plane points fall on now: the tool's own, the work plane, the one the view looks at; null in 3D without a work plane
 * What is on stays with this browser; a model says nothing of it.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { nodeName } from './model.js';
import { SNAP_KINDS, sourcesOf, catchPoint } from './snaps.js';
import { readPoint } from './point-input.js';
import { levelPlane, toPlane, fromPlane, upright } from './work-plane.js';
import { straightLines, gridsOf, linesOf, standsOn } from './grids.js';
import { dot, len } from './geom.js';
import { refKinds, nearerCatch } from './ref-snap.js';

const KEY = 'detailcraft.snaps', TYPED = new Set(['beam', 'column', 'brace', 'plate', 'footing', 'stair', 'taper', 'move', 'split', 'paste', 'wpick', 'wall', 'slab', 'gwall', 'mwall']), CONCRETE = new Set(['wall', 'slab', 'gwall', 'mwall']), FREE = new Set(['shape', 'bolt', 'weld']);
const RADIUS = 18, TOUCH = 34, EDGE_ON = 0.05, show = (v) => String(Math.round(v * 10) / 10 + 0);

export function mountSnaps(ctx) {
  const { ST, ui, print } = ctx;
  const S = { on: { edge: false }, step: 10, any: false, along: 0, base: null, last: null, want: false };
  try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k of [...SNAP_KINDS, 'ref', 'cloud']) if (typeof o.on?.[k] === 'boolean') S.on[k] = o.on[k]; if (o.step > 0 && o.step <= 1e5) S.step = Number(o.step); S.any = o.any === true; } catch { /* the usual ones */ }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: S.on, step: S.step, any: S.any })); } catch { /* not kept */ } };

  // ---- the plane, and what lies on it ----
  const work = () => (ST.tool === 'wpick' ? null : ST.workPlane?.P || null);
  function viewPlane() {
    const v = ST.view; if (!v || ST.tool === 'wpick') return null;
    if (v.mode === 'plan' && v.modeOpts.level) return levelPlane(v.modeOpts.level);
    if (v.mode === 'elevation') return v.modeOpts.plane || null;
    return null;
  }
  const planeNow = () => (FREE.has(ST.tool) && ST.view?.free?.plane) || ctx.thirdPlane?.() || work() || viewPlane();
  /** Is a plane seen from its edge? Then a place on it cannot be pointed at. */
  function edgeOn(P) { const c = ST.view.camera, d = c.getWorldDirection(c.position.clone()); return Math.abs(d.x * P.n[0] + d.y * P.n[1] + d.z * P.n[2]) < EDGE_ON; }
  let src = null, srcOf = null, srcPh = '';
  /** Concrete is caught only by the tools that draw it: for the others nothing changes. */
  function sources() { const concrete = CONCRETE.has(ST.tool), generic = (ST.tool === 'gwall' || ST.tool === 'mwall') && (ST.settings.genericWalls || 'masonry'), ph = [...(ST.view.hiddenPhases || [])].join() + '|' + (ST.hidden?.version || 0) + '|' + concrete + '|' + generic; if (srcOf !== ST.built || srcPh !== ph) { src = sourcesOf(ST.model.state, ST.built, { hidden: ST.view.hiddenPhases, off: ST.hidden?.off, concrete, generic }); srcOf = ST.built; srcPh = ph; } return src; }
  let nodesFor = [null, null, []];
  function nodesOn(P) {
    const v = ST.view; if (!P) return v.activeNodes();
    const k = JSON.stringify([P.o, P.n]);
    if (nodesFor[0] !== v.nodeList || nodesFor[1] !== k) nodesFor = [v.nodeList, k, (v.nodeList || []).filter((n) => Math.abs(toPlane(P, n.p)[2]) < 0.5)];
    return nodesFor[2];
  }
  /** The grid lines as they show on the plane: themselves on a level, plumb where they pass an upright plane (and its levels, level). */
  let linesFor = [null, null, []];
  function linesOn(P) {
    const s = ST.model.state, k = JSON.stringify(P && [P.o, P.n]);
    if (linesFor[0] === s && linesFor[1] === k) return linesFor[2];
    let out = [];
    if (P && Math.abs(P.n[2]) > 0.999999) { const z = P.o[2], lv = s.levels.find((l) => Math.abs(l.z - z) < 0.5); for (const G of gridsOf(s)) if (!lv || standsOn(G, lv.name)) for (const l of linesOf(G)) if (l.kind === 'line') out.push({ a: [...l.a, z], b: [...l.b, z], key: l.key }); }
    else if (P && upright(P) && s.levels.length) {
      const z0 = s.levels[0].z, z1 = s.levels[s.levels.length - 1].z, us = [];
      for (const l of straightLines(s)) { const q = l.d[0] * P.n[0] + l.d[1] * P.n[1]; if (Math.abs(q) < 1e-6) continue; const t = ((P.o[0] - l.o[0]) * P.n[0] + (P.o[1] - l.o[1]) * P.n[1]) / q, x = l.o[0] + l.d[0] * t, y = l.o[1] + l.d[1] * t; us.push([x, y]); if (z1 > z0) out.push({ a: [x, y, z0], b: [x, y, z1], key: l.key }); }
      if (us.length > 1) { const d = us.map((p) => p[0] * P.u[0] + p[1] * P.u[1]), a = us[d.indexOf(Math.min(...d))], b = us[d.indexOf(Math.max(...d))]; for (const l of s.levels) out.push({ a: [...a, l.z], b: [...b, l.z], key: 'z' }); }
    }
    out = out.filter((l) => len([l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]]) > 1);
    linesFor = [s, k, out]; return out;
  }
  const baseNow = () => S.base || ST.pending?.p || S.last;

  function snapper(px, py, touch) {
    const v = ST.view, bg = ST.tool === 'background' ? ST.refUi?.asking() || {} : ST.tool === 'refmodel' ? ST.rmUi?.asking() || {} : ST.tool === 'cloud' ? ST.pcUi?.asking() || {} : null, P = bg ? bg.plane || null : planeNow(), free = FREE.has(ST.tool);   // bg: placing a background by points (ref-ui.js): on its own plane, exact points only
    if (P && edgeOn(P)) return null;
    const project = v.screenFn(), cuts = v.cutPlanes(), r = v.canvas.getBoundingClientRect(), on = bg ? { line: false, edge: false } : free ? { ...S.on, line: false } : S.on, steel = catchPoint(sources(), {
      x: px, y: py, project, radius: touch ? TOUCH : RADIUS, on, plane: P, base: bg ? null : baseNow(), along: free || bg ? 0 : S.along, step: S.step,
      pxPerMm: (p) => { const c = v.camera; if (c.isOrthographicCamera) return r.height * c.zoom / ((c.top - c.bottom) * 1000); return r.height / (2 * Math.max(1, v.depthOf(p)) * Math.tan(c.fov * Math.PI / 360)); },
      seen: (p) => cuts.every((c) => dot(c.n, p) + c.d >= -1), nodes: bg ? v.activeNodes() : nodesOn(P), lines: linesOn(P),
    });
    const kinds = refKinds(on), ref = kinds?.length ? v.nearerRef(v.refLayer?.snap(px, py, touch ? 26 : undefined, null, { plane: P, not: bg?.not, kinds }), v.modelLayer?.snap(px, py, touch ? 26 : undefined, { plane: P, not: bg?.not, kinds })) : null, at0 = steel && ref ? project(steel.p) : null;
    const hit = nearerCatch(steel, at0 ? Math.hypot(at0.x - px, at0.y - py) : 0, ref, ref?.d);
    if (hit && !ctx.thirdOff?.(hit.p)) return hit;   // the third point of an arc: what lies on the straight line between its ends is no help
    { const s = on.cloud === false ? null : v.cloudLayer?.snap(px, py, touch ? 26 : undefined, { plane: P, not: bg?.not }); if (s) return s; }   // a point of a scan only where there is nothing better: they are everywhere
    if (bg || !P || !(free || work() || S.any || ctx.thirdPlane?.())) return null;
    const at = v.rayPlane({ x: px, y: py, w: r.width, h: r.height }, P.n, P.o); if (!at) return null;
    const step = free ? v.free.step : S.step, [a, b] = toPlane(P, at);
    return { p: fromPlane(P, Math.round(a / step) * step, Math.round(b / step) * step), kind: 'free' };
  }

  // ---- the sign beside the pointer ----
  const tag = el('div', { className: 'dc-snaptag', hidden: true, 'aria-hidden': 'true' }); ui.stage.append(tag);
  const refSaid = (n) => tr((/^rm-/.test(n.ref) ? 'rm.snap.' : /^pc-/.test(n.ref) ? 'pc.snap.' : 'bg.snap.') + n.kind, { name: n.name });
  const said = (n) => (n.ref ? nodeName(ST.model.state, n.p) + refSaid(n) : !n.kind || n.kind === 'grid' ? nodeName(ST.model.state, n.p) : tr('snap.at.' + n.kind, { at: nodeName(ST.model.state, n.p), along: show(S.along) }));
  function hovered(n) {
    ui.node.value = n ? said(n) : '';
    const v = ST.view, P = n ? null : ST.tool !== 'select' && !v?.partPick && v?.lastPointer ? planeNow() : null, flat = P && edgeOn(P);
    if (flat) ui.node.value = tr('snap.edge-on');
    tag.hidden = !(n && n.kind) && !flat; if (tag.hidden) return;
    const s = n ? v.toScreen(n.p) : v.lastPointer;
    tag.textContent = n ? (n.ref ? refSaid(n).trim().replace(/^\((.*)\)$/, '$1') : tr('snap.k.' + n.kind, { along: show(S.along) })) + (n.off ? ' · ' + tr('snap.off', { d: show(n.off) }) : '') : tr('snap.edge-on');
    Object.assign(tag.style, { left: v.canvas.offsetLeft + s.x + 14 + 'px', top: v.canvas.offsetTop + s.y + 12 + 'px' });
  }

  // ---- clicks and typed points ----
  let fromBox = null;
  const fromText = () => { const b = baseNow(); return b ? tr('point.from', { at: nodeName(ST.model.state, b) + ' (' + b.map(show).join(', ') + ')' }) : tr('point.from.none'); };
  const showFrom = () => { if (fromBox?.isConnected) { fromBox.textContent = fromText(); const b = fromBox.parentElement.querySelector('[data-from-pick]'); b?.setAttribute('aria-pressed', String(S.want)); } };
  function take(n) {
    if (S.want) { S.base = [...n.p]; S.want = false; showFrom(); print(tr('point.base', { at: nodeName(ST.model.state, n.p) })); return; }
    S.base = null; S.last = [...n.p];
    ctx.placeAt(n); showFrom();
  }
  function typed(text) {
    const r = readPoint(text, { plane: planeNow(), base: baseNow() });
    if (r.why) { print(tr('point.err.' + r.why, r.fills)); return false; }
    take({ p: r.p, kind: 'typed' }); return true;
  }
  function toolStarted(t) {
    S.want = false; S.base = null; tag.hidden = true;
    if (ST.view) ST.view.snapper = t === 'select' || t === 'handweld' || t === 'wface' ? null : snapper;
  }
  /** Another model: nothing to measure from. */
  function reset() { S.base = S.last = null; S.want = false; }

  function block() {
    if (!TYPED.has(ST.tool) && !FREE.has(ST.tool) && !ctx.typed?.()) return [];
    const free = FREE.has(ST.tool), box = el('details', { className: 'dc-block dc-snaps', open: S.open !== false, dataset: { snaps: '' } }, el('summary', { className: 'dc-sub' }, tr('point.title')));
    box.addEventListener('toggle', () => { S.open = box.open; });
    if (!free) {
      const inp = el('input', { type: 'text', className: 'dc-input', id: 'dc-pt-type', autocomplete: 'off', spellcheck: false, placeholder: '@1500, 0' });   // i18n-ignore: coordinates
      const form = el('form', { className: 'dc-ptform', dataset: { ptForm: '' } }, el('label', { for: 'dc-pt-type' }, tr('point.type')), inp, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('point.go')));
      form.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopPropagation(); e.target.blur(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });   // out of the box, and what Esc does in the view
      form.addEventListener('submit', (e) => { e.preventDefault(); if ((!inp.value.trim() && ctx.endChain?.()) || typed(inp.value)) {   // Enter in the empty box ends a chain of walls or finishes a slab by points, as it does in the view
        const i = ui.props.querySelector('#dc-pt-type'); if (i) { i.value = ''; i.focus(); } } });
      fromBox = el('span', { className: 'dc-note', dataset: { ptFrom: '' } }, fromText());
      const P = planeNow();
      box.append(form, el('p', { className: 'dc-note' }, tr(P ? 'point.type.plane' : 'point.type.space')),
        el('div', { className: 'dc-ptfrom' }, fromBox, el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-pressed': 'false', dataset: { fromPick: '' }, onclick: () => { S.want = !S.want; showFrom(); print(tr(S.want ? 'point.want' : 'point.want.off')); } }, tr('point.from.pick'))));
      box.append(el('div', { className: 'dc-props' }, ...ctx.field(tr('point.along'), ctx.numIn(S.along || NaN, (v) => { S.along = v > 0 ? v : 0; }, { id: 'dc-pt-along', min: 0, empty: true })),
        ...ctx.field(tr('shape.f.step'), ctx.numIn(S.step, (v) => { S.step = v > 0 ? v : 1; keep(); }, { id: 'dc-pt-step' }))));
    }
    const tick = (label, on, set, id, off = false) => el('label', { className: 'dc-tick' }, el('input', { type: 'checkbox', id, checked: on, disabled: off, onchange: (e) => { set(e.target.checked); keep(); ST.view?.updateHover(); } }), ' ' + label);
    box.append(el('div', { className: 'dc-ticks', role: 'group', 'aria-label': tr('snap.title') }, ...SNAP_KINDS.filter((k) => !free || k !== 'line').map((k) => tick(tr('snap.on.' + k), S.on[k] !== false, (v) => { S.on[k] = v; }, 'dc-snap-' + k)), ...(ST.model.state.backgrounds?.length || ST.model.state.refModels?.length ? [tick(tr('snap.on.ref'), S.on.ref !== false, (v) => { S.on.ref = v; }, 'dc-snap-ref')] : []), ...(ST.model.state.pointClouds?.length ? [tick(tr('snap.on.cloud'), S.on.cloud !== false, (v) => { S.on.cloud = v; }, 'dc-snap-cloud')] : []),
      ...(free ? [] : [tick(tr('snap.on.any'), S.any || !!work(), (v) => { S.any = v; }, 'dc-snap-any', !!work())])));
    return [box];
  }
  return { take, toolStarted, block, hovered, planeNow, reset, typed, ends: () => sources().lines.flatMap((l) => [l.a, l.b]) };
}
