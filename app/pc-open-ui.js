/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-open-ui.js — the window that opens a laser scan: what the file is; for a text, what each column is; how many points to keep; then it is read, with its progress and a way to stop it; then its size, its
 * unit, which way is up and where it goes.
 *
 *   openCloudDialog(ctx, file, name) → Promise<{ rec, after, flat } | null>       rec: for pc-state.js; after: 'one' | 'two' | 'three' | '': the points to click next
 *     ctx: { ST, root, restoreFocus }
 *   noteOf(n) → the sentence of a note      sizeText(flat, k, up)      num(n) → 1,234,567 as the language writes it      UNITS_PC
 */
import { el } from './ui-util.js';
import { t as tr, has } from './i18n.js';
import { loadCloud, peekCloud, pcWords } from './pc-load.js';
import { MOST, MOST_FIRST } from './pc-flat.js';
import { COLS, SEPS, cleanHow, cutLine, MOST_COLS } from './pc-text.js';
import { SURVEY_FOOT } from './pc-las.js';
import { UNITS, place3, sameBase } from './rmod-rec.js';
import { FAR } from './ref-rec.js';

let serial = 0;
export const UNITS_PC = Object.freeze([...UNITS, ['usft', SURVEY_FOOT]]);
export const num = (n) => Number(n).toLocaleString(document.documentElement.lang || undefined);
export const noteOf = (n) => tr(has('pc.note.' + n.key) ? 'pc.note.' + n.key : 'pc.note.other', { n: num(n.n) });
export const unitWord = (u) => tr(u === 'usft' ? 'pc.unit.usft' : 'bg.unit.' + u);
const m = (v) => (Math.abs(v) >= 1000 ? tr('bg.size.m', { n: (v / 1000).toFixed(Math.abs(v) >= 1e5 ? 0 : 2) }) : tr('bg.size.mm', { n: v.toFixed(1) }));
export function sizeText(f, k, up) { const d = [0, 1, 2].map((a) => (f.main[a + 3] - f.main[a]) * k), [x, y, z] = up === 'y' ? [d[0], d[2], d[1]] : d; return tr('rm.size', { x: m(x), y: m(y), z: m(z) }); }
export const keptText = (f, k) => (f.spacing ? tr('pc.kept.some', { n: num(f.n), all: num(f.inside), d: (f.spacing * k).toFixed(f.spacing * k < 10 ? 1 : 0) }) : tr('pc.kept.all', { n: num(f.n) }));
/** The ends of nearly all of it, in mm with z up. */
export const endsOf = (f, k, up) => { const a = f.main.map((v) => v * k); return up === 'y' ? [a[0], -a[5], a[1], a[3], -a[2], a[4]] : a; };
const mega = (b) => (b >= 1e9 ? tr('pc.gb', { n: (b / 1e9).toFixed(1) }) : tr('pc.mb', { n: Math.max(0.1, b / 1e6).toFixed(1) }));

export function openCloudDialog(ctx, file, name) {
  return new Promise((done) => {
    const { ST, root } = ctx, st = ST.model.state, others = (st.pointClouds || []).filter((r) => r.kind !== 'text' || r.k); let head = null, how = null, flat = null, job = null, over = false, result = null, most = MOST_FIRST, k = 0, up = 'z', where = 'own', gx = st.grids.x[0]?.label || '', gy = st.grids.y[0]?.label || '', lev = st.levels[0]?.name || '';
    const form = el('div', { className: 'dc-bg-form' }), msg = el('p', { className: 'dc-own-msg', role: 'status', dataset: { pcMsg: '' } }), bar = el('progress', { max: 1, value: 0, hidden: true, 'aria-label': tr('pc.reading'), dataset: { pcBar: '' } }), go = el('button', { type: 'button', className: 'btn-plot btn-sm-dc', disabled: true, dataset: { pcGo: '' } }, tr('pc.open.read')), stop = el('button', { type: 'button', className: 'btn-line btn-sm-dc', hidden: true, dataset: { pcStop: '' }, onclick: () => job?.stop() }, tr('pc.stop'));
    const dlg = el('dialog', { className: 'dc-dialog dc-rm-dlg dc-pc-dlg', 'aria-labelledby': 'dc-pc-h', dataset: { pcDialog: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-pc-h' }, tr('pc.open.title', { name })), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('app.ask.cancel'), onclick: () => dlg.close() }, '\u00d7')),
      el('div', { className: 'dc-rm-body dlg-body-cc' }, form), el('div', { className: 'dc-bg-acts' }, bar, stop), msg, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick: () => dlg.close() }, tr('app.ask.cancel')), go)));
    const say = (s, bad = false) => { msg.textContent = s; msg.classList.toggle('is-bad', bad); };
    const row = (label, n) => { n.id ||= 'dc-pc-o' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: n.id }, label), el('div', {}, n)); };
    const pick = (opts, v, f, data, aria) => { const s = el('select', { className: 'dc-select', 'aria-label': aria, dataset: data }, ...opts.map(([a, b]) => el('option', { value: String(a) }, b))); s.value = String(v); s.addEventListener('change', () => { f(s.value); draw(); }); return s; };
    const what = () => el('p', { className: 'dc-note', dataset: { pcWhat: '' } }, [head.version || name.replace(/^.*\./, '').toUpperCase(), mega(file.size), head.count ? tr('pc.points', { n: num(head.count) }) : '', head.scans > 1 ? tr('pc.scans', { n: head.scans }) : ''].filter(Boolean).join(' · '));
    function columns() {
      const L = head.text.lines, rows = L.slice(how.skip, how.skip + 6).map((l) => cutLine(l, how)), n = Math.min(MOST_COLS, Math.max(how.cols.length, ...rows.map((r) => r.length))); while (how.cols.length < n) how.cols.push('');
      const skip = el('input', { type: 'number', className: 'dc-input', min: 0, max: 1000, value: how.skip, dataset: { pcSkip: '' } }); skip.addEventListener('change', () => { how.skip = Math.max(0, Math.min(1000, Math.round(Number(skip.value) || 0))); draw(); });
      return [row(tr('pc.text.sep'), pick(SEPS.map((s) => [s, tr('pc.sep.' + s)]), how.sep, (v) => { how.sep = v; how.cols = how.cols.slice(0, 3); while (how.cols.length < 3) how.cols.push(''); }, { pcSep: '' })), ...(how.sep === 'comma' ? [] : [row(tr('pc.text.dec'), pick([['.', '1.5'], [',', '1,5']], how.dec, (v) => { how.dec = v; }, { pcDec: '' }))]), row(tr('pc.text.skip'), skip), el('p', { className: 'dc-note' }, tr('pc.text.how')),
        el('div', { className: 'dc-cl-scroll' }, el('table', { className: 'dc-table', dataset: { pcCols: '' } }, el('thead', {}, el('tr', {}, ...how.cols.map((c, i) => el('th', { scope: 'col' }, pick(COLS.map((x) => [x, tr('pc.col.' + (x || 'none'))]), c, (v) => { if (v) how.cols = how.cols.map((x) => (x === v ? '' : x)); how.cols[i] = v; }, { pcCol: String(i) }, tr('pc.text.col', { n: i + 1 })))))), el('tbody', {}, ...rows.map((r) => el('tr', {}, ...how.cols.map((_, i) => el('td', {}, r[i] ?? '')))))))];
    }
    function draw() {
      const out = [what()], had = document.activeElement?.dataset && Object.entries(document.activeElement.dataset).find(([q]) => q.startsWith('pc'));
      if (!flat) {
        if (head.text) out.push(...columns()); const few = head.count && head.count <= most;
        out.push(row(tr('pc.open.most'), pick(MOST.map((v) => [v, tr('pc.most', { n: num(v), mb: Math.round(v * 16 / 1e6) })]), most, (v) => { most = Number(v); }, { pcMost: '' })), el('p', { className: 'dc-note' }, tr(few ? 'pc.open.most.all' : 'pc.open.most.note'))); go.textContent = tr('pc.open.read'); go.disabled = !!job || (!!head.text && !cleanHow(how));
        if (head.text && !cleanHow(how)) say(tr('pc.err.columns'), true); else if (msg.classList.contains('is-bad')) say('');
      } else {
        out.push(el('p', { className: 'dc-note', dataset: { pcKept: '' } }, keptText(flat, k || 1)));
        if (flat.unitMm) out.push(row(tr('rm.open.unit.said', { u: unitWord(flat.unitName || 'm') }), pick(units(), k, (v) => { k = Number(v); }, { pcUnit: '' }))); else out.push(row(tr('rm.open.unit'), pick([...(k ? [] : [[0, tr('bg.unit.choose')]]), ...units()], k, (v) => { k = Number(v); }, { pcUnit: '' })));
        out.push(row(tr('rm.open.up'), pick([['z', tr('rm.up.z')], ['y', tr('rm.up.y')]], up, (v) => { up = v; }, { pcUp: '' })), el('p', { className: 'dc-bg-size', dataset: { pcSize: '' } }, k ? sizeText(flat, k, up) : tr('rm.open.size.none')));
        out.push(row(tr('rm.open.where'), pick([...others.map((r) => ['like:' + r.id, tr('pc.at.like', { name: r.name || tr('pc.unnamed') })]), ['own', tr('rm.at.own')], ['middle', tr('rm.at.middle')], ['one', tr('rm.at.one')], ['two', tr('rm.at.two')], ['three', tr('rm.at.three')]], where, (v) => { where = v; }, { pcWhere: '' })));
        if (where === 'middle') out.push(row(tr('rm.open.gx'), pick(st.grids.x.map((g) => [g.label, g.label]), gx, (v) => { gx = v; }, { pcGx: '' })), row(tr('rm.open.gy'), pick(st.grids.y.map((g) => [g.label, g.label]), gy, (v) => { gy = v; }, { pcGy: '' })), row(tr('rm.open.level.low'), pick(st.levels.map((l) => [l.name, l.name]), lev, (v) => { lev = v; }, { pcLevel: '' })));
        if (['one', 'two', 'three'].includes(where)) out.push(el('p', { className: 'dc-note' }, tr('pc.open.points'))); if (where.startsWith('like:')) out.push(el('p', { className: 'dc-note' }, tr('pc.open.like')));
        const e = k && endsOf(flat, k, up); if (e && where === 'own' && Math.max(...e.map(Math.abs)) > 5e5) out.push(el('p', { className: 'dc-bg-warn', dataset: { pcFar: '' } }, tr('pc.open.far', { d: m(Math.max(...[0, 1, 2].map((a) => Math.min(Math.abs(e[a]), Math.abs(e[a + 3]))))) })));
        if (flat.notes.length) out.push(el('p', { className: 'dc-sub' }, tr('rm.open.notes')), el('ul', { className: 'dc-bg-notes', dataset: { pcNotes: '' } }, ...flat.notes.map((n) => el('li', {}, noteOf(n))))); go.textContent = tr('pc.open.place'); go.disabled = !(k > 0);
      }
      form.replaceChildren(...out); if (had) form.querySelector(`[data-${had[0].replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${CSS.escape(had[1])}"]`)?.focus();
    }
    const units = () => { const own = flat.unitMm || 1; return UNITS_PC.map(([u, v]) => [flat.unitMm && Math.abs(v - own) < 1e-9 ? own : v, unitWord(u) + (flat.unitMm && Math.abs(v - own) < 1e-9 ? ' ' + tr('rm.as-said') : '')]); };
    function spot() {
      const f = flat, b = f.main.slice(0, 3).map((v, i) => (v + f.main[i + 3]) / 2), base = { b, up, k, q: [0, 0, 0, 1], p: [0, 0, 0] }, e = endsOf(f, k, up), X = st.grids.x.find((g) => g.label === gx)?.at || 0, Y = st.grids.y.find((g) => g.label === gy)?.at || 0, Z = st.levels.find((l) => l.name === lev)?.z || 0;
      const like = where.startsWith('like:') && others.find((r) => 'like:' + r.id === where); if (like) return { ...base, q: like.q, p: place3({ ...like, k, up, b: sameBase(like, { k, up }) }).at(b) };
      if (where === 'middle') return { ...base, p: [X, Y, Z + (e[5] - e[2]) / 2] };
      if (['one', 'two', 'three'].includes(where)) { const far = Math.max(0, ...st.grids.x.map((g) => g.at), ...ST.built.parts.flatMap((p) => [p.start, p.end].filter(Boolean).map((q) => q[0]))); return { ...base, p: [far + 2500 + (e[3] - e[0]) / 2, Y, Z + (e[5] - e[2]) / 2] }; }   // beside the steel first
      return { ...base, p: place3({ ...base, b: [0, 0, 0] }).at(b) };
    }
    function read() {
      go.disabled = true; bar.hidden = stop.hidden = false; bar.value = 0; say(tr('pc.reading')); for (const x of form.querySelectorAll('select,input')) x.disabled = true;
      job = loadCloud(file, { name, how: head.text ? cleanHow(how) : null, most }, (t) => { bar.value = t.part; say(tr('pc.reading.at', { p: Math.floor(100 * t.part), n: num(t.n) })); });
      job.done.then((f) => { if (over) return; flat = f; k = f.unitMm || 0; const e = endsOf(f, k || 1000, up); const by = k ? others.find((r) => Math.max(...place3({ ...r, k, up, b: sameBase(r, { k, up }) }).at(f.main.slice(0, 3)).map(Math.abs)) < 1e6) : null; if (by) where = 'like:' + by.id; else if (Math.max(...e.map(Math.abs)) > 5e5) where = 'middle'; say(''); }, (e) => { if (!over) say(pcWords(e), e.key !== 'stopped'); }).finally(() => { job = null; if (over) return; bar.hidden = stop.hidden = true; const keep = [msg.textContent, msg.classList.contains('is-bad')]; draw(); say(...keep); });
    }
    go.addEventListener('click', () => {
      if (!flat) { read(); return; } if (!(k > 0)) return; const at = spot(); if (Math.max(...at.p.map(Math.abs)) > 0.9 * FAR) { say(tr('rm.err.far'), true); return; }
      result = { rec: { name, kind: flat.kind, mark: flat.mark, count: flat.total, most, ...(head.text ? { how: cleanHow(how) } : {}), ...at, show: flat.rgb ? 'rgb' : flat.inten ? 'int' : 'height', px: 2 }, after: ['one', 'two', 'three'].includes(where) ? where : '', flat }; dlg.close();
    });
    dlg.addEventListener('close', () => { over = true; job?.stop(); dlg.remove(); ctx.restoreFocus(); done(result); });
    ST.lastFocus = document.activeElement; root.append(dlg); dlg.showModal(); say(tr('pc.looking')); const peek = peekCloud(file, name); peek.done.then((h) => { if (over) return; head = h; how = h.text ? structuredClone(h.text.how) : null; say(''); draw(); }, (e) => { if (!over) say(pcWords(e), true); });
  });
}
