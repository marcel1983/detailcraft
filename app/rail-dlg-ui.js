/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rail-dlg-ui.js: the window of a railing by itself (steelstair/rail-own.js): the line it follows, typed or taken from the selected beams, its fields (rail-ui.js), its picture opened out, what is wrong and what it
 * comes to; and its short block in the properties. Nothing is in the model before the button is pressed; it is one undo step.
 *
 *   mountRailDlg(kit) → { openRail({ id?, on? }), railBlock(x) → [nodes], beamsBlock(ids) → [nodes] (a button for the selected beams) }     kit = what stair-dlg-ui.js has, and its own helpers
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { commitBoxes, numSaid } from './num-box.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { gridsOf } from './grids.js';
import { build } from './build.js';
import { RULES } from './steelstair/steelstair.js';
import { defaults3, clean3, build3 } from './steelstair/rail-own.js';
import { railDefaults } from './steelstair/rail-rec.js';
import { stretchesOf } from './steelstair/rail-stair.js';
import { sayProblem } from './stair.js';
import { lossesOf } from './stair-form.js';
import { stairRods, mainKey } from './stair-model.js';
import { railFields, railRows, railChecks } from './rail-ui.js';
import { openPart } from './rail-sheet.js';
import { lineOfBeams } from './rail-line-pick.js';

const WAIT = 200, r1 = (v) => Math.round(v * 10) / 10;
export function mountRailDlg(kit) {
  const { ST, print, edit, field, numIn, textIn, selectIn, materialOptions, root, restoreFocus, setTool, setSelection, profileOf, sectionOptions, btn, svg, ruleNote } = kit, S = () => ST.model.state;
  const line = (cls, text) => el('li', { className: cls }, text), idOf = (x) => ST.marks?.asmMark?.get(x.id + '.' + mainKey(x)) || x.id;
  /** The railing alone, built as the model would have it. */
  const alone = (r) => { const { on: _o, ...q } = r, s = { profiles: S().profiles.slice(), members: [], connections: [], footings: [], bolts: [], levels: [], stairs: [{ id: 's0', phase: 1, ...q }] }; stairRods(s, q); return build(s); };
  const rows = (B, G) => [['stair.rl.own.out.len', lenText(Math.round(G.stats.run))], ['stair.rl.own.out.posts', String(G.stats.posts)], ['stair.sc.out.kg', `${weightText(B.parts.reduce((a, p) => a + (p.weight || 0), 0))} ${weightUnit()}`], ['stair.sc.out.rails', railRows(G)], ['stair.sc.out.strength', tr('stair.sc.out.unchecked')]];
  const outList = (list) => { const dl = el('dl', { className: 'dc-props dc-block' }); for (const [k, v] of list) dl.append(el('dt', { className: 'k' }, tr(k)), el('dd', { className: 'v' }, v)); return dl; };
  const beamsNow = () => (ST.railOn || []).filter((id) => ST.model.member(id));

  /** The line of beams as the record has it: from its first point on. */
  function fromBeams(ids, under = 0) {
    const q = lineOfBeams(ST.built?.parts || [], ids); if (!q) return null; const o = q.pts[0];
    return { x: r1(o[0]), y: r1(o[1]), z: r1(o[2] + under), dir: 0, pts: q.pts.map((p) => [r1(p[0] - r1(o[0])), r1(p[1] - r1(o[1])), r1(p[2] - o[2])]), stand: 'steel', under, on: ids.slice(0, 60) };
  }

  function openRail({ id = null, on = null } = {}) {
    const had = id ? ST.model.stair(id) : null; if (id && !had) return null;
    ST.lastFocus = document.activeElement; let rec; const picked = on || beamsNow();
    if (had) { const { id: _i, phase: _p, ...q } = had; rec = structuredClone(q); } else { rec = defaults3(); const g = gridsOf(S())[0]; rec.x = g?.x?.[0]?.at ?? 0; rec.y = g?.y?.[0]?.at ?? 0; const q = on && fromBeams(on); if (q) rec = { ...rec, ...q }; else if (on) print(tr('stair.rl.own.beams.bad')); }
    const bad = new Map(), opened = new Map(); let last = null, timer = 0, sure = false;
    const body = el('div', { className: 'dc-plant-body dlg-body-cc' }), dlg = el('dialog', { className: 'dc-dialog dc-plant dc-gen dc-sc', 'aria-labelledby': 'dc-rl-h', dataset: { rlDlg: '' } },
      el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-rl-h' }, had ? tr('stair.rl.own.title.edit', { id: idOf(had) }) : tr('stair.rl.own.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), body));
    dlg.addEventListener('close', () => { clearTimeout(timer); dlg.remove(); restoreFocus(); }); root.append(dlg);
    const fields = el('div', { className: 'dc-plant-fields' }), msgs = el('ul', { className: 'dc-msgs', dataset: { scMsgs: '' }, 'aria-live': 'polite' }), out = el('div', { className: 'dc-plant-out' }), asking = el('div', { dataset: { scAsk: '' } }), fig = svg('svg', { class: 'dc-plant-svg dc-sc-svg', role: 'img', 'aria-label': tr('stair.rl.own.pic') }), plan = svg('svg', { class: 'dc-plant-svg dc-sc-svg', role: 'img', 'aria-label': tr('stair.sc.pic.plan') });
    const btnOk = btn(had ? 'stair.rl.own.apply' : 'stair.rl.own.make', { scApply: '' }, () => commit(), 'btn-plot');
    bad.delete = (k) => { const had = Map.prototype.delete.call(bad, k); if (had) soon(); return had; };   // put right, even with the value it had before: look again
    const change = (r) => { rec = r; sure = false; fill(); soon(); }, set = (p, v) => { if (rec[p] !== v) change({ ...rec, [p]: v }); }, wrong = (p, i, text, why) => { bad.set(p, [text, why]); i.setAttribute('aria-invalid', 'true'); print(why); soon(); }, numOf = (k, name, v, put, o = {}) => numSaid(wrong, k, name, v, (q) => { bad.delete(k); put(q); }, o);
    const props = (...kids) => { const p = el('div', { className: 'dc-props' }); p.append(...kids); return p; }, named = (i, k) => { i.dataset.scField = k; if (bad.has(k)) { i.value = bad.get(k)[0]; i.setAttribute('aria-invalid', 'true'); } return i; };
    const fold = (key, open, title, ...kids) => { const d = el('details', { className: 'dc-fold', open: opened.get(key) ?? !!open, dataset: { scGroup: key } }, el('summary', {}, title), ...kids); d.addEventListener('toggle', () => opened.set(key, d.open)); return d; };

    function lineBlock() {
      const steel = rec.stand === 'steel', num = (k) => [...field(tr('stair.rl.own.f.' + k), named(numOf(k, tr('stair.rl.own.f.' + k), rec[k], (v) => set(k, v)), k))], P = rec.pts, cell = (i, k, c) => { const q = numOf(c + i, `${tr('stair.rl.own.col.' + c)} ${i + 1}`, P[i][k], (v) => { const l = P.map((p) => p.slice()); l[i][k] = v; if (JSON.stringify(l) === JSON.stringify(P)) return; const { on: _o, ...r } = rec; change({ ...(k < 2 ? r : rec), pts: l }); }); q.setAttribute('aria-label', `${tr('stair.rl.own.col.' + c)} ${i + 1}`); q.size = 7; return el('td', {}, named(q, c + i)); };
      const drop = (i) => { const l = P.slice(); l.splice(i, 1); const { on: _o, rail: { at: _a, ...rail }, ...r } = rec; change({ ...r, rail, pts: l }); }, add = () => { const a = P[P.length - 2], b = P[P.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, { on: _o, ...r } = rec; change({ ...r, pts: [...P, [r1(b[0] + (b[0] - a[0]) / L * 3000), r1(b[1] + (b[1] - a[1]) / L * 3000), b[2]]] }); };
      return fold('line', true, tr('stair.rl.own.g.line'), props(
        ...field(tr('stair.rl.own.f.stand'), named(selectIn(['slab', 'steel'].map((k) => [k, tr('stair.rl.own.stand.' + k)]), rec.stand, (v) => { const { on: _o, ...r } = rec; change({ ...r, stand: v, ...(v === 'slab' ? { under: 0 } : {}) }); }), 'stand')),
        ...field(tr('stair.rl.own.f.side'), named(selectIn(['L', 'R'].map((k) => [k, tr('stair.rl.own.side.' + k)]), rec.side, (v) => set('side', v)), 'side')),
        ...(steel ? field(tr('stair.rl.own.f.under'), named(numOf('under', tr('stair.rl.own.f.under'), rec.under, (v) => change({ ...rec, z: r1(rec.z + v - rec.under), under: v }), { min: 0, max: 1000 }), 'under')) : []), ...num('x'), ...num('y'), ...num('z'), ...num('dir'),
        ...field(tr('app.f.material'), named(selectIn(materialOptions(), rec.material, (v) => set('material', v)), 'material')),
        ...field(tr('stair.sc.f.rule'), named(selectIn(Object.values(RULES).map((r) => [r.id, r.name]), rec.rule, (v) => { const was = railDefaults(rec.rule), now = railDefaults(v), rail = { ...rec.rail }; for (const k of ['h', 'gap', 'toe']) if (rail[k] === was[k]) rail[k] = now[k]; change({ ...rec, rule: v, rail }); }), 'rule'))),
      el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table dc-sc-storeys' }, el('thead', {}, el('tr', {}, ...['no', 'a', 'b', 'z'].map((k) => el('th', {}, tr('stair.rl.own.col.' + k))), el('th', {}))), el('tbody', {}, ...P.map((_, i) => el('tr', { dataset: { rlPt: String(i + 1) } }, el('th', { scope: 'row' }, String(i + 1)), cell(i, 0, 'a'), cell(i, 1, 'b'), cell(i, 2, 'z'), el('td', {}, ...(P.length > 2 ? [el('button', { type: 'button', className: 'btn-line btn-sm-dc', 'aria-label': tr('stair.rl.own.pt.dropn', { n: i + 1 }), onclick: () => drop(i) }, tr('stair.rl.own.pt.drop'))] : []))))))),
      el('div', { className: 'dc-actions' }, ...(P.length < 60 ? [btn('stair.rl.own.pt.add', { rlAddPt: '' }, add)] : []), ...(picked.length ? [btn('stair.rl.own.beams', { rlBeams: '' }, () => { const q = fromBeams(picked, rec.under); if (!q) { print(tr('stair.rl.own.beams.bad')); msgs.prepend(line('is-hard', tr('stair.rl.own.beams.bad'))); return; } const { at: _a, ...rail } = rec.rail; change({ ...rec, ...q, rail }); })] : [])),
      el('p', { className: 'dc-note' }, steel ? (rec.on?.length ? tr('stair.rl.own.beams.ok', { n: rec.on.length }) : tr('stair.rl.own.beams.none')) : ''), el('p', { className: 'dc-note' }, tr('stair.rl.own.hint')));
    }
    function fill() {
      const key = document.activeElement?.dataset?.scField, G = last?.G, list = G ? stretchesOf(G) : [];
      fields.replaceChildren(lineBlock(), ...railFields({ fold, props, field, named, numIn, numOf, selectIn, textIn, sectionOptions, materialOptions, profileOf, wrong, bad, btn }, { rail: rec.rail, own: true, list, slab: rec.stand === 'slab', steel: rec.stand === 'steel', put: (rail) => change({ ...rec, rail }) }));
      if (key) fields.querySelector(`[data-sc-field="${key}"]`)?.focus();
    }
    const soon = () => { clearTimeout(timer); asking.replaceChildren(); btnOk.disabled = true; timer = setTimeout(look, WAIT); };
    function look() {
      if (!dlg.isConnected) return; const q = clean3(rec), before = last?.G; last = null;
      if (bad.size || !q.ok) { msgs.replaceChildren(...(bad.size ? [...bad.values()].map((b) => line('is-hard', b[1])) : [line('is-hard', tr(q.error === 'pts' ? 'stair.rl.own.bad.pts' : 'stair.sc.bad.field', { name: tr('stair.rl.own.f.' + q.error) }))])); out.replaceChildren(); fig.replaceChildren(); plan.replaceChildren(); return; }
      const r = q.stair, G = build3(r, { profileOf }), B = alone(r); last = { rec: r, G, B }; btnOk.disabled = !G.parts.length;
      const all = new Map(); for (const p of G.problems.map(sayProblem)) all.set(tr(p.text, p.fills), !!p.hard); for (const p of B.problems) if (p.hard && !all.has(p.text) && !G.problems.length) all.set(p.text, true);
      msgs.replaceChildren(...(all.size ? [...all].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([w, h]) => line(h ? 'is-hard' : 'is-warn', w)) : [line('is-ok', tr('stair.rl.own.ok'))]));
      out.replaceChildren(outList(rows(B, G)), ...railChecks(G), ruleNote(r.rule)); draw();
      const shape = (g) => g && stretchesOf(g).map((x) => x.key).join(); if (shape(before) !== shape(G)) fill();
    }
    function show(f, items, box, u) { f.replaceChildren(); const n = (v) => Math.round(v * 10) / 10, w = Math.max(box[2] - box[0], 1), h = Math.max(box[3] - box[1], w * 0.12); f.setAttribute('viewBox', [box[0] - 2 * u, box[1] - 2 * u, w + 4 * u, h + 4 * u].map(n).join(' ')); for (const i of items) { if (i.s !== undefined) { const q = svg('text', { x: n(i.x), y: n(i.y), 'font-size': n(u), 'text-anchor': 'middle', class: 'dc-sc-text dc-sc-halo' }); q.textContent = i.s; f.append(q); } else f.append(svg(i.open ? 'polyline' : 'polygon', { points: i.pts.map((p) => p.map(n).join(',')).join(' '), class: 'dc-sc-' + i.c, 'vector-effect': 'non-scaling-stroke' })); } }
    function draw() {
      const { G, B, rec: r } = last, items = [], q = G.railing, box = [0, 0, 0, 0], grow = (x, y) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };
      // opened out: each run of the line under the one before
      let down = 0; const top = Math.max(...q.runs.map((x) => x.strip.len), 1000), u = Math.max(top / 45, 60), up = new Map(G.parts.map((p) => [p.key, p.attachTo])), headOf = (k) => { for (let i = 0; i < 9 && up.get(k); i++) k = up.get(k); return k; }, strips = new Map(q.groups.map((g) => [g.main, g]));
      for (const [i, run] of q.runs.entries()) {
        const zs = run.strip.V.map((v) => v.p[2]), z0 = Math.min(...zs), rise = Math.max(...zs) - z0, y0 = down + rise + run.h, X = (v) => (r.side === 'R' ? -v : v), Y = (z) => y0 - (z - z0); 
        const mine = B.parts.filter((p) => { const g = strips.get(headOf(p.id.slice(3))); return g ? (g.kind === 'hand' ? q.hands.indexOf(q.hands.find((h) => h.legs.some((l) => l.key === g.of))) === i : g.strip === i) : false; });
        for (const p of mine) for (const l of openPart(p, run.strip)) { const pts = l.map(([a, z]) => [X(a), Y(z)]); pts.forEach((v) => grow(...v)); items.push({ pts, c: /post/.test(p.id) ? 'post' : 'steel' }); }
        const g = run.strip.V.map((v) => [X(v.S), Y(v.p[2])]); items.push({ pts: g, c: 'floor', open: true }); g.forEach((v) => grow(v[0], v[1] + u * 2.4));
        const P = run.posts.map((x) => (typeof x === 'number' ? x : x.S)).sort((a, b) => a - b); P.slice(1).forEach((v, k) => { const m = (v + P[k]) / 2, z = run.strip.at(m).p[2]; if (v - P[k] > u * 2.2) items.push({ x: X(m), y: Y(z) + u * 1.7, s: lenText(Math.round(v - P[k])) }); });
        down = box[3] + u * 2;
      }
      show(fig, items, box, u);
      // plan: the line, its points, and an arrow to the side one can fall
      const pb = [Infinity, Infinity, -Infinity, -Infinity], it = [], P = r.pts.map((p) => [p[0], -p[1]]); for (const p of P) { pb[0] = Math.min(pb[0], p[0]); pb[1] = Math.min(pb[1], p[1]); pb[2] = Math.max(pb[2], p[0]); pb[3] = Math.max(pb[3], p[1]); } const v = Math.max(pb[2] - pb[0], pb[3] - pb[1], 1000) / 36; pb[0] -= 3 * v; pb[1] -= 3 * v; pb[2] += 3 * v; pb[3] += 3 * v;
      it.push({ pts: P, c: 'steel', open: true }); const sg = r.side === 'L' ? 1 : -1, ring = P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 1;
      P.forEach((p, i) => { if (ring && i === P.length - 1) return; const a = P[i - 1] || p, b = P[i + 1] || p, d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d) || 1, k = [-d[1] / L * sg * 1.6 * v, d[0] / L * sg * 1.6 * v]; it.push({ x: p[0] + k[0], y: p[1] + k[1] + v * 0.35, s: String(i + 1) }); if (P[i + 1]) { const D = [P[i + 1][0] - p[0], P[i + 1][1] - p[1]], l = Math.hypot(...D) || 1, n = [D[1] / l * sg, -D[0] / l * sg], m = [(p[0] + P[i + 1][0]) / 2, (p[1] + P[i + 1][1]) / 2], e = [m[0] + n[0] * 2.4 * v, m[1] + n[1] * 2.4 * v]; it.push({ pts: [m, e], c: 'way', open: true }, { pts: [[e[0] - n[0] * v * 0.7 + n[1] * v * 0.35, e[1] - n[1] * v * 0.7 - n[0] * v * 0.35], e, [e[0] - n[0] * v * 0.7 - n[1] * v * 0.35, e[1] - n[1] * v * 0.7 + n[0] * v * 0.35]], c: 'way', open: true }); } });
      show(plan, it, pb, v);
    }
    function commit() {
      if (!commitBoxes(fields, 'input[type="text"]')) return; clearTimeout(timer); look(); if (!last?.G.parts.length || bad.size) return;
      if (had && !sure) {
        if (!ST.model.stair(id)) { print(tr('stair.err.gone')); return; }
        const keys = (ST.built?.parts || []).filter((p) => p.stair === id).map((p) => p.id.slice(id.length + 1)), l = lossesOf(S(), id, keys, last.G.parts.map((p) => p.key));
        if (l.n) { asking.replaceChildren(el('div', { className: 'dc-block dc-gen-ask', role: 'alertdialog', 'aria-label': tr('stair.sc.loss.title') }, el('p', { className: 'dc-sub' }, tr('stair.sc.loss.title')), el('ul', { className: 'dc-msgs' }, ...['welds', 'marks', 'dims', 'notes'].filter((k) => l[k]).map((k) => line('is-warn', tr('stair.sc.loss.' + k, { n: l[k] })))), el('p', { className: 'dc-note' }, tr('stair.sc.loss.note')), el('div', { className: 'dc-actions' }, btn('stair.sc.loss.go', { scGo: '' }, () => { sure = true; commit(); }, 'btn-plot'), btn('gen.ask.cancel', { scCancel: '' }, () => asking.replaceChildren())))); asking.querySelector('button')?.focus(); return; }
      }
      const r = structuredClone(last.rec), done = edit(tr(had ? 'stair.rl.own.apply' : 'stair.rl.own.make'), (tx) => { if (!had) return tx.addStair({ ...r, boltStd: true, phase: ST.curPhase }); tx.updateStair(id, { ...r, on: r.on || null }); return id; }); if (done === null) return;
      const G = last.G; dlg.close(); if (!had) { setTool('select'); setSelection([{ kind: 'stair', id: done }]); }
      print(tr(had ? 'stair.rl.own.done.edit' : 'stair.rl.own.done', { id: idOf({ ...r, id: done }), n: G.stats.posts, m: lenText(Math.round(G.stats.run)) }));
    }
    const figure = (key, f) => el('figure', { className: 'dc-plant-fig' }, el('figcaption', { className: 'dc-note' }, tr(key)), f);
    body.replaceChildren(el('div', { className: 'dc-plant-cols' }, el('div', { className: 'dc-plant-left' }, fields), el('div', { className: 'dc-plant-right' }, msgs, figure('stair.sc.pic.plan', plan), figure('stair.rl.own.pic', fig), out)), el('div', { className: 'dc-gen-foot' }, asking, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('span', { className: 'dc-note' }, tr('stair.sc.foot')), btnOk)));
    look(); fill(); dlg.showModal(); return dlg;
  }
  function railBlock(x) {
    const G = build3(x, { profileOf }), probs = (ST.built?.problems || []).filter((q) => q.ref === x.id), B = { parts: (ST.built?.parts || []).filter((p) => p.stair === x.id) };
    return [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { scOpen: x.id }, onclick: () => openRail({ id: x.id }) }, tr('stair.rl.own.open'))), outList(rows(B, G)), ...railChecks(G), ...(probs.length ? [el('ul', { className: 'dc-msgs' }, ...probs.map((q) => line(q.hard ? 'is-hard' : 'is-warn', q.text)))] : []), ruleNote(x.rule)];
  }
  /** For beams that are selected: a railing on them. */
  const beamsBlock = (ids) => (ids.length && ids.every((id) => ST.built?.byId.get(id) && Math.abs(ST.built.byId.get(id).frame.x[2]) < 0.95) ? [el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rlOn: '' }, onclick: () => openRail({ on: ids }) }, tr('stair.rl.own.onbeams')))] : []);
  return { openRail, railBlock, beamsBlock };
}
