/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xf-ui.js: detailcraft.js's 3 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountXf(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { commitBoxes } from './num-box.js';
import { moveXf, selectionCenter, rotateXf, rotateAxisXf, mirrorXf, transformRefs, plantMoves } from './transform.js';
import { pointAt } from './model.js';
import { copyClip, readClip, pasteInto } from './clipboard.js';
import { straightLines, gridsOf } from './grids.js';
import { arrayXfs, arrayInto, ARRAY_MAX_PARTS } from './array.js';

/** Before n members leave the rack or platform that made them (moved, turned, stretched or changed without the rest of it): asked. */
export const askDetach = (n) => !n || window.confirm(tr('plant.detach.ask-many', { n }));   // of a rack, a platform or a form

/** A crossing of the grids in plan, on whatever level its grid stands. */
const crossing = (s, gy, gx) => s.levels.reduce((p, l) => p || pointAt(s, gy, gx, l.name), null);

export function mountXf(ctx) {
  const { print, edit, setTool, setSelection, field, numIn, selectIn, ROW_START, mm } = ctx;

  /** "Move, rotate, mirror" for the selection's members and footings (connections follow). */
  function xfBlock(refs) {
    const own = refs.filter((r) => r.kind !== 'conn' && r.kind !== 'picture');   // a picture moves by dragging or its own Properties (D8.15)
    if (!own.length) return [];
    const s = ctx.model.state;
    const box = el('div', { className: 'dc-block', dataset: { xf: '' } }, el('p', { className: 'dc-sub' }, tr('xf.title')));
    const keep = el('input', { type: 'checkbox', id: 'dc-xf-copy', dataset: { xfCopy: '' } });
    box.append(el('div', { className: 'dc-props' }, ...field(tr('xf.copy'), keep)));
    // move by an offset, or by picking two grid intersections
    const off = [0, 0, 0];
    const row = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(0, (v) => { off[k] = v; }, { id: 'dc-xfoff' + k }); i.setAttribute('aria-label', tr('xf.move.axis', { axis: 'xyz'[k] })); return i; }));
    const mv = el('form', { className: 'dc-props', dataset: { xfMove: '' } }, el('span', { className: 'k' }, tr('xf.move.sub')), row,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.move.go')),
        el('button', { type: 'button', className: 'btn-line btn-sm-dc', title: tr('xf.move.pick.title'), onclick: () => { ctx.startMove(keep.checked); } }, tr('xf.move.pick'))));
    mv.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(mv)) return;
      let xf;
      try { xf = moveXf(...off); } catch { print(tr('xf.bad.offset')); return; }
      runXf(own, xf, keep.checked, { kind: 'move', d: off.slice() });
    });
    // rotate in plan about the selection's middle or a grid intersection
    const nodesO = [['', tr('xf.rotate.middle')]];
    for (const gy of s.grids.y) for (const gx of s.grids.x) nodesO.push([gy.label + '/' + gx.label, gy.label + '/' + gx.label]);
    for (const G of s.moreGrids ? gridsOf(s) : []) if (!G.main) for (const gy of G.y) for (const gx of G.x) { const n = G.pre + gy.label + '/' + G.pre + gx.label; nodesO.push([n, n]); }
    let deg = 90, about = '';
    const ro = el('form', { className: 'dc-props', dataset: { xfRotate: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.rotate.sub')),
      ...field(tr('xf.rotate.angle'), numIn(deg, (v) => { deg = v; }, { id: 'dc-xfdeg' })),
      ...field(tr('xf.rotate.about'), selectIn(nodesO, about, (v) => { about = v; }, { id: 'dc-xfabout' })),
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.rotate.go'))));
    ro.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(ro)) return;
      let c;
      if (about) { const [gy, gx] = about.split('/'); const p = crossing(s, gy, gx); c = p && [p[0], p[1]]; }
      else { const m = selectionCenter(s, own); c = m && [m[0], m[1]]; }
      if (!c) return;
      let xf;
      try { xf = rotateXf(c, deg); } catch { print(tr('xf.bad.angle')); return; }
      runXf(own, xf, keep.checked, { kind: 'rotate', deg, about: about || tr('xf.rotate.middle.short') });
    });
    // rotate about any line: one along x or y through the selection's middle (to tip a frame up or lay it down), or through two points
    let adeg = 90, axis = 'x';
    const p1 = [0, 0, 0], p2 = [0, 0, 1000];
    const xyz = (p, id, key) => el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(p[k], (v) => { p[k] = v; }, { id: id + k }); i.setAttribute('aria-label', tr(key, { axis: 'xyz'[k] })); return i; }));
    const ptEls = [el('span', { className: 'k' }, tr('xf.axis.from')), xyz(p1, 'dc-xfax1', 'xf.axis.from.axis'), el('span', { className: 'k' }, tr('xf.axis.to')), xyz(p2, 'dc-xfax2', 'xf.axis.to.axis')];
    for (const e of ptEls) e.style.display = 'none';
    const ax = el('form', { className: 'dc-props', dataset: { xfAxis: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.axis.sub')),
      ...field(tr('xf.axis.angle'), numIn(adeg, (v) => { adeg = v; }, { id: 'dc-xfaxdeg' })),
      ...field(tr('xf.axis.line'), selectIn([['x', tr('xf.axis.x')], ['y', tr('xf.axis.y')], ['pts', tr('xf.axis.pts')]], axis, (v) => { axis = v; for (const e of ptEls) e.style.display = v === 'pts' ? '' : 'none'; }, { id: 'dc-xfaxline' })),
      ...ptEls,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.axis.go'))));
    ax.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(ax)) return;
      let a = p1, b = p2;
      if (axis !== 'pts') { const m = selectionCenter(s, own); if (!m) return; a = m; b = axis === 'x' ? [m[0] + 1000, m[1], m[2]] : [m[0], m[1] + 1000, m[2]]; }
      let xf;
      try { xf = rotateAxisXf(a, b, adeg); } catch (err) { print(tr(err.message === 'bad-axis' ? 'xf.bad.axis' : 'xf.bad.angle')); return; }
      runXf(own, xf, keep.checked, { kind: 'axis', deg: adeg, about: tr('xf.axis.' + axis + '.short') });
    });
    // mirror in a grid line
    const linesO = straightLines(s).sort((a, b) => (!a.grid && !b.grid ? (a.axis === b.axis ? 0 : a.axis === 'y' ? -1 : 1) : 0)).map((l) => [l.key, tr('xf.mirror.grid', { label: l.say })]);
    const parts = [ro, ax];
    if (linesO.length) {
      let line = linesO[0][0];
      const mi = el('form', { className: 'dc-props', dataset: { xfMirror: '' } },
        el('span', { className: 'span dc-sub2' }, tr('xf.mirror.sub')),
        ...field(tr('xf.mirror.line'), selectIn(linesO, line, (v) => { line = v; }, { id: 'dc-xfline' })),
        el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.mirror.go'))));
      mi.addEventListener('submit', (e) => {
        e.preventDefault();
        const l = straightLines(s).find((q) => q.key === line);
        if (!l) return;
        runXf(own, mirrorXf(l.o, [l.o[0] + l.d[0], l.o[1] + l.d[1]]), keep.checked, { kind: 'mirror', line: l.say });
      });
      parts.push(mi);
    }
    parts.push(arrayForm(own, nodesO));
    box.append(mv, ...parts, el('p', { className: 'dc-note' }, tr('xf.note')));
    return [...(ctx.editBlock?.(own) || []), box];   // trim, split, join, holes (edit-ui.js) go before moving
  }

  /** Array: n copies at equal steps, in a line (x, y, z) or turning in plan about the middle or a grid intersection. */
  function arrayForm(own, nodesO) {
    const s = ctx.model.state;
    let n = 3, kind = 'line', deg = 30, about = '';
    const d = [6000, 0, 0];
    const xyz = el('div', { className: 'dc-xyz' }, ...[0, 1, 2].map((k) => { const i = numIn(d[k], (v) => { d[k] = v; }, { id: 'dc-xfarr' + k }); i.setAttribute('aria-label', tr('xf.array.axis', { axis: 'xyz'[k] })); return i; }));
    const lineEls = [el('span', { className: 'k' }, tr('xf.array.step')), xyz];
    const turnEls = [...field(tr('xf.array.angle'), numIn(deg, (v) => { deg = v; }, { id: 'dc-xfarrdeg' })),
      ...field(tr('xf.rotate.about'), selectIn(nodesO, about, (v) => { about = v; }, { id: 'dc-xfarrabout' }))];
    for (const e of turnEls) e.style.display = 'none';
    const kindSel = selectIn([['line', tr('xf.array.line')], ['turn', tr('xf.array.turn')]], kind, (v) => {
      kind = v;
      for (const e of lineEls) e.style.display = v === 'line' ? '' : 'none';
      for (const e of turnEls) e.style.display = v === 'turn' ? '' : 'none';
    }, { id: 'dc-xfarrkind' });
    const f = el('form', { className: 'dc-props', dataset: { xfArray: '' } },
      el('span', { className: 'span dc-sub2' }, tr('xf.array.sub')),
      ...field(tr('xf.array.count'), numIn(n, (v) => { n = v; }, { id: 'dc-xfarrn' })),
      ...field(tr('xf.array.kind'), kindSel), ...lineEls, ...turnEls,
      el('div', { className: ROW_START }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr('xf.array.go'))));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!commitBoxes(f)) return;
      let step;
      if (kind === 'turn') {
        let c;
        if (about) { const [gy, gx] = about.split('/'); const p = crossing(s, gy, gx); c = p && [p[0], p[1]]; }
        else { const m = selectionCenter(s, own); c = m && [m[0], m[1]]; }
        if (!c) return;
        step = { center: c, deg };
      } else step = { d: d.slice() };
      let xfs;
      try { xfs = arrayXfs(n, step); } catch (err) { print(tr('xf.array.bad.' + (err.message === 'bad-count' ? 'count' : kind === 'turn' ? 'angle' : 'step'))); return; }
      const c = copyClip(s, own, { connections: ctx.settings.conns });
      if (!c) { print(tr('xf.none')); return; }
      const clip = readClip(c.clip);
      const things = clip.members.length + clip.footings.length + (clip.stairs || []).length;
      if (things * xfs.length > ARRAY_MAX_PARTS) { print(tr('xf.array.bad.many', { n: ARRAY_MAX_PARTS })); return; }
      const r = edit(tr('xf.undo.array'), (tx) => arrayInto(tx, clip, xfs));
      if (!r) return;
      setSelection(r.refs);
      const what = whatText(r.members / xfs.length, r.footings / xfs.length);
      print(tr('xf.done.array.' + kind, { n: xfs.length, what, x: mm(d[0]), y: mm(d[1]), z: mm(d[2]), deg: String(deg), about: about || tr('xf.rotate.middle.short') }) + (c.counts.plant ? ' ' + tr('app.copy.plant') : '') + ' ' + tr('xf.undo.hint'));
    });
    return f;
  }

  /** One undo step: the refs (or a copy of them, with keep) through xf; the result selected and said. */
  function runXf(refs, xf, keep, how) {
    const s = ctx.model.state;
    let r = null, alone = '';
    if (!keep && !askDetach(plantMoves(s, refs, xf).loose.length)) return;
    if (keep) {
      const c = copyClip(s, refs, { connections: ctx.settings.conns });
      if (!c) { print(tr('xf.none')); return; }
      const clip = readClip(c.clip);
      if (c.counts.plant) alone = ' ' + tr('app.copy.plant');
      r = edit(tr('xf.undo.' + how.kind + '.copy'), (tx) => { const p = pasteInto(tx, clip, [0, 0, 0]); const x = transformRefs(tx, tx.s, p.refs, xf); return { ...x, refs: p.refs }; });
    } else {
      r = edit(tr('xf.undo.' + how.kind), (tx) => ({ ...transformRefs(tx, tx.s, refs, xf), refs }));
    }
    if (!r) return;
    setSelection(r.refs);
    const what = whatText(r.members, r.footings);
    const fills = { what, x: mm(how.d?.[0] ?? 0), y: mm(how.d?.[1] ?? 0), z: mm(how.d?.[2] ?? 0), deg: String(how.deg ?? ''), about: how.about || '', line: how.line || '' };
    print(tr('xf.done.' + how.kind + (keep ? '.copy' : ''), fills) + r.notes.map((n) => ' ' + tr(n.key, { n: n.n })).join('') + alone + ' ' + tr('xf.undo.hint'));
  }
  const whatText = (members, footings) => [members ? tr('what.members', { n: members }) : '', footings ? tr('what.footings', { n: footings }) : ''].filter(Boolean).join(tr('what.and'));

  return { xfBlock, runXf, whatText };
}
