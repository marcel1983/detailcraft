/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — marks and shape codes are data; the app words the roles */
/**
 * schedule.js — bar marks and the bending schedule over a whole structure (cc-rc, 0.9 RC.1). No DOM.
 *
 *   rcSchedule(items, { bars, roleLabel, settings, book }) → { rows, byElement: Map(id → [{ group, mark }]), fittings: [{ kind, bar, length, dia, side, thick, count, marks, elements }] }
 *     items = [{ el: { id, kind }, groups }]  (elements.js), plus loose bars as { el: { id, kind: 'loose' }, groups } (loose.js)
 *     row = { mark, bar, shape, dims, count, length, mass, roles: [text], elements: [id], kind, grade, sent, totalLength, unitWeight, totalWeight }
 *       kind: 'footing' or that of the element · grade: the steel in words, '' when nobody said it (a bar read from a file) · sent: the list its mark went out with (bar-list-rec.js), or null
 *   steelName(settings, fy) → the name the project gives the steel with this fy (that of the settings when none is given); 'fy 550' when its name was given for another fy, or there is none
 *   The row has the shape of rebar.js bendingSchedule's rows, so the app's schedule table, CSV, report and totals read both.
 *
 * Marks: identical bars (size, shape, schedule dimensions and cut length to the millimetre, and the bends of a bar read from a file) of the same kind of element share one
 * mark, numbered per size in the order the model lists them: <size><K><n> with K = B beam, C column, S slab, W wall (footings
 * keep rebar.js's F). Closed ties at the edges of walls and slabs (role edge-tie) are numbered after all the others, so that no other bar has another mark because of them. Loose bars read from a file keep the file's mark when it has one (and no other bar of a different shape
 * already took it), else get X. Bars placed by hand (handbars.js) get P, or the mark typed for them; the pieces of one that is lapped share it, with a letter each.
 * With a book (bar-sent.js: what was sent to the shop) a form that went out has the mark it went out with, and no other bar gets a mark that did. A row then has k (print of its form), fy, and fileMark:
 * the mark its file gives it, where that one was sent for another bar.
 */

export const KIND_LETTER = { beam: 'B', column: 'C', slab: 'S', wall: 'W', loose: 'X', placed: 'P' };

export const steelName = (settings, fy = settings?.fy) => (settings?.grade && fy === settings.grade.fy ? settings.grade.name : Number.isFinite(fy) ? 'fy ' + fy : '');

export function rcSchedule(items, { bars, settings = null, roleLabel = (el, g) => g.role, barOf = (name) => bars.get(name), book = null } = {}) {
  const round = book ? book.round : Math.round;
  const byKey = new Map(), rows = [], byElement = new Map(), counters = new Map(), taken = new Map(), partMarks = new Map();
  const fitKeys = new Map();   // MW.1656: end fittings, one row per kind, bar size and typed sizes
  for (const last of [false, true]) for (const { el, groups } of items) {
    const list = last ? byElement.get(el.id) : [];
    for (const g of groups) {
      const b = barOf(g.bar);
      if (!b || (g.role === 'edge-tie') !== last) continue;
      const dimKey = Object.keys(g.dims).sort().map((k) => k + round(g.dims[k])).join(',');
      const K = KIND_LETTER[el.kind] || 'X';
      const fileMark = (el.kind === 'loose' || el.kind === 'placed') && g.mark ? String(g.mark) : '';
      const part = g.part || '';   // MW.1514: the pieces of a lapped bar: one mark, a letter each
      const key = [fileMark || K, g.bar, g.shape, dimKey, round(g.length), g.bends || '', ...(g.form ? [g.form] : []), ...(part ? [g.partSig, part] : [])].join('|');   // MW.1645: a radius or a turn out of plane tells pieces apart
      let row = byKey.get(key);
      if (!row) {
        const grade = el.kind === 'loose' ? '' : steelName(settings), fy = el.kind === 'loose' ? undefined : settings?.fy;
        const k = book?.print(K, g.form || part ? { ...g, bends: [g.bends, g.form, part].filter(Boolean).join(' ') } : g);
        const partKey = part ? [fileMark || K, g.partSig].join('|') : '', base = partMarks.get(partKey) || (taken.has(fileMark) ? '' : fileMark), own = base && !taken.has(base + part) ? base + part : '';
        let mark = book ? book.claim(k, { fy, name: grade }, own, taken) : own;
        const free = (m) => !taken.has(m) && !book?.has(m);
        if (!mark) {
          const pre = b.markPre + K;
          let n = (counters.get(pre) || 0) + 1;
          while (!free(pre + n) || !free(pre + n + part)) n++;
          counters.set(pre, n);
          mark = pre + n + part;
        }
        taken.set(mark, key);
        if (part) { const m = mark.slice(0, -part.length); if (!partMarks.has(partKey)) partMarks.set(partKey, m); taken.set(m, key); }
        row = { mark, bar: g.bar, shape: g.shape, dims: { ...g.dims }, ...(g.form ? { radii: g.radii, space: g.space } : {}), ...(g.form || (el.kind === 'placed' && g.shape === 'K') ? { curve: g.draw || { pts: g.centre?.pts || g.polys[0], rc: g.centre?.rc ?? g.rc } } : {}), ...(g.ends ? { ends: g.ends } : {}), ...(g.cranks ? { cranks: g.cranks } : {}), count: 0, length: g.length, mass: b.mass, roles: new Set(), elements: new Set(), kind: el.kind, grade, sent: null };
        if (book) Object.assign(row, { k, sent: book.no(mark), ...(fy !== undefined ? { fy } : {}), ...(fileMark && fileMark + part !== mark ? { fileMark } : {}) });
        byKey.set(key, row);
        rows.push(row);
      }
      row.count += g.count;
      row.roles.add(roleLabel(el, g));
      row.elements.add(el.id);
      list.push({ group: g, mark: row.mark });
      for (const f of g.fits || []) {
        const fk = [f.kind, g.bar, f.length, f.dia, f.side, f.thick].join('|');
        let q = fitKeys.get(fk);
        if (!q) { q = { kind: f.kind, bar: g.bar, length: f.length, dia: f.dia, side: f.side, thick: f.thick, count: 0, marks: [], elements: [] }; fitKeys.set(fk, q); }
        q.count += g.count;
        if (!q.marks.includes(row.mark)) q.marks.push(row.mark);
        if (!q.elements.includes(el.id)) q.elements.push(el.id);
      }
    }
    byElement.set(el.id, list);
  }
  for (const r of rows) {
    r.totalLength = r.length * r.count;
    r.unitWeight = r.mass * r.length / 1000;
    r.totalWeight = r.unitWeight * r.count;
    r.roles = [...r.roles];
    r.elements = [...r.elements];
  }
  return { rows, byElement, fittings: [...fitKeys.values()] };
}
