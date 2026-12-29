/* SPDX-License-Identifier: Apache-2.0 */
/**
 * history.js — the history of a project with filters (server/web/): who did what, when, on which piece, as far back as it is kept, and for who manages the project also who changed rights, versions and names. It only shows;
 * nothing here changes or removes a line. What is ticked can be taken back (take-back.js). As a table for a spreadsheet: all that fits the filters, 20,000 rows at most.
 *
 *   showHistory(box, project, p, again, piece) → { again() }     piece: 'members/#m12', from the window of the program or a row; '' every one. again(): the zones or the rights have just changed on the same page
 *   showActs(box)                                  what was done on the server itself (administrators)
 */
import { el, put, t, has, api, btn, field, tell, status, errText, when, download, lang } from './parts.js';
import { thing, FIELD, plainly, kindsText, zonesText } from '/assets/apps/detailcraft/dev/central-words.js';
import { toCsv } from '/assets/apps/detailcraft/dev/csv.js';
import { did, didList } from './plan-view.js';
import { takeBack } from './take-back.js';

const PAGE = 50, MOST = 20000, ONE = new Set(['members', 'connections', 'footings', 'stairs', 'plant', 'rc/elements', 'rc/loose', 'rc/placed', 'welds']), KINDS = ['members', 'joints', 'concrete', 'stairs', 'sheets', 'base'];
const iso = (v, end) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(+d) ? new Date(+d + (end ? 59999 : 0)).toISOString() : ''; };
const quoted = (s) => (s ? '“' + s + '”' : '—'), guardText = (g) => (!g ? t('central.guard.off') : t(!g.on ? 'central.guard.off' : g.who === 'manage' ? 'central.guard.manage' : 'central.guard.ask')), high = (z) => (z ? t('central.zones.z', { from: z[0].toLocaleString(lang()), to: z[1].toLocaleString(lang()) }) : t('central.zones.z.all')), zoneText = (z) => `${z.pts.map((p) => `(${p[0].toLocaleString(lang())}; ${p[1].toLocaleString(lang())})`).join(' ')}, ${high(z.z)}, ${t('central.zones.edge.head')} ${z.edge.toLocaleString(lang())}`;
const may = (r, zones = {}) => (!r ? t('central.act.none') : r.newer ? t('central.rights.newer') : (r.rights.length ? r.rights.map((k) => t('central.right.' + k)).join(', ') : t('central.right.look')) + [r.phases ? t('central.may.phases', { list: r.phases.join(', ') || '—' }) : '', r.kinds ? t('central.may.kinds', { list: kindsText(r.kinds) }) : '', r.zones ? t('central.may.zones', { list: zonesText(r.zones.map((z) => zones[z] || t('central.zones.lost'))) }) : ''].filter(Boolean).map((s) => ` (${s.replace(/\.$/, '')})`).join(''));
/** A line of the acts, in words. */
export function actText(a) {
  if (a.k === 'rights') return t(a.to ? 'central.act.rights' : 'central.act.rights.off', { name: a.name || '—', from: may(a.from, a.zones), to: may(a.to, a.zones) });
  if (a.k === 'zone') return t('central.act.zone' + (!a.from ? '.new' : !a.to ? '.drop' : ''), { name: quoted((a.to || a.from)?.name), was: a.from ? (a.to && a.from.name !== a.to.name ? quoted(a.from.name) + ' ' : '') + zoneText(a.from) : '—', to: a.to ? zoneText(a.to) : '—' });
  if (a.k === 'guard') return t('central.act.guard', { from: guardText(a.from), to: guardText(a.to) });
  if (a.k === 'user') return t('central.act.user', { name: a.name, what: a.what.map((w) => t('central.act.user.' + w)).join(', ') || '—' });
  if (a.k === 'useradd') return t(a.admin ? 'central.act.useradd.admin' : 'central.act.useradd', { name: a.name || '—' });
  if (a.k === 'made') return t(a.file ? 'central.act.made.file' : 'central.act.made', { name: quoted(a.name) });
  if (a.k === 'letgo') return t(a.label ? 'central.act.letgo' : 'central.act.letgo.plain', { at: when(a.when), name: quoted(a.label) });
  if (a.k === 'reserve') return t('central.act.reserve', { n: a.count, until: when(a.until) }) + (a.label ? ' ' + quoted(a.label) : '');
  if (a.k === 'relonger') return t('central.act.relonger', { n: a.count, name: a.name || '—', until: when(a.until) });
  if (a.k === 'freed') return t('central.act.freed.' + a.how, { n: a.count, name: a.name || '—' }) + (a.label ? ' ' + quoted(a.label) : '');
  if (a.k === 'asked' || a.k === 'askno' || a.k === 'letin') return t('central.act.' + a.k + (a.k === 'letin' ? '.' + a.how : ''), { n: a.count, name: a.name || '—' }) + (a.label ? ' ' + quoted(a.label) : '');
  if (a.k === 'file') return a.when ? t('central.act.file', { at: when(a.when) }) : t('central.act.file.now');
  return t(has('central.act.' + a.k) ? 'central.act.' + a.k : 'central.act.other', { name: quoted(a.name || a.label), was: quoted(a.was), from: a.from || '—' });
}
const lostText = (r) => (r.act ? t('central.hist.lost', { n: r.act.lines }) : t('central.hist.gap.' + r.gap, { from: r.at ? when(r.at) : '—', to: r.until ? when(r.until) : '—' })), isLost = (r) => !!r.gap || r.act?.k === 'lost';

/** The filters, the rows, “Older” and the file: the same for a project and for the server. ask(filters, before, all) → an answer; cells(row) → what stands under What. */
function look(box, { ask, extra = [], filters = () => ({}), cells, tick = null, foot = [], csv, empty = 'central.undo.empty' }) {
  const who = el('select', { onchange: () => void load() }), time = () => el('input', { type: 'datetime-local', onchange: () => void load() }), from = time(), to = time(), body = el('tbody', {}), note = el('p', { className: 'note', role: 'status' }), older = btn(t('central.hist.older'), () => void go(), { key: 'older' }), stop = btn(t('central.hist.stop'), () => { asked++; end(); }, { key: 'stop' });
  let asked = 0, next = null, said = [], shown = 0;
  const all = () => ({ u: who.value, from: iso(from.value), to: iso(to.value, true), ...filters() }), end = () => { older.hidden = next === null; stop.hidden = true; note.textContent = said.join(' '); };
  function names(l) { const was = who.value, had = [...who.options].map((o) => o.value); for (const p of l) if (!had.includes(p.u)) who.append(el('option', { value: p.u }, p.name || '—')); if (!had.length) who.prepend(el('option', { value: '' }, t('central.undo.everybody'))); who.value = had.length ? was : ''; }
  async function go() {   // one answer looks at a part of it only: it goes on until there is a page to read
    const n = ++asked, stood = shown; older.hidden = true; stop.hidden = false; note.textContent = t('central.wait');
    try {
      do {
        const r = await ask(all(), next, false); if (n !== asked) return; next = r.next; names(r.people); shown += r.rows.length;
        body.append(...r.rows.map((x) => { const a = x.act || x; return isLost(x) ? el('tr', { className: 'lost' }, el('td', { colSpan: tick ? 4 : 3 }, el('p', { className: 'warn' }, lostText(x)))) : el('tr', { dataset: x.act ? { act: a.k } : { q: String(x.q) } }, tick ? el('td', {}, tick(x)) : null, el('td', {}, when(a.at)), el('td', {}, a.by || t('central.act.computer')), el('td', {}, ...cells(x))); }));
        said = [shown ? t('central.hist.shown', { n: shown }) : '', r.unknown ? t('central.hist.unknown') : next === null ? (r.gone ? t('central.hist.gone') : shown ? t('central.hist.all') : t(empty)) : r.at ? t('central.hist.until', { at: when(r.at) }) : '']; note.textContent = said.join(' ') + (next === null ? '' : ' ' + t('central.wait'));
      } while (next !== null && shown - stood < PAGE);
    } catch (e) { if (n !== asked) return; said = [errText(e)]; }
    end();
  }
  async function load() { asked++; next = null; shown = 0; put(body); clear(); await go(); }
  let clear = () => {};
  /** All that fits, as a file. */
  async function file(b) {
    b.disabled = true; const out = [], f = all(); let before = null, more = false;
    try {
      do { const r = await ask(f, before, true); for (const x of r.rows) { out.push(...csv.rows(x)); if (out.length > MOST) { more = true; break; } } before = r.next; status(t('central.hist.csv.wait', { n: Math.min(out.length, MOST) })); } while (before !== null && !more);
      const rows = [csv.heads, ...out.slice(0, MOST)]; if (more) rows.push([t('central.hist.csv.more', { n: MOST })]);
      await download(new Response(new Blob(['\ufeff' + toCsv(rows)], { type: 'text/csv' })), csv.name + '.csv'); status(t(more ? 'central.hist.csv.more' : 'central.hist.csv.done', { n: more ? MOST : out.length }), more);
    } catch (e) { tell(e); }
    b.disabled = false;
  }
  put(box, el('div', { className: 'filters' }, field(t('central.join.f.by'), who), field(t('central.undo.from'), from), field(t('central.undo.to'), to), extra), el('div', { className: 'scroll tall', tabIndex: 0, role: 'region', 'aria-label': t('central.hist') }, el('table', { className: 'history' }, el('thead', {}, el('tr', {}, ...[...(tick ? [t('central.undo.pick')] : []), t('central.when'), t('central.who'), t('central.what')].map((h) => el('th', { scope: 'col' }, h)))), body)), note,
    el('div', { className: 'foot start' }, older, stop, btn(t('central.hist.csv'), (e) => void file(e.currentTarget), { key: 'csv' }), ...foot));
  return { load, onClear(f) { clear = f; } };
}
const pick = (keys, word, onchange) => el('select', { onchange }, ...keys.map((k) => el('option', { value: k }, k ? word(k) : t('central.hist.any'))));
const two = (n) => String(n).padStart(2, '0'), local = (s) => { const d = new Date(s); return Number.isNaN(+d) ? '' : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
const HEADS = () => ['central.hist.c.local', 'central.hist.c.utc', 'central.who', 'central.what', 'central.hist.c.piece', 'central.hist.c.place', 'central.hist.c.field', 'central.hist.c.from', 'central.hist.c.to'].map((k) => t(k));
/** A row of the history as rows of a table: one for each setting that changed. */
function flat(x) {
  const a = x.act || x, first = [local(a.at), a.at || '', isLost(x) ? '' : a.by || t('central.act.computer')];
  if (isLost(x)) return [[...first, lostText(x), '', '', '', '', '']]; if (x.act) return [[...first, actText(a), '', '', '', '', '']];
  const why = x.whole ? t('central.did.back') + (x.unsure ? ' · ' + t('central.hist.unsure') : '') : x.unsure ? t('central.hist.unsure') : x.undid ? t('central.hist.taken') : x.join ? t('central.join.label') : x.let ? t('central.hist.let', { by: x.let }) : '', out = [];
  for (const d of x.did) { const w = thing({ ...d.what, place: '' }), row = (what, f, b, c) => out.push([...first, [t('central.hist.how.' + what), why].filter(Boolean).join(' · '), w, d.what.place || '', f, b, c]); if (d.how === 'set' && d.fields.length) for (const f of d.fields) row('set', FIELD(f.field, d.what.list), f.lost ? t('central.hist.from.lost') : 'to' in f ? plainly(f.from, f.field) : '', 'to' in f ? plainly(f.to, f.field) : ''); else row(d.how === 'set' ? 'set' : d.how, '', '', ''); }
  if (x.things > x.did.length) out.push([...first, t('central.did.more', { n: x.things - x.did.length }), '', '', '', '', '']);
  return out.length ? out : [[...first, why || x.label || '—', '', '', '', '', '']];
}

export async function showHistory(box, id, p, again, piece = '') {
  const manage = p.rights.includes('manage'), every = manage && !p.phases && !p.kinds && !p.zones, ticked = new Set(), count = el('span', { className: 'note', role: 'status' }), base = 'p/' + id; let only = piece;
  const how = pick(['', 'add', 'del', 'set', 'shop', 'issue', 'joined', 'taken', 'back', ...(manage ? ['rules'] : [])], (k) => t('central.hist.how.' + k), () => void V.load()), kind = pick(['', ...KINDS], (k) => t('central.kind.' + k), () => void V.load());
  const phase = el('input', { type: 'number', min: 1, max: 999, step: 1, className: 'short', onchange: () => void V.load() }), mark = el('input', { type: 'text', maxLength: 60, spellcheck: false, className: 'short', onchange: () => { only = ''; one(); void V.load(); } }), chip = el('p', { hidden: true });
  const zone = pick([''], () => '', () => void V.load()); 
  const places = async () => { const { zones } = await api(base + '/zones'), was = zone.value; put(zone, zone.options[0], ...zones.map((z) => el('option', { value: z.id }, z.name))); zone.value = zones.some((z) => z.id === was) ? was : ''; zone.closest('.field').hidden = !zones.length; }; void places().catch(() => {});
  const one = (name = '') => { chip.hidden = !only; if (only) { mark.value = ''; put(chip, t('central.hist.only', { what: name || only.split('/#').pop() }), ' ', btn(t('central.hist.only.off'), () => { only = ''; one(); void V.load(); }, { key: 'every-piece', className: 'quiet' })); } };
  const tell2 = () => { count.textContent = ticked.size ? t('central.undo.ticked', { n: ticked.size }) : ''; undo.disabled = !ticked.size; }, undo = btn(t('central.hist.undo'), () => takeBack(id, again, { qs: [...ticked].sort((a, b) => a - b) }), { key: 'undo-ticked', disabled: true });
  const line = (d) => { const l = d.what.list, can = ONE.has(l) && d.what.id && !only; return [did(d), can ? btn(t('central.hist.this'), () => { only = l + '/#' + d.what.id; one(thing({ ...d.what, profile: '' })); void V.load(); }, { className: 'quiet', key: 'this-piece', 'aria-label': t('central.hist.this.of', { what: thing(d.what) }) }) : null].filter(Boolean); };
  const V = look(box, {
    ask: (f, before, full) => api(base + '/history', { ...f, before, full, most: full ? 200 : PAGE }).then((r) => { if (only && !chip.dataset.named) { const w = r.rows.flatMap((x) => x.did || []).find((d) => d.what.list + '/#' + d.what.id === only)?.what; if (w) { chip.dataset.named = '1'; one(thing({ ...w, profile: '' })); } } return r; }),
    filters: () => ({ how: how.value, kind: kind.value, phase: Number(phase.value) || 0, zone: zone.value, piece: only || mark.value.trim() }), extra: [field(t('central.what'), how), field(t('central.kinds'), kind), field(t('central.field.phase').replace(/^./, (c) => c.toUpperCase()), phase), field(t('central.zones.one'), zone), field(t('central.hist.mark'), mark)],
    tick: p.rights.length ? (x) => { if (x.act || x.whole || !(every || x.mine)) return ''; const c = el('input', { type: 'checkbox', 'aria-label': t('central.undo.tick', { by: x.by || '—', at: when(x.at) }), onchange: () => { if (c.checked) ticked.add(x.q); else ticked.delete(x.q); tell2(); } }); return c; } : null,
    cells: (x) => (x.act ? [el('span', { className: 'act' }, actText(x.act))] : [x.whole ? x.did.length ? el('strong', {}, t('central.did.back')) : t('central.did.back') : null, x.undid || x.join ? el('strong', {}, t(x.undid ? 'central.hist.taken' : 'central.join.label')) : null, x.let ? el('div', { className: 'note' }, t('central.hist.let', { by: x.let })) : null, x.big ? el('div', { className: 'note' }, t('central.hist.big', { n: x.big.n, of: x.big.of })) : null, x.unsure ? el('div', { className: 'note' }, t('central.hist.unsure')) : null, ...(x.did.length ? didList(x.did, x.things, line) : x.undid || x.join || x.unsure || x.whole ? [] : [quoted(x.label)]), x.others ? el('div', { className: 'note' }, t('central.hist.others', { n: x.others })) : null].filter(Boolean)),
    foot: p.rights.length ? [undo, count] : [], csv: { name: `${p.name} ${t('central.hist')}`, heads: HEADS(), rows: flat },
  });
  V.onClear(() => { ticked.clear(); tell2(); }); box.prepend(el('p', {}, t(manage ? 'central.hist.text.manage' : 'central.hist.text')), el('p', { className: 'note' }, t('central.v.edits.marks')), chip); one();
  if (piece) setTimeout(() => box.closest('section')?.scrollIntoView(), 0); void V.load();
  return { async again() { await places().catch(() => {}); if (!ticked.size) await V.load(); } };   // what somebody has ticked stays as he ticked it
}

export function showActs(box) {
  const how = pick(['', 'signin', 'people', 'projects'], (k) => t('central.acts.' + k), () => void V.load());
  const V = look(box, { ask: (f, before) => api('acts', { ...f, before }), filters: () => ({ how: how.value }), extra: [field(t('central.what'), how)], cells: (x) => [actText(x.act)], csv: { name: t('central.acts'), heads: HEADS().slice(0, 4), rows: (x) => flat(x).map((r) => r.slice(0, 4)) } });
  box.prepend(el('p', {}, t('central.acts.text'))); void V.load();
}
