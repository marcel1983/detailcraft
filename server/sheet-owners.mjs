/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-owners.mjs — whose pieces a drawing sheet shows, for somebody who has only some phases or zones of a project (app/central-rights.js). What an issue says of itself is not believed: a part drawing says nothing of its
 * pieces, and a window made by hand may say anything. So the server marks the model itself, and the pieces that carry the mark of the sheet are what it is of.
 *
 *   const O = new SheetOwners();   O.of(now) → (state, list, x) → [part ids] | null       for central-rights.js limitWhy (`sheets`). x: an issue, a kept mark or a sending; null: it cannot be told, so it is of the whole job
 *
 *   shop:<mark>, assembly:<mark>    every piece with that mark, not only the one that was drawn · parts:<id>  all that its record and the issue name · stair:<id>, gen:<id>  that thing
 *   plan:…, elevation:…             that one sheet is drawn here, and it is of every piece on it · any other (anchors, embeds, details, sheets of views) goes over the whole model, so it is of the whole job
 *   a mark that is kept             every piece that has it
 *   a sending                       its pieces and sheets, and every piece that has one of its marks: those would get another
 * A mark is looked up in the model as it was before the edit too: else a kept mark that lies about its form could take the mark away from a piece of somebody else.
 */
import { build } from '../app/build.js';
import { markParts, markFootings } from '../app/marks.js';
import { markOpts } from '../app/mark-rules.js';
import { pocketForms } from '../app/base-footing.js';
import { planSheet, elevationSheet, withSheet } from '../app/drawings.js';
import { elevationsOf } from '../app/elevations.js';
import { marksOn } from '../app/part-sheets.js';

export class SheetOwners {
  constructor() { this.cache = {}; this.known = null; }
  /** The pieces of a state by their mark. Kept only for the edit that is looked at: a state may be changed after it. */
  _read(state) {
    let r = this.known.get(state); if (r) return r;
    const built = build(state, { cache: this.cache }), o = markOpts(state), marks = markParts(built, o), by = { part: new Map(), asm: new Map(), foot: new Map() }, put = (k, m, id) => { if (m) { const l = by[k].get(m); if (l) l.push(id); else by[k].set(m, [id]); } };
    marks.footingPits = pocketForms(built.footings); marks.footingMark = markFootings(state.footings, { ...o, pits: marks.footingPits });
    for (const [id, m] of marks.partMark) put('part', m, id);
    for (const [id, main] of marks.asmOf) put('asm', marks.asmMark.get(main), id);
    for (const [id, m] of marks.footingMark) put('foot', m, id);
    this.known.set(state, r = { state, built, marks, by, sheets: new Map() }); return r;
  }
  of(now) {
    this.known = new Map();
    return (state, list, x) => {
      const all = [now, state].filter((s, i, l) => l.indexOf(s) === i).map((s) => this._read(s)), here = all.at(-1), have = (kind, m) => all.flatMap((r) => r.by[kind].get(m) || []);
      if (list === 'keptMarks') { const at = /^(part|asm|foot):(.+)$/.exec(String(x.id)); return at ? [...have(at[1], at[2]), ...have(at[1], String(x.m))] : null; }
      if (list === 'issues') return this._issue(here, x, have);
      if (list === 'sendings') { const out = [], every = (kind, m) => { const low = String(m || '').toLowerCase(); return all.flatMap((r) => [...r.by[kind]].filter(([q]) => q.toLowerCase() === low).flatMap(([, ids]) => ids)); }; for (const b of [x, ...(x.past || [])]) { for (const k of ['asm', 'part']) for (const r of b[k] || []) out.push(...(r.ids || []), ...every(k, r.m)); for (const s of b.sheets || []) { const l = this._issue(here, { sheet: s.id, number: s.no }, have); if (!l) return null; out.push(...l); } } return [...out, ...(x.open?.ids || []), ...(x.open?.add || [])]; }
      return null;
    };
  }
  _issue(r, x, have) {
    const id = String(x.sheet), at = /^(shop|assembly|parts|stair|gen):([^:]+)(?::.*)?$/.exec(id), no = String(x.number || '');
    // its number, and the parts it says it covers, are what a later list gives this revision to (issues.js revsByNumber)
    const said = [no, ...(x.covers || []).map(String)].flatMap((m) => [...have('part', m), ...have('asm', m), ...have('asm', m.replace(/^(?:A|ST)-/, '').replace(/ R$/, ''))]);
    let own = null;
    if (at?.[1] === 'shop') own = have('part', at[2]);
    else if (at?.[1] === 'assembly') own = have('asm', at[2]);
    else if (at?.[1] === 'parts') { const rec = (r.state.partSheets || []).find((q) => q.id === at[2]); own = rec && marksOn(rec, r.state, r.marks).flatMap((m) => have('part', m)); }
    else if (at?.[1] === 'stair') own = (r.state.stairs || []).some((s) => s.id === at[2]) ? [at[2]] : null;
    else if (at?.[1] === 'gen') own = (r.state.members || []).filter((m) => m.gen?.startsWith(at[2] + ':')).map((m) => m.id);
    else own = this._drawn(r, id);
    return own?.length ? [...own, ...said] : null;
  }
  /** Draws a plan or an elevation to see what is on it. */
  _drawn(r, id) {
    if (r.sheets.has(id)) return r.sheets.get(id);
    const { state, built, marks } = r, key = id.replace(/^approval:/, ''), i = key.indexOf(':'), kind = key.slice(0, i), name = key.slice(i + 1); let sh = null, out = null;
    try {
      if (kind === 'plan') { const lv = state.levels.find((l) => l.name === name); sh = lv && withSheet({ scale: null }, () => planSheet(state, built, marks, lv, 0)); }
      else if (kind === 'elevation') {
        const further = elevationsOf(state).find((e) => e.name === name), m = /^([xy]):(.*)$/.exec(name), g = !further && m && state.grids[m[1]].find((l) => l.label === m[2]);
        sh = (further || g) && withSheet({ scale: null }, () => (further ? elevationSheet(state, built, marks, further, null) : elevationSheet(state, built, marks, g, m[1])));
      }
      if (sh) out = [...sh.S.regions.map((q) => q.key), ...(sh.S.saying || []).map((q) => q.key)].flatMap((k) => (/^(?:part|footing):/.test(k) ? [k.slice(k.indexOf(':') + 1)] : k.startsWith('note:rc.') ? [k] : []));
    } catch { out = null; }   // it cannot be drawn: nobody can say what is on it
    r.sheets.set(id, out); return out;
  }
}
