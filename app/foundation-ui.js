/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foundation-ui.js — DetailCraft's Foundation tab (0.8 round 2, EG.5): the soil you describe, the column loads on each footing (typed, or taken from
 * the Analysis tab's support reactions), and foundation.js's checks with their clauses. An aid for an engineer to check.
 *
 *   mountFoundation(app) → { panel() → [nodes], problems() → [problem], check(footingId) }
 *   app = { getModel, edit(label, fn), print(text), rerender(), setProblems(list), label(id), select(ref), analysisResult() → { frame, sol } | null }
 */
import { el } from './ui-util.js';
import { wordsOf } from './msg-words.js';
import { t, has } from './i18n.js';
import { readNum, readCount } from './numtext.js';
import { frame } from './geom.js';
import { SOIL_DEFAULTS, checkFooting, toFootingAxes, columnOnFooting, worstSet, flexibleMat, pileGroup, retainingWall, strengthOf, FC_OFFER, FC_SPAN } from './foundation.js';
import { topOf } from './foot-rec.js';
import { setStop, takeStop } from './foundation-take.js';
import { takenFrom, fromNow, saysFrom } from './foundation-from.js';

const SET_KEYS = ['P', 'Vx', 'Vy', 'Mx', 'My'];
const base = (id) => id.replace(/-[xy]$/, '');

export function mountFoundation(app) {
  const model = () => app.getModel();
  const fnd = () => model().state.foundation || { soil: { ...SOIL_DEFAULTS }, loads: {} };
  const soil = () => ({ ...SOIL_DEFAULTS, ...fnd().soil });
  const save = (label, fn) => app.edit(label, (tx) => {
    const cur = JSON.parse(JSON.stringify(fnd()));
    fn(cur);
    for (const id of Object.keys(cur.from || {})) if (!cur.loads[id]) delete cur.from[id];
    if (cur.from && !Object.keys(cur.from).length) delete cur.from;
    tx.s.foundation = cur;
  });
  const again = (label, fn) => { save(label, fn); app.rerender(); };
  const cache = new Map();
  function check(id) {
    const m = model(), f = m.state.footings.find((x) => x.id === id), loads = fnd().loads[id];
    if (!f || !loads?.length) return null;
    const key = id + ':' + m.version;
    if (!cache.has(key)) { if (cache.size > 60) cache.clear(); cache.set(key, checkFooting(f, loads, soil())); }
    return cache.get(key);
  }
  const matCache = new Map();
  /** The footing taken as a plate on springs (0.8 round 3, EG.5): only when the person switched it on and gave a subgrade modulus. */
  function matCheck(id) {
    const m = model(), f = m.state.footings.find((x) => x.id === id), loads = fnd().loads[id];
    if (!f || !loads?.length || !fnd().mats?.[id] || loads.some((l) => l.wall)) return null;   // a wall footing is a strip: no mat analysis
    const key = id + ':' + m.version;
    if (!matCache.has(key)) { if (matCache.size > 8) matCache.clear(); matCache.set(key, flexibleMat(f, loads, soil())); }
    return matCache.get(key);
  }
  const wallsOf = () => (fnd().walls || []).map((w) => ({ w, r: retainingWall(w, w.soil) }));
  const pilesOf = () => (fnd().piles || []).map((g) => ({ g, r: pileGroup(g.piles, g.load, g.cap) }));
  const keyOf = (c) => { const k = 'fnd.chk.' + base(c.id); return c.vars?.why === 'fc' ? k + '.fc' : c.vars?.why === 'least' ? k + '.least' : (c.vars?.wall || c.vars?.why === 'wall') && has(k + '.wall') ? k + '.wall' : c.status === 'note' && has(k + '.note') ? k + '.note' : c.vars?.by === 'hook-too' && has(k + '.hook') ? k + '.hook' : k; };
  const varsOf = (c) => ({ ...c.vars, dir: c.vars?.dir ? c.vars.dir.toUpperCase() : '', n: c.vars?.where && c.vars.where !== 'interior' ? c.vars.n + ' (' + t('fnd.where.' + c.vars.where) + ')' : c.vars?.n, status: t('fnd.status.' + c.status) }), textOf = (c) => t(keyOf(c), varsOf(c)), msgOf = (c) => ({ key: keyOf(c), vars: c.vars, words: wordsOf(varsOf(c), c.vars) });
  const open = (c) => c.vars?.why === 'fc', statusOf = (c) => (open(c) ? t('fnd.status.open') : t('fnd.status.' + c.status) + (c.status !== 'note' && Number.isFinite(c.ratio) ? ' ' + Math.round(c.ratio * 100) + '%' : ''));
  function problems() {
    const out = [];
    for (const f of model().state.footings) {
      const r = check(f.id);
      if (!r) continue;
      const label = app.label(f.id), n = fromNow(model().state, f.id, model().version);
      if (n?.old) out.push({ id: 'fnd:from:' + f.id, code: 'fnd.from', severity: 'warning', msg: { key: 'fnd.from.old', vars: {} }, text: label + ': ' + t('fnd.from.old'), about: [{ kind: 'footing', id: f.id, label }], source: { kind: 'engine', name: 'detailcraft.foundation' } });
      for (const c of r.checks) {
        if (c.status !== 'fail' && !['liftoff', 'strength-low', 'strength-uplift'].includes(c.id) && !(c.id === 'concrete' && open(c))) continue;
        out.push({ id: 'fnd:' + c.id + ':' + f.id + (c.vars?.n ? ':' + c.vars.n : ''), code: 'fnd.' + base(c.id), severity: c.status === 'fail' ? 'error' : 'warning', msg: msgOf(c),
          text: label + ': ' + textOf(c) + ' (' + c.clause + ')', about: [{ kind: 'footing', id: f.id, label }], source: { kind: 'engine', name: 'detailcraft.foundation' }, clause: c.clause,
          ...(Number.isFinite(c.ratio) && c.capacity ? { req: { op: '<=', value: Math.round(c.capacity * 100) / 100, unit: c.unit }, found: { value: Math.round(c.demand * 100) / 100, unit: c.unit } } : {}) });
      }
    }
    const push = (c, label, about, idKey) => {
      if (c.status !== 'fail') return;
      out.push({ id: 'fnd:' + c.id + ':' + idKey, code: 'fnd.' + base(c.id), severity: 'error', msg: msgOf(c), text: label + ': ' + textOf(c) + ' (' + c.clause + ')', about,
        source: { kind: 'engine', name: 'detailcraft.foundation' }, clause: c.clause,
        ...(Number.isFinite(c.ratio) && c.capacity ? { req: { op: '<=', value: Math.round(c.capacity * 100) / 100, unit: c.unit }, found: { value: Math.round(c.demand * 100) / 100, unit: c.unit } } : {}) });
    };
    for (const f of model().state.footings) {
      const r = matCheck(f.id);
      if (r) for (const c of r.checks) push(c, app.label(f.id), [{ kind: 'footing', id: f.id, label: app.label(f.id) }], f.id + (c.vars?.n ? ':' + c.vars.n : ''));
    }
    for (const { w, r } of wallsOf()) for (const c of r.checks) push(c, w.name, [], w.id);
    for (const { g, r } of pilesOf()) for (const c of r.checks) push(c, g.name, [], g.id);
    return out;
  }
  // ---- the Analysis reactions as loads ----
  function takeFromAnalysis(serviceKey, strengthKey) {
    const res = app.analysisResult?.();
    if (!res?.sol?.results) { app.print(t('fnd.err.noanalysis')); return; }
    const nodes = new Map(res.frame.model.nodes.map((n) => [n.id, n])), idx = new Map(res.frame.model.nodes.map((n, k) => [n.id, k]));
    let got = 0;
    const next = {}, from = {}, unsized = [], picked = [], lifts = [], blind = [];
    const all = sets(), many = { service: keysOf(serviceKey, all), strength: keysOf(strengthKey, all) }, nameOf = (k) => all.find((x) => x.key === k)?.name || k;
    const stop = takeStop(model().state, res, [...many.service, ...many.strength], model().version); if (stop) { app.print(stopText(stop)); app.rerender(); return; }
    for (const f of model().state.footings) {
      const a = (f.rotation || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      const list = [];
      let sized = true;
      for (const sp of res.frame.model.supports) {
        const n = nodes.get(sp.node);
        if (!n) continue;
        const dx = n.x - f.x, dy = n.y - f.y, lx = c * dx + s * dy, ly = -s * dx + c * dy;
        if (Math.abs(lx) > f.L / 2 + 1 || Math.abs(ly) > f.B / 2 + 1 || n.z < f.top - f.H - 1 || n.z > Math.max(f.top + f.H, topOf(f) + 1)) continue;
        const k = idx.get(sp.node), at = (key) => { const R = res.sol.results[key]; return R ? toFootingAxes(Array.from(R.reactions.subarray(6 * k, 6 * k + 6)), f.rotation || 0) : null; };
        const at2 = (q) => Math.hypot(q[0] - n.x, q[1] - n.y) < 2, cols = model().state.members.filter((m) => m.type === 'column' && at2(m.start));
        const col = cols.find((m) => [m.start, m.end].some((q) => at2(q) && Math.abs(q[2] - n.z) < 2)) || cols[0];   // of the columns one above another, the one that stands here
        const w = col && app.profileSize?.(col.profile);
        if (!w) { sized = false; break; }   // punching goes by the column's size: it is not made up
        const on = columnOnFooting(w, frame(col.start, col.end, col.rotation || 0).v, f.rotation || 0);
        list.push({ x: Math.round(lx), y: Math.round(ly), cx: on[0], cy: on[1], at });
      }
      if (!sized) unsized.push(app.label(f.id));
      else if (list.length) {
        const load = list.map(({ at, ...l }) => l), used = {}, chosen = {};
        for (const kind of ['service', 'strength']) {
          const keys = many[kind].filter((k) => list.every((l) => l.at(k))), cand = keys.map((k) => list.map(({ at, ...l }) => ({ ...l, [kind]: at(k) })));
          if (!keys.length) continue;
          const { i, uplift } = keys.length > 1 ? worstSet(f, cand, soil(), kind) : { i: 0, uplift: [] };
          load.forEach((l, q) => { l[kind] = cand[i][q][kind]; });
          used[kind] = nameOf(keys[i]); chosen[kind] = { k: keys[i], n: nameOf(keys[i]), of: keys.length };
          if (kind === 'strength' && keys.length > 1 && !strengthOf(f, soil()).fc) blind.push(app.label(f.id));
          if (uplift.length) lifts.push(app.label(f.id) + ' (' + nameOf(keys[uplift[0]]) + ')');
        }
        next[f.id] = load; if (chosen.service || chosen.strength) from[f.id] = takenFrom(soil(), res, f, load, chosen); got += list.length;
        picked.push(app.label(f.id) + ': ' + Object.values(used).join(' / '));
      }
    }
    const skipped = unsized.length ? t('fnd.err.nosize', { list: unsized.join(', ') }) : '';
    if (!got) { app.print(skipped || t('fnd.err.nosupports')); return; }
    again(t('fnd.undo.take'), (x) => { x.loads = { ...x.loads, ...next }; x.from = { ...x.from }; for (const id of Object.keys(next)) { delete x.from[id]; if (from[id]) x.from[id] = from[id]; } });
    app.print(t('fnd.took', { n: got }) + ' ' + t('fnd.took-sets', { list: picked.slice(0, 6).join('; ') + (picked.length > 6 ? ' …' : '') }) + (lifts.length ? ' ' + t('fnd.took-uplift', { list: lifts.slice(0, 6).join('; ') + (lifts.length > 6 ? ' …' : '') }) : '') + (blind.length ? ' ' + t('fnd.took-blind', { list: blind.slice(0, 6).join(', ') + (blind.length > 6 ? ' …' : ''), fc: FC_OFFER }) : '') + leftOut() + (skipped ? ' ' + skipped : ''));
  }
  // ---- the panel ----
  let fid = 0;
  const field = (text, input) => { input.id = input.id || 'dc-fn' + (++fid); return [el('label', { for: input.id }, text), input]; };
  const num = (value, onSet, lo = -Infinity, hi = Infinity, read = readNum) => {
    const i = el('input', { type: 'text', className: 'dc-input dc-num', value: String(Math.round(value * 1000) / 1000), autocomplete: 'off', spellcheck: false });
    i.addEventListener('change', () => { const r = read(i.value); if (!r.ok || r.value < lo || r.value > hi) { i.setAttribute('aria-invalid', 'true'); app.print(r.code === 'count' ? t('calc.err.count', { text: r.text }) : t('app.num.bad')); return; } i.removeAttribute('aria-invalid'); onSet(r.value); });
    return i;
  };
  /** Why loads are not taken (foundation-take.js). The footings keep the ones they have. */
  const stopText = (s) => (s.code === 'old' ? t('fnd.err.old') : t('frame.stop.' + s.code, { list: s.cases.slice(0, 6).join(', ') }) + ' ' + t('fnd.err.not-taken'));
  /** The reactions lack what stood on, and what weighed, a member left out of the analysis: said before and after they are taken. */
  const leftOut = () => { const n = app.analysisResult?.()?.frame?.left?.members.length; return n ? ' ' + t('fnd.left-out', { n }) : ''; };
  const sel = { service: null, strength: null };
  function sets() {
    const res = app.analysisResult?.();
    if (!res?.sol?.results) return [];
    const model_ = res.frame.model;
    return Object.entries(res.sol.results).map(([k, R]) => ({ key: k, name: R.name || k, limit: k.startsWith('combo:') ? model_.combos.find((c) => 'combo:' + c.id === k)?.limit : null }));
  }
  const WORST = 'worst:';      // 'worst:service': every combination marked so, and each footing keeps the one its checks go worst with
  const keysOf = (key, ss) => (key?.startsWith(WORST) ? ss.filter((x) => x.limit === key.slice(WORST.length)).map((x) => x.key) : key ? [key] : []);
  /** What a list starts at: all the combinations of its kind; with none, a combination of no kind for service, and nothing for strength (unfactored loads would pass for factored ones). */
  function choices(kind) {
    const ss = sets(), n = ss.filter((x) => x.limit === kind).length;
    const list = [...(n ? [{ key: WORST + kind, name: t('fnd.set-worst', { n }) }] : []), ...(kind === 'strength' ? [{ key: '', name: t('fnd.set-none') }] : []), ...ss];
    const own = list.some((x) => x.key === sel[kind]);      // sel = what the person chose; else what fits the combinations there are now
    return { list, key: own ? sel[kind] : (n ? list[0] : kind === 'strength' ? { key: '' } : ss.find((x) => x.key.startsWith('combo:') && !x.limit) || ss[0]).key };
  }
  function panel() {
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, t('fnd.title')))];
    out.push(el('p', { className: 'dc-note' }, t('fnd.intro')));
    const s = soil();
    const sf = (key, lo, hi) => num(s[key], (v) => again(t('fnd.undo.soil'), (x) => { x.soil = { ...SOIL_DEFAULTS, ...x.soil, [key]: v }; }), lo, hi);
    const fcGiven = (v) => { if (v && (v < FC_SPAN[0] || v > FC_SPAN[1])) { app.print(t('fnd.fc-span', { lo: FC_SPAN[0], hi: FC_SPAN[1] })); app.rerender(); return; } again(t('fnd.undo.soil'), (x) => { const { fc, ...q } = { ...SOIL_DEFAULTS, ...x.soil }; x.soil = v ? { ...q, fc: v } : q; }); };
    out.push(el('div', { className: 'dc-props' },
      ...field(t('fnd.qa'), sf('qa', 0, 1e5)), ...field(t('fnd.mu'), sf('mu', 0, 2)), ...field(t('fnd.fill'), sf('fill', 0, 1e5)), ...field(t('fnd.gamma-soil'), sf('gammaSoil', 5, 30)),
      ...field(t('fnd.fs-slide'), sf('fsSlide', 1, 10)), ...field(t('fnd.fs-ot'), sf('fsOt', 1, 10)), ...field(t('fnd.fy'), sf('fy', 200, 700)),
      ...field(t('fnd.es'), sf('Es', 0, 1e4)), ...field(t('fnd.nu'), sf('nu', 0, 0.5)), ...field(t('fnd.slim'), sf('slim', 1, 1000)), ...field(t('fnd.ks'), sf('ks', 0, 1e6)), ...field(t('fnd.fc-given'), num(s.fc || 0, fcGiven))));
    // the Analysis
    const ss = sets();
    if (ss.length) {
      const mkSel = (kind) => { const { list, key } = choices(kind), e = el('select', { className: 'select-cc', dataset: { fndSet: kind } }, ...list.map((x) => el('option', { value: x.key, selected: x.key === key }, x.name))); e.addEventListener('change', () => { sel[kind] = e.value; }); return e; };
      out.push(el('div', { className: 'dc-props' }, ...field(t('fnd.set-service'), mkSel('service')), ...field(t('fnd.set-strength'), mkSel('strength')),
        el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { fndTake: '' }, onclick: () => takeFromAnalysis(choices('service').key, choices('strength').key) }, t('fnd.take'))));
      const stop = ['service', 'strength'].flatMap((k) => keysOf(choices(k).key, ss)).map((k) => setStop(model().state.analysis, k)).find(Boolean); if (stop) out.push(el('p', { className: 'dc-note fa-warn', role: 'alert', dataset: { fndStop: stop.code } }, stopText(stop)));
      if (leftOut()) out.push(el('p', { className: 'dc-note fa-warn', dataset: { fndLeft: '' } }, leftOut().trim()));
    } else out.push(el('p', { className: 'dc-note' }, t('fnd.take.none')));
    app.setProblems?.(problems());
    const footings = model().state.footings;
    if (!footings.length) { out.push(el('p', { className: 'dc-note', dataset: { fndNone: '' } }, t('fnd.none'))); return out; }
    for (const f of footings) {
      const loads = fnd().loads[f.id] || [];
      const label = app.label(f.id);
      out.push(el('h4', { className: 'dc-fnd-h' }, label, ' ', el('span', { className: 'dc-note' }, `${f.L} × ${f.B} × ${f.H}`), ' ',
        el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => app.select({ kind: 'footing', id: f.id }) }, t('app.rep.select'))));
      if (f.peds || f.upper || f.band) out.push(el('p', { className: 'dc-note', dataset: { fndMore: '' } }, t('foot.fnd.note')));
      const WSET = ['P', 'Vy', 'Mx'], WHEAD = { P: 'pm', Vy: 'vym', Mx: 'mxm' };
      const kindSel = (l, i) => {
        const e = el('select', { className: 'select-cc', dataset: { fndKind: f.id + ':' + i }, title: t('fnd.load.kind'), 'aria-label': t('fnd.load.kind') },
          ...[['', 'fnd.kind.column'], ['concrete', 'fnd.kind.concrete'], ['masonry', 'fnd.kind.masonry']].map(([v, k]) => el('option', { value: v, selected: (l.wall || '') === v }, t(k))));
        e.addEventListener('change', () => again(t('fnd.undo.load-kind'), (x) => {
          const q = x.loads[f.id][i];
          if (e.value) {
            if (!q.wall) { delete q.x; delete q.cx; delete q.cy; for (const k of ['service', 'strength']) if (q[k]) { delete q[k].Vx; delete q[k].My; } q.t = q.t || 200; }
            q.wall = e.value;
          } else if (q.wall) {
            delete q.wall; delete q.t; q.x = 0; q.cx = 300; q.cy = 300;
            for (const k of ['service', 'strength']) if (q[k]) q[k] = { P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0, ...q[k] };
          }
        }));
        return e;
      };
      const isWall = (l) => l.wall === 'concrete' || l.wall === 'masonry';
      const wallRows = [];
      const rows = loads.map((l, i) => {
        if (isWall(l)) {
          const cell = (v, set, w = 7) => { const n = num(v, set); n.size = w; return el('td', {}, n); };
          const upd = (fn) => again(t('fnd.undo.load'), (x) => { fn(x.loads[f.id][i]); });
          const setRow = (kind) => WSET.map((k) => cell(l[kind]?.[k] ?? 0, (v) => upd((q) => { q[kind] = { P: 0, Vy: 0, Mx: 0, ...q[kind], [k]: v }; })));
          const del = el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => again(t('fnd.undo.load-del'), (x) => { x.loads[f.id].splice(i, 1); if (!x.loads[f.id].length) delete x.loads[f.id]; }) }, t('fnd.load.del'));
          wallRows.push(el('table', { className: 'dc-table', dataset: { fndWallLoad: f.id + ':' + i } },
            el('thead', {}, el('tr', {}, el('th', {}), ...WSET.map((k) => el('th', {}, t('fnd.col.' + WHEAD[k]))), el('th', {}, t('fnd.col.wt')), el('th', {}, t('fnd.col.wy')), el('th', {}))),
            el('tbody', {}, el('tr', {}, el('th', {}, t('fnd.row.service')), ...setRow('service'), cell(l.t ?? 200, (v) => { if (v >= 50 && v <= 2000) upd((q) => { q.t = v; }); else app.print(t('app.num.bad')); }), cell(l.y ?? 0, (v) => upd((q) => { q.y = v; })), el('td', {}, kindSel(l, i), ' ', del)),
              el('tr', {}, el('th', {}, t('fnd.row.strength')), ...setRow('strength'), el('td', { colSpan: 3 })))));
          return [];
        }
        const cell = (v, set, w = 7) => { const n = num(v, set); n.size = w; return el('td', {}, n); };
        const upd = (fn) => again(t('fnd.undo.load'), (x) => { fn(x.loads[f.id][i]); });
        const setRow = (kind) => SET_KEYS.map((k) => cell(l[kind]?.[k] ?? 0, (v) => upd((q) => { q[kind] = { P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0, ...q[kind], [k]: v }; })));
        return [
          el('tr', { dataset: { fndLoad: f.id + ':' + i } }, el('th', {}, t('fnd.row.service')), ...setRow('service'), cell(l.x, (v) => upd((q) => { q.x = v; })), cell(l.y, (v) => upd((q) => { q.y = v; })), cell(l.cx, (v) => upd((q) => { q.cx = v; })), cell(l.cy, (v) => upd((q) => { q.cy = v; })),
            el('td', {}, kindSel(l, i), ' ', el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => again(t('fnd.undo.load-del'), (x) => { x.loads[f.id].splice(i, 1); if (!x.loads[f.id].length) delete x.loads[f.id]; }) }, t('fnd.load.del')))),
          el('tr', {}, el('th', {}, t('fnd.row.strength')), ...setRow('strength'), el('td', { colSpan: 5 })),
        ];
      }).flat();
      out.push(...wallRows);
      if (rows.length) out.push(el('table', { className: 'dc-table', dataset: { fndLoads: f.id } },
        el('thead', {}, el('tr', {}, el('th', {}), ...SET_KEYS.map((k) => el('th', {}, t('fnd.col.' + k.toLowerCase()))), ...['x', 'y', 'cx', 'cy'].map((k) => el('th', {}, t('fnd.col.' + k))), el('th', {}))), el('tbody', {}, ...rows)));
      const src = fromNow(model().state, f.id, model().version), says = src && saysFrom(src, t);
      if (says) out.push(el('p', { className: 'dc-note', dataset: { fndFrom: f.id } }, says.text), ...(says.warn.length ? [el('p', { className: 'dc-note fa-warn', role: 'alert', dataset: { fndFromOld: f.id } }, says.warn.join(' '))] : []));
      out.push(el('button', { type: 'button', className: 'dc-linkbtn', dataset: { fndAdd: f.id }, onclick: () => again(t('fnd.undo.load-add'), (x) => { (x.loads[f.id] ||= []).push({ x: 0, y: 0, cx: 300, cy: 300, service: { P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0 }, strength: { P: 0, Vx: 0, Vy: 0, Mx: 0, My: 0 } }); }) }, t('fnd.load.add')));
      const r = check(f.id);
      if (!r) { out.push(el('p', { className: 'dc-note' }, t('fnd.noloads'))); continue; }
      const isMat = !!fnd().mats?.[f.id];
      out.push(el('label', { className: 'check dc-fnd-mat' }, el('input', { type: 'checkbox', checked: isMat, dataset: { fndMat: f.id }, onchange: (e) => again(t('fnd.undo.mat'), (x) => { x.mats = { ...(x.mats || {}) }; if (e.target.checked) x.mats[f.id] = true; else delete x.mats[f.id]; if (!Object.keys(x.mats).length) delete x.mats; }) }), ' ', t('fnd.mat.on')));
      if (isMat && loads.some(isWall)) out.push(el('p', { className: 'dc-note', dataset: { fndMatWall: f.id } }, t('fnd.mat.wall')));
      out.push(el('table', { className: 'dc-table', dataset: { fndChecks: f.id } }, el('thead', {}, el('tr', {}, ...['check', 'result', 'clause'].map((k) => el('th', {}, t('fnd.col.' + k))))),
        el('tbody', {}, ...r.checks.map((c) => el('tr', { className: c.status === 'fail' ? 'is-hard' : '', dataset: { fndCheck: c.id, status: c.status } }, el('td', {}, textOf(c)), el('td', {}, statusOf(c)), el('td', {}, c.clause))))));
      if (r.checks.some((c) => c.id === 'concrete' && open(c))) out.push(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { fndFc: f.id }, onclick: () => fcGiven(FC_OFFER) }, t('fnd.fc-accept', { fc: FC_OFFER }))));
      const mr = matCheck(f.id);
      if (mr) {
        out.push(el('h5', { className: 'dc-fnd-h' }, t('fnd.mat.title')));
        if (mr.ok) out.push(el('p', { className: 'dc-note', dataset: { fndMatInfo: f.id } }, t('fnd.mat.info', { nodes: mr.nodes, size: Math.round(mr.size), w: Math.round(mr.settleMax * 10) / 10, q: Math.round(mr.qMax), mx: Math.round(mr.MxPos), v: Math.round(mr.Vmax) })));
        out.push(el('table', { className: 'dc-table', dataset: { fndMatChecks: f.id } }, el('thead', {}, el('tr', {}, ...['check', 'result', 'clause'].map((k) => el('th', {}, t('fnd.col.' + k))))),
          el('tbody', {}, ...mr.checks.map((c) => el('tr', { className: c.status === 'fail' ? 'is-hard' : '', dataset: { fndCheck: c.id, status: c.status } }, el('td', {}, textOf(c)), el('td', {}, statusOf(c)), el('td', {}, c.clause))))));
      }
    }
    out.push(...pileSection(), ...wallSection());
    out.push(el('p', { className: 'dc-note' }, t('fnd.note')));
    return out;
  }

  // ---- pile groups and retaining walls (0.8 round 3, EG.5): kept in the file, checked as you type ----
  const resultTable = (key, checks) => el('table', { className: 'dc-table', dataset: { [key]: '' } }, el('thead', {}, el('tr', {}, ...['check', 'result', 'clause'].map((k) => el('th', {}, t('fnd.col.' + k))))),
    el('tbody', {}, ...checks.map((c) => el('tr', { className: c.status === 'fail' ? 'is-hard' : '', dataset: { fndCheck: c.id, status: c.status } }, el('td', {}, textOf(c)), el('td', {}, statusOf(c)), el('td', {}, c.clause)))));
  const nextId = (list, pre) => { let n = list.length + 1; while (list.some((x) => x.id === pre + n)) n++; return pre + n; };
  function pileSection() {
    const out = [el('h4', { className: 'dc-fnd-h' }, t('fnd.pile.title')), el('p', { className: 'dc-note' }, t('fnd.pile.intro'))];
    const groups = pilesOf();
    groups.forEach(({ g, r }, gi) => {
      const upd = (label, fn) => again(label, (x) => { fn(x.piles[gi]); });
      out.push(el('div', { className: 'dc-props', dataset: { fndPile: g.id } },
        ...field(t('fnd.pile.name'), (() => { const i = el('input', { type: 'text', className: 'dc-input', value: g.name, maxLength: 60 }); i.addEventListener('change', () => upd(t('fnd.undo.pile'), (q) => { q.name = i.value.trim().slice(0, 60) || q.name; })); return i; })()),
        ...field(t('fnd.col.p'), num(g.load.P, (v) => upd(t('fnd.undo.pile'), (q) => { q.load.P = v; }))), ...field(t('fnd.col.mx'), num(g.load.Mx, (v) => upd(t('fnd.undo.pile'), (q) => { q.load.Mx = v; }))),
        ...field(t('fnd.col.my'), num(g.load.My, (v) => upd(t('fnd.undo.pile'), (q) => { q.load.My = v; }))),
        ...field(t('fnd.pile.cap-c'), num(g.cap.compression, (v) => upd(t('fnd.undo.pile'), (q) => { q.cap.compression = v; }), 0)), ...field(t('fnd.pile.cap-t'), num(g.cap.tension, (v) => upd(t('fnd.undo.pile'), (q) => { q.cap.tension = v; }), 0))));
      out.push(el('p', { className: 'dc-note', dataset: { fndPileReactions: g.id } }, t('fnd.pile.reactions', { n: g.piles.length, list: r.reactions.map((v) => Math.round(v * 10) / 10).join(', ') })));
      out.push(resultTable('fndPileChecks', r.checks));
      out.push(el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => again(t('fnd.undo.pile-del'), (x) => { x.piles.splice(gi, 1); if (!x.piles.length) delete x.piles; }) }, t('fnd.load.del')));
    });
    // a new group from a grid: nx × ny piles at a spacing (mm)
    const grid = { nx: 2, ny: 2, s: 900 };
    const gf = (key, lo, hi, read) => num(grid[key], (v) => { grid[key] = v; }, lo, hi, read);
    const nxIn = gf('nx', 1, 20, readCount), nyIn = gf('ny', 1, 20, readCount);
    out.push(el('div', { className: 'dc-props' }, ...field(t('fnd.pile.nx'), nxIn), ...field(t('fnd.pile.ny'), nyIn), ...field(t('fnd.pile.s'), gf('s', 100, 20000)),
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { fndPileAdd: '' }, onclick: () => {
        // a count box that shows a refused entry adds no group: the number before it is not the one on the screen
        if ([nxIn, nyIn].some((i) => i.getAttribute('aria-invalid'))) return;
        const { nx, ny } = grid, piles = [];
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) piles.push({ x: Math.round((i - (nx - 1) / 2) * grid.s), y: Math.round((j - (ny - 1) / 2) * grid.s) });
        again(t('fnd.undo.pile-add'), (x) => { x.piles = [...(x.piles || []), { id: nextId(x.piles || [], 'pg'), name: t('fnd.pile.default-name', { n: (x.piles || []).length + 1 }), piles, load: { P: 0, Mx: 0, My: 0 }, cap: { compression: 0, tension: 0 } }]; });
      } }, t('fnd.pile.add'))));
    return out;
  }
  function wallSection() {
    const out = [el('h4', { className: 'dc-fnd-h' }, t('fnd.wall.title')), el('p', { className: 'dc-note' }, t('fnd.wall.intro')), el('p', { className: 'dc-note', dataset: { fndWallSurcharge: '' } }, t('fnd.wall.surcharge-note'))];
    wallsOf().forEach(({ w, r }, wi) => {
      const upd = (fn) => again(t('fnd.undo.wall'), (x) => { fn(x.walls[wi]); });
      const g = (key, lo, hi) => num(w[key], (v) => upd((q) => { q[key] = v; }), lo, hi), sg = (key, lo, hi) => num(w.soil[key], (v) => upd((q) => { q.soil[key] = v; }), lo, hi);
      out.push(el('div', { className: 'dc-props', dataset: { fndWall: w.id } },
        ...field(t('fnd.wall.h'), g('H', 500, 20000)), ...field(t('fnd.wall.hb'), g('hb', 100, 3000)), ...field(t('fnd.wall.t'), g('t', 100, 3000)), ...field(t('fnd.wall.toe'), g('toe', 0, 10000)), ...field(t('fnd.wall.heel'), g('heel', 0, 20000)),
        ...field(t('fnd.wall.gamma'), sg('gamma', 5, 30)), ...field(t('fnd.wall.phi'), sg('phi', 0, 50)), ...field(t('fnd.wall.surcharge'), sg('surcharge', 0, 1000)), ...field(t('fnd.qa'), sg('qa', 0, 1e5)), ...field(t('fnd.mu'), sg('mu', 0, 2))));
      out.push(el('p', { className: 'dc-note' }, t('fnd.wall.summary', { Ka: Math.round(r.Ka * 1000) / 1000, Pa: Math.round(r.Pa * 10) / 10, e: Math.round(r.e * 1000) / 1000 })));
      out.push(resultTable('fndWallChecks', r.checks));
      out.push(el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => again(t('fnd.undo.wall-del'), (x) => { x.walls.splice(wi, 1); if (!x.walls.length) delete x.walls; }) }, t('fnd.load.del')));
    });
    out.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { fndWallAdd: '' }, onclick: () => again(t('fnd.undo.wall-add'), (x) => {
      x.walls = [...(x.walls || []), { id: nextId(x.walls || [], 'rw'), name: t('fnd.wall.default-name', { n: (x.walls || []).length + 1 }), H: 3000, hb: 450, t: 300, toe: 900, heel: 1800, soil: { gamma: 18, phi: 30, surcharge: 10, qa: 0, mu: 0 } }];
    }) }, t('fnd.wall.add')));
    return out;
  }
  return { panel, problems, check, matCheck };
}
