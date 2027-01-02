/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-detail.js — DetailCraft's thin adapter over cc-rc (./rc/, a byte-identical copy of lib/rc by `node tools/rc/sync.mjs detailcraft`;
 * 0.9 RC.1, session rc-09): reinforced concrete beams, columns, slabs and walls with their bars, imported loose bars, the checks as shared
 * Problems (source `detailcraft.rebar`), and the bending schedule over the whole structure. No DOM: tools/rc/test.mjs runs it in Node.
 *
 *   cleanRc(j, uid)           → state.rc | null      the file's `rc` (untrusted): { settings, elements: [{ id, phase, …element }], loose: [{ id, …bar }] }
 *   rcBuild(state)            → { items: [{ el, res, checks }], loose: { groups, byGroup }, schedule: { rows, byElement }, byId, labels, masonry? }        masonry: [{ el: { id, kind: 'masonry', phase, name }, res: { groups } }] of confined walls (mas/confined-bars.js), only when there is one
 *   mergeSchedule(foot, rc)   → the schedule detailcraft.js keeps: footing rows then the structure's rows (one table, one CSV, one total)
 *   rcProblems(rb, labelOf)   → [problem]                                  the checks that fail (and supports nobody gave), shared shape
 *   sheetNotes(it)            → lines for the sheet of a beam that passes columns or crosses beams, or whose bars stand beside those of its columns; and of a column whose bars bend into the lap above
 *   checkText(c)              → the check in words (rc.chk.<code>, or rc.chk.<say> where a code has words for more than one cause)
 *   anchorsWith(state, el, settings) → the element's anchorages with other settings: what a change of them would do
 *   barOf(name)               → a bar of rebar.js, or a size read from a file (Ø<d>)
 *   rcAnchor(state, ref)      → [x, y, z] where a ⚠ marker sits
 *   mergeInto(obj, patch)     → a deep merge (objects only; arrays and values replace)
 * State `rc` is optional (an older build drops the key; same file version 2), so every older model opens unchanged.
 */
import { BARS } from './rebar.js';
import { cleanElement, cleanSettings, elementBars, checkElement, sharesIn, bodyOf, beamFrame, columnFrame, SETTINGS_DEFAULTS, DEFAULTS, KINDS } from './rc/elements.js';
import { placedOf, placedChecks } from './placed-rc.js';   // MW.1506: dapped ends and corbels placed on members
import { rcSchedule } from './rc/schedule.js';
import { cleanSheetType, assignMarks, meshList } from './rc/mesh.js';
import { shaped, ringPoint } from './rc/outline.js';
import { isArc } from './rc/wall-arc.js';
import { geoOf } from './gwall.js';
import { shapeOf } from './cover/shapes.js';
import { cleanLoose, classify, bendKey, unturn } from './rc/loose.js';
import { cleanPlaced, placedGroups, formOf, bendOf, MAX_PLACED } from './rc/handbars.js';   // MW.1513: bars placed by hand
import { outDims, centerLength } from './rc/bars.js';
import { cleanBarSettings } from './rc/bar-settings.js';
import { heightsToSay } from './rc/column-sheet.js';
import { barsWords } from './rc-ties.js';
import { hookWords } from './rc-hooks.js';
import { bookOf } from './bar-sent.js';
import { wordsOf } from './msg-words.js';
import { MASONRY_BARS } from './mas/mas-bars.js';
import { masonryItems } from './mas/confined-bars.js';   // the bars of confined walls
import { t } from './i18n.js';

export { SETTINGS_DEFAULTS, DEFAULTS, KINDS, cleanSettings as cleanSettingsRc };
export const MAX_ELEMENTS = 5000, MAX_LOOSE = 200000;

const custom = new Map();
/** A bar of the table, or one read from a file at a size the table does not have (named by its diameter). */
export function barOf(name) {
  if (BARS.has(name)) return BARS.get(name);
  if (MASONRY_BARS.has(name)) return MASONRY_BARS.get(name);
  const m = /^Ø(\d+(?:\.\d+)?)$/.exec(String(name || ''));
  if (!m) return null;
  if (!custom.has(name)) {
    const db = Number(m[1]), area = Math.PI * db * db / 4;
    custom.set(name, Object.freeze({ name, num: db, db, area, mass: area * 7850 * 1e-6, bendD: 4 * db, set: 'other', markPre: 'D' + Math.round(db), metric: name }));
  }
  return custom.get(name);
}
/** The bar map the engine reads (the table, plus any file sizes in use). */
const barsMap = { get: (n) => barOf(n), has: (n) => !!barOf(n), values: () => BARS.values() };

export function mergeInto(obj, patch) {
  const out = Array.isArray(obj) ? obj.slice() : { ...(obj || {}) };
  for (const [k, v] of Object.entries(patch || {})) out[k] = v && typeof v === 'object' && !Array.isArray(v) && obj && typeof obj[k] === 'object' && !Array.isArray(obj[k]) ? mergeInto(obj[k], v) : v;
  return out;
}

const SAID = new Set(['top-low', 'peak-at', 'peak-low', 'steep', 'many', 'crosses', 'edge', 'small']);   // of a sloped top and an outline: why, where there are words for it
/** The words of an element's refusal (rc.err.<code>); `box`: the key of the box a number was typed in. */
export const errText = (r) => (r.code === 'arc' ? t((r.vars.why.startsWith('arc-') ? 'rc.draw.err.' : 'gwall.err.') + r.vars.why, r.vars) : t(SAID.has(r.vars?.why) ? 'rc.draw.err.' + r.vars.why : 'rc.err.' + r.code, r.vars?.box ? { ...r.vars, name: t(r.vars.box) } : r.vars || {}));

/** One element, checked (throws the refusal in words: say(refusal)). */
export function cleanOne(e, say = errText) { const r = cleanElement(e, barsMap); if (!r.ok) throw new Error(say(r)); return r.element; }
/** What an edit of a wall or a slab must not bring together: → its word (rc.draw.err.<word>) or null. What was together before it stays so, and can be edited: two people may each have made half of it. */
export function shapeClash(was, now) {
  if (isArc(now) || isArc(was)) {   // curved, or not any more
    if (isArc(now) && now.tops) return 'arc-top';
    if (isArc(now) && now.mesh) return 'arc-mesh';
    const R = (e) => (isArc(e) ? geoOf(e).R * Math.sign(e.rise) : 0);
    if (now.kind === 'wall' && now.bars === 'imported' && Math.abs(R(now) - R(was)) > 0.05) return 'arc-imported';   // moved or turned it has the same radius, but for the rounding of its ends
  }
  if (!shaped(now)) return null;
  const made = (has) => has(now) && !(shaped(was) && has(was));
  if (made((e) => !!e.mesh && !e.meshPts)) return now.kind === 'wall' ? 'slope-mesh' : 'outline-mesh';
  if (now.kind === 'wall' && made((e) => e.top === 'splice')) return 'slope-splice';
  return now.kind === 'wall' && made((e) => e.bars === 'imported') ? 'slope-imported' : null;
}

export function cleanRc(j, uid = (id, p) => id || p + '1') {
  if (!j || typeof j !== 'object') return null;
  const out = { settings: cleanSettings(j.settings), elements: [], loose: [] };
  const warnings = [], unsaid = [], unbent = [], unframed = [], unread = cleanBarSettings(j.settings).bad;
  if (unread.length) warnings.push(t('rc.warn.settings', { what: unread.map((k) => t('rc.set.' + k)).join(', ') }));
  const mt = cleanMeshTypes(j.meshTypes);   // MW.407: saved mesh sheet types (kept with the structure; a file from before has none)
  if (mt.length) out.meshTypes = mt;
  for (const e of (Array.isArray(j.elements) ? j.elements : []).slice(0, MAX_ELEMENTS)) {
    const r = cleanElement(e, barsMap);
    if (!r.ok) { warnings.push(errText(r)); continue; }
    if (r.element.innerDropped > (Number.isInteger(e.innerDropped) && e.innerDropped > 0 ? e.innerDropped : 0)) warnings.push(t('rc.warn.inner', { name: r.element.name || t('rc.kind.' + e.kind), n: r.element.innerDropped }));
    if (e.kind === 'beam' && e.under !== undefined && e.under !== null && r.element.under === undefined) unsaid.push(r.element.name || t('rc.kind.beam') + (e.id ? ' ' + String(e.id).slice(0, 12) : ''));
    if (e.kind === 'column' && e.crank !== undefined && e.crank !== null && r.element.crank === undefined) unbent.push(r.element.name || t('rc.kind.column') + (e.id ? ' ' + String(e.id).slice(0, 12) : ''));
    if ((e.kind === 'column' ? ['frame', 'pu', 'vs', 'start', 'rise'] : e.kind === 'beam' ? ['frame', 'pu'] : []).some((k) => e[k] !== undefined && e[k] !== null && r.element[k] === undefined)) unframed.push(r.element.name || t('rc.kind.' + e.kind) + (e.id ? ' ' + String(e.id).slice(0, 12) : ''));
    const ph = Number(e.phase);
    out.elements.push({ id: uid(e.id, 'r'), phase: Number.isInteger(ph) && ph >= 1 && ph <= 999 ? ph : 1, ...r.element });
  }
  if (unsaid.length) warnings.push(t('rc.warn.under', { n: unsaid.length, names: unsaid.slice(0, 3).join(', ') + (unsaid.length > 3 ? ', …' : '') }));
  if (unbent.length) warnings.push(t('rc.warn.crank', { n: unbent.length, names: unbent.slice(0, 3).join(', ') + (unbent.length > 3 ? ', …' : '') }));
  if (unframed.length) warnings.push(t('rc.warn.frame', { n: unframed.length, names: unframed.slice(0, 3).join(', ') + (unframed.length > 3 ? ', …' : '') }));
  // MW.1513: bars placed by hand and sets along a path (only a file that has them gets the key)
  const hand = [];
  let badHand = 0;
  for (const b of (Array.isArray(j.placed) ? j.placed : []).slice(0, MAX_PLACED)) {
    const r = cleanPlaced(b, BARS);
    if (!r.ok) { badHand++; continue; }
    const ph = Number(b.phase);
    hand.push({ id: uid(b.id, 'b'), phase: Number.isInteger(ph) && ph >= 1 && ph <= 999 ? ph : 1, ...r.rec });
  }
  if (hand.length) out.placed = hand;
  if (badHand) warnings.push(t('rc.warn.hand-dropped', { n: badHand }));
  let dropped = 0;
  for (const b of (Array.isArray(j.loose) ? j.loose : []).slice(0, MAX_LOOSE)) {
    const c = cleanLoose(b, BARS);
    if (!c) { dropped++; continue; }
    if (!c.bar) c.bar = 'Ø' + Math.round(c.db * 10) / 10;
    out.loose.push({ id: uid(b.id, 'x'), ...c });
  }
  if (dropped) warnings.push(t('rc.warn.loose-dropped', { n: dropped }));
  out.warnings = warnings;
  return out.elements.length || out.loose.length || out.placed || j.settings || mt.length ? out : null;
}

/** The saved sheet types of a file: named, each cleaned, no repeated name, at most 100. */
export function cleanMeshTypes(list) {
  const out = [], seen = new Set();
  for (const x of (Array.isArray(list) ? list : []).slice(0, 100)) {
    const r = cleanSheetType(x);
    if (!r.ok || !r.type.name || seen.has(r.type.name)) continue;
    seen.add(r.type.name); out.push(r.type);
  }
  return out;
}

/** Element labels: its name, else "Concrete beam 2" (numbered per kind in the model's order). */
export function rcLabels(rc) {
  const n = {}, out = new Map();
  for (const el of rc?.elements || []) { n[el.kind] = (n[el.kind] || 0) + 1; out.set(el.id, el.name || t('rc.label', { kind: t('rc.kind.' + el.kind), n: n[el.kind] })); }
  return out;
}

/** What a bar does, in words, for the schedule's "used for" column. */
export function roleText(el, g) {
  const base = g.role.replace(/:.*$/, '');
  // MW.1645: a corner radius of its own and a bar out of plane are said in words
  const curve = (g.radii ? ', ' + t('rc.role.radius', { r: [...new Set(g.radii)].join(' / ') }) : '') + (g.space ? ', ' + t('rc.role.space') : '');
  if (el.kind === 'placed') return t(g.set ? 'rc.role.hand-set' : 'rc.role.hand') + curve + (g.bends ? ': ' + g.bends : '');
  if (el.kind === 'loose') return (g.hostName ? t('rc.role.loose-in', { host: g.hostName }) : t('rc.role.loose')) + curve + (g.bends ? ': ' + g.bends : '');
  return t('rc.role.' + base) + ' (' + t('rc.kind.' + el.kind).toLowerCase() + ')' + (g.arc ? curve : '');
}

/** The bends of a bar with no standard shape, as the schedule shows them: "45° / −45°" (− = back the other way), "90° ∠30°" (its plane turned 30°). */
function bendText(pts) {
  let way = 1;
  return bendKey(pts).map(({ a, d }) => { if (d === 180) way = -way; return (way < 0 ? '−' : '') + a + '°' + (d && d !== 180 ? ' ∠' + String(d).replace('-', '−') + '°' : ''); }).join(' / ');
}
/** Loose bars as groups (identical bars of one host together), for the schedule, the view and the IFC writer. */
export function looseGroups(list) {
  const groups = [], byKey = new Map();
  for (const b of list || []) {
    const bar = barOf(b.bar);
    if (!bar) continue;
    const pts = unturn(b.pts, b.radii || b.rc);   // a model saved after an earlier version read the file still has them; the model itself is left as it is
    const rc = b.radii ? pts.slice(1, -1).map((p) => b.radii[b.pts.indexOf(p) - 1]) : b.rc;   // MW.1645: a corner radius of its own
    const shape = classify(pts);
    const dims = outDims(shape, pts, bar, b.rc);
    const length = centerLength(pts, rc);
    const form = shape === 'K' ? formOf(pts, rc, b.radii ? bendOf({ shape: 'K' }, bar) : b.rc) : null;
    const bends = shape === 'K' ? bendText(pts) : '';
    const key = [b.bar, shape, bends, b.mark || '', b.host?.guid || '', ...Object.values(dims).map((v) => Math.round(v)), Math.round(length), form?.key || ''].join('|');
    let g = byKey.get(key);
    if (!g) { g = { role: 'loose', bar: b.bar, shape, bends, dims, length, rc, ...(form ? { radii: form.radii, space: form.space, form: form.key } : {}), polys: [], ids: [], count: 0, mark: b.mark || '', hostName: b.host?.name || '', host: b.host || null }; byKey.set(key, g); groups.push(g); }
    g.polys.push(pts); g.ids.push(b.id); g.count++;
  }
  return groups;
}

/** How deep the steel deck under each slab is: Map(slab → mm), or null in a project without any (the mesh of a slab by points lies over it). */
const decksOf = (state) => { const l = (state.covers || []).filter((w) => w.kind === 'deck' && w.on?.slab).map((w) => [w.on.slab, shapeOf(w.shape, state.coverShapes)?.depth || 0]).filter((q) => q[1] > 0); return l.length ? new Map(l) : null; };
export const ctxOf = (state, settings, names) => ({ bars: barsMap, settings, elements: state.rc?.elements || [], footings: state.footings || [], placed: placedOf(state), ...(names ? { names } : {}), ...(decksOf(state) ? { decks: decksOf(state) } : {}) });
let kept = null;
/** The ctx of elementBars for other settings than the project's. How beams meet is found over the whole structure: kept from one element to the next while nothing of it changed. */
function ctxWith(state, settings) {
  const c = ctxOf(state, settings); if (!settings.fit) return c;
  const key = JSON.stringify([settings, c.footings, [...c.placed]]); if (kept && kept.key === key && kept.els.length === c.elements.length && kept.els.every((e, i) => e === c.elements[i])) return kept.c;
  kept = { key, els: [...c.elements], c }; return c;
}
/** The bars of one element of the structure as they would be with other settings (bar-lap-length.js); what cannot be made has none, as in rcBuild. */
export function barsWith(state, el, settings) {
  try { return elementBars(el, ctxWith(state, settings)).groups; } catch { return []; }
}
/** What the bars at the ends of an element's supports need and have, as they would be with other settings (rc-hooks.js); as in rcBuild. */
export function anchorsWith(state, el, settings) {
  try { return elementBars(el, ctxWith(state, settings)).anchors; } catch { return []; }
}
/** Which bars share a place in the joints as they are, also in a project that is not told of it: Map(id → [{ role, kind, other }]) (rc/aside.js). */
export const sharedBars = (state) => sharesIn(ctxOf(state, state.rc?.settings || cleanSettings({})));
export function rcBuild(state) {
  const rc = state.rc || null;
  const settings = rc ? rc.settings : cleanSettings({});
  const elements = rc?.elements || [];
  const labels = rcLabels(rc), ctx = ctxOf(state, settings, new Map(labels).set('ped', t('rc.fr.ped'))), placed = ctx.placed;
  const items = [], byId = new Map();
  for (const el of elements) {
    let res, checks;
    try { res = elementBars(el, ctx); checks = checkElement(el, res, ctx); }
    catch (e) { res = { groups: [], laps: [], anchors: [], body: bodyOf(el, placed.get(el.id)), info: {} }; checks = [{ id: 'build', code: 'build', clause: '', status: 'fail', severity: 'error', vars: { why: String(e.message || e).slice(0, 80) } }]; }
    const it = { el, res, checks };
    items.push(it); byId.set(el.id, it);
  }
  const seats = placedChecks(items, placed, barsMap, { beamFrame, columnFrame });
  const loose = looseGroups(rc?.loose || []);
  const hand = placedGroups(rc?.placed || [], BARS, settings);   // MW.1513; MW.1514: lapped bars as their pieces
  for (const g of hand) if (g.shape === 'K') g.bends = bendText(g.centre?.pts || g.polys[0]);   // same legs and other bends: another bar
  // mesh sheets: marked over the whole structure, one list (MW.407)
  const meshLaids = items.flatMap((i) => i.res.info?.mesh || []);
  assignMarks(meshLaids);
  const mesh = { ...meshList(meshLaids), laids: meshLaids };
  const masonry = masonryItems(state, barOf);
  const schedule = rcSchedule([...items.map((i) => ({ el: i.el, groups: i.res.groups, were: i.res.info?.were })), ...(hand.length ? [{ el: { id: 'placed', kind: 'placed' }, groups: hand }] : []), ...(loose.length ? [{ el: { id: 'loose', kind: 'loose' }, groups: loose }] : []), ...masonry.map((i) => ({ el: i.el, groups: i.res.groups }))], { bars: barsMap, barOf, roleLabel: roleText, settings, book: bookOf(state) });
  return { items, loose, hand, schedule, byId, settings, mesh, placed, seats, labels, ...(masonry.length ? { masonry } : {}) };
}

/** The mesh list as a table (header, rows, total) for the tab and the CSV: sizes in mm, areas in m², weight in kg. */
export function meshTable(mesh) {
  const m2 = (v) => Math.round(v / 1e4) / 100, kg = (v) => Math.round(v * 100) / 100;
  const head = ['rc.mesh.col.mark', 'rc.mesh.col.kind', 'rc.mesh.col.length', 'rc.mesh.col.width', 'rc.mesh.col.count', 'rc.mesh.col.wl', 'rc.mesh.col.wc', 'rc.mesh.col.laid', 'rc.mesh.col.bought', 'rc.mesh.col.kg'].map((k) => t(k));
  const rows = mesh.rows.map((r) => [r.mark, t(r.full ? 'rc.mesh.kind.full' : 'rc.mesh.kind.cut'), Math.round(r.length), Math.round(r.width), r.count, r.nL, r.nC, m2(r.areaLaid), m2(r.areaBought), kg(r.weight)]);
  const T = mesh.totals;
  return [head, ...rows, [t('rc.mesh.col.total'), '', '', '', T.count, '', '', m2(T.areaLaid), m2(T.areaBought), kg(T.weight)]];
}

export function mergeSchedule(foot, rcs) {
  let rows = [...foot.rows, ...rcs.schedule.rows]; const steels = new Set(rows.map((r) => r.fy)); steels.delete(undefined);
  if (steels.size > 1) rows = rows.map((r) => (r.fy === undefined ? r : { ...r, roles: [...r.roles, r.grade] }));   // two marks of the same form and another steel (bar-sent.js): every list says which
  return { rows, byFooting: foot.byFooting, byElement: rcs.schedule.byElement, fittings: rcs.schedule.fittings, footRows: foot.rows, rcRows: rcs.schedule.rows };
}

const r1 = (v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
/** What a check's text is filled with, in words and rounded. */
function checkVars(c) {
  const rnd = c.req?.unit === 'pct' ? (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v) : r1;   // 0.17 % against 0.18 % must not read as 0.2 and 0.2
  const vars = { ...c.vars, clause: c.clause, found: rnd(c.found?.value), req: rnd(c.req?.value), unit: c.req?.unit === 'pct' ? '%' : c.req?.unit || '' };
  if (vars.role) vars.role = t('rc.role.' + String(vars.role).replace(/:.*$/, '').replace(/^(f[12])-u$/, '$1-h'));   // a wall's u bars are its horizontal ones
  if (vars.other) vars.other = t('rc.role.' + vars.other);
  if (vars.end !== undefined && c.code !== 'mesh-lap') vars.end = t(vars.end ? 'rc.end.end' : 'rc.end.start');
  if (vars.zone) vars.zone = t('rc.zone.' + vars.zone);
  if (vars.exposure) vars.exposure = t('rc.exposure.' + vars.exposure);
  if (vars.from) vars.from = t('rc.from.' + vars.from);
  if (vars.dir) vars.dir = vars.dir.toUpperCase();
  if (vars.frame) vars.frame = t('rc.frame.' + vars.frame);
  if (vars.kind) vars.kind = t('rc.lapkind.' + vars.kind);
  if (vars.which) vars.which = barsWords(Object.fromEntries(String(vars.which).split(' ').map((s) => [s[0], s.slice(1).split(',')])));
  if (vars.layer && /^(bottom|top|near|far)$/.test(vars.layer)) vars.layer = t('rc.mesh.layer.' + vars.layer);
  return vars;
}
/** A check in words. */
export function checkText(c) {
  return t('rc.chk.' + (c.say || c.code), checkVars(c)) + (c.vars?.hook_r ? '. ' + hookWords(c.vars, 'hook_') : '');
}
/** What the shop has to know of a beam at its columns, for the notes of its sheet (rc/joints.js). */
export function sheetNotes(it) {
  const of = (code) => it.checks.find((c) => c.code === code)?.vars, a = of('fit-top'), b = of('fit-bot');
  const k = it.res.info?.crank, R = it.res.info?.runs, ties = R ? [t(R.joints.every((j) => j.left) ? 'rc.sheet.jt.left' : R.joints.some((j) => j.left) ? 'rc.sheet.jt.some' : 'rc.sheet.jt')] : []; if (it.el.kind === 'column') { const at = heightsToSay({ el: it.el, info: it.res.info }); if (at.length) ties.push(t('rc.sheet.ties.at', { list: at.join(', ') })); } if (it.el.kind === 'column' && !k?.shift) return ties; if (k?.shift) { const v = of('crank'); return [...ties, t('rc.sheet.crank', { up: v.up, low: Math.round(k.low), high: Math.round(k.high), by: v.by }), t('rc.sheet.crank.ties')]; }
  return [...(of('joint') || of('joint-one') ? [t('rc.sheet.joint')] : []), ...(a ? [t('rc.sheet.fit.top', a)] : []), ...(b ? [t('rc.sheet.fit.bot', b)] : []),
    ...['top', 'bot'].filter((r) => it.res.info?.aside?.[r]?.moved.length).map((r) => t('rc.sheet.aside', { role: t('rc.role.' + r), at: it.res.info[r].ys.map((y) => Math.round(it.el.w / 2 + y)).join(', ') }))];
}
/** The checks the Problems panel shows: failures, and anchorage nobody can check because the support is not known. */
export function rcProblems(rb, labelOf = (id) => rb.labels.get(id) || id) {
  const out = [];
  for (const { el, checks } of rb.items) {
    const label = labelOf(el.id);
    for (const c of checks) {
      if (c.status === 'ok' || (c.status === 'note' && c.code !== 'anchor-unknown' && !c.ask)) continue;
      out.push({
        id: 'rc:' + el.id + ':' + c.id, code: 'rc.' + c.code, severity: c.status === 'note' ? 'note' : c.severity,
        msg: { key: 'rc.chk.' + (c.say || c.code), vars: Object.fromEntries(Object.entries(c.vars || {}).filter(([, v]) => typeof v === 'number' || (typeof v === 'string' && v.length < 60))), words: wordsOf(checkVars(c), c.vars) },
        text: label + ': ' + checkText(c) + (c.clause ? ' (' + c.clause + ')' : ''),
        about: [{ kind: 'rc', id: el.id, label }], source: { kind: 'check', name: 'detailcraft.rebar' }, clause: c.clause,
        ...(c.req ? { req: c.req } : {}), ...(c.found ? { found: c.found } : {}),
      });
    }
  }
  return out;
}

export function rcAnchor(state, ref) {
  if (!ref || !state?.rc) return null;
  if (ref.kind === 'rcbar') { const b = state.rc.loose.find((x) => x.id === ref.id); return b ? b.pts[Math.floor(b.pts.length / 2)].slice() : null; }
  if (ref.kind === 'rchand') { const b = state.rc.placed?.find((x) => x.id === ref.id); return b ? (b.set ? b.set.path[0] : b.frame.o).slice() : null; }
  if (ref.kind !== 'rc') return null;
  const el = state.rc.elements.find((x) => x.id === ref.id);
  if (!el) return null;
  if (isArc(el)) { const G = geoOf(el); return [...G.at(G.L / 2, -el.t / 2), (el.z0 + el.z1) / 2]; }   // the middle of its box is in the air
  const B = bodyOf(el), [a, b, c] = B.size, [u, v] = el.kind === 'slab' && B.ring ? ringPoint(B.ring) : [a / 2, b / 2];   // the middle of an L may be outside it; half the highest height of a sloped wall never is
  return [0, 1, 2].map((i) => B.o[i] + B.ex[i] * u + B.ey[i] * v + B.ez[i] * c);
}
