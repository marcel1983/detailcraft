/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-ui.js — the Issues tab: what is exchanged with the other trades as issue files (BCF). A list to filter; each issue with its description, comments, views and picture; going to a view with
 * its pieces picked, answering, changing its status; new ones from the view, the clashes or the problems; reading a file (looked at first) and writing one.
 *   mountBcf(ctx) → { panel(), read(file), show(id), addClashes(clashes), clashIssues() → what the check by rules asks and does with the issues of its clashes (clash-follow-ui.js) }
 */
import { t as tr, has as hasKey, locale } from './i18n.js';
import { el } from './ui-util.js';
import { readBcf, writeBcf, pictureOf, packPicture, carryPictures } from './bcf-file.js';
import { addTopic, setTopic, comment, addView, removeTopic, mergeTopics, merged, topicFiles, STATUSES, TYPES } from './bcf-rec.js';
import { idsOf, partsOf, topicsFromClashes, topicsFromProblems, guidOf } from './bcf-from.js';
import { clashTopic, clashTopicId, newsFor, solvedNews, saidOf, statusOf } from './clash-issue.js';
import { cameraOf, lookFrom, pictureBytes } from './bcf-view.js';
import { guidSeed } from './ifc.js';
import { MAX_KEPT_ALL } from './ref-rec.js';

const NAME = 'cadcraft-detailcraft-bcf-name', SHOWN = 100;
export const BCF_TYPES = [{ description: 'BCF', extensions: ['.bcf', '.bcfzip'] }];   // i18n-ignore

export function mountBcf(ctx) {
  const { ST, print } = ctx; let open = '', only = 'open', find = '', shown = SHOWN, serial = 0; const pics = new Map(), draft = new Map();
  const list = () => ST.model.state.topics || [], texts = (h) => ST.model.refFiles.get(h), again = () => { if (ST.reportTab === 'topics') ctx.renderReport(); };
  const store = () => { try { return globalThis.localStorage; } catch { return null; } }; let mine = ''; try { mine = store()?.getItem(NAME) || ''; } catch { /* asked again */ }
  /** An issue is no steel: a clash check stays good when one is written. */
  const edit1 = (label, fn) => { const v = ST.model.version, good = [ST.clashRes, ST.clashFollow?.last()].filter((c) => c && c.version === v), r = ctx.edit(label, fn); for (const c of good) c.version = ST.model.version; return r; };
  const btn = (id, text, onclick, o = {}) => el('button', { type: 'button', className: (o.link ? 'dc-linkbtn' : (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc') + (o.danger ? ' btn-danger' : ''), disabled: !!o.off, title: o.title, dataset: { bcf: id }, onclick }, text);
  const word = (kind, v) => { const k = 'bcf.' + kind + '.' + String(v).toLowerCase().replace(/[^a-z]+/g, '-'); return hasKey(k) ? tr(k) : v; };
  const day = (d) => { const t = Date.parse(d); return Number.isFinite(t) && t > 0 ? new Date(t).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }) : ''; };
  const dueDay = (d) => (/^\d{4}-\d\d-\d\d/.test(d) ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }) : '');   // the day as written, in any time zone
  const closed = (r) => /closed|resolved|done|cerrad|resuelt/i.test(r.status);
  const hits = () => list().filter((r) => (only === 'all' || (only === 'open' ? !closed(r) : only === 'closed' ? closed(r) : r.status === only.slice(2))) && (!find || [r.title, r.text, r.who, r.by, ...r.comments.map((c) => c.text)].join('\n').toLowerCase().includes(find.toLowerCase())));
  const field = (label, input, note) => { input.id ||= 'dc-bcf-' + (++serial); return el('div', { className: 'dc-bg-row' }, el('label', { for: input.id }, label), el('div', {}, input, note ? el('span', { className: 'dc-note' }, note) : null)); };
  const pick = (id, values, now, kind, onchange) => { const all = [...new Set([...values, now].filter(Boolean))]; return el('select', { className: 'dc-select', dataset: { bcf: id }, onchange }, ...all.map((v) => el('option', { value: v, selected: v === now }, word(kind, v)))); };

  // ---- pieces and views ----
  const pickedIds = () => { const ids = idsOf(ST.model, ST.built), refs = ctx.selected(); return [...refs.filter((r) => r.kind === 'footing').map((r) => ids.idOf('footing', r.id)), ...[...partsOf(ST.built, refs)].map((id) => ids.idOf('part', id))].slice(0, 2000); };
  /** The pieces of a view that are in this model: what to select, their middle, and how many are not here. */
  function piecesOf(v) {
    const ids = idsOf(ST.model, ST.built), refs = new Map(), at = [], others = ST.rmUi?.byGuid(new Set(v.pick)) || new Map(), theirs = []; let away = 0;   // theirs: pieces of the reference models
    for (const g of v.pick) { const q = ids.refOf(g), r = q && (q.ref || (q.kind === 'footing' ? { kind: 'footing', id: q.id } : ctx.refForPart(q.id)) || (ST.built.byId.get(q.id)?.stair ? { kind: 'stair', id: ST.built.byId.get(q.id).stair } : null)); if (!r) { const o = others.get(g); if (o) { theirs.push(o); at.push(o.at); } else away++; continue; } refs.set(r.kind + r.id, r); const p = ST.built.byId.get(q.id); if (p) at.push(p.start, p.end); else { const f = ST.model.state.footings.find((x) => x.id === q.id); if (f?.at) at.push([...f.at, 0].slice(0, 3)); } }
    return { refs: [...refs.values()], theirs, away, near: at.length ? [0, 1, 2].map((i) => at.reduce((s, p) => s + p[i], 0) / at.length) : null };
  }
  function go(r, v) {
    const p = piecesOf(v); if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(p.refs); ST.rmUi?.markPieces(p.theirs, partsOf(ST.built, p.refs));
    if (v.cam && ST.view) { if (ST.viewMode !== '3d') ctx.setView('3d'); lookFrom(ST.view, v.cam, p.near); }
    print([tr(v.cam ? 'bcf.went' : 'bcf.went.nocam', { title: r.title }), p.refs.length ? tr('bcf.picked', { n: p.refs.length }) : '', p.theirs.length ? tr('bcf.picked.ref', { n: p.theirs.length }) : '', p.away ? tr('bcf.away', { n: p.away }) : ''].filter(Boolean).join(' '));
  }
  async function viewNow() {
    if (!ST.view) return null;
    const { hash, text } = await packPicture(await pictureBytes(ST.view)); if (used() + text.length > MAX_KEPT_ALL) { print(tr('bcf.err.room')); return { cam: cameraOf(ST.view), pick: pickedIds() }; }
    ST.model.refFiles.put(text); return { cam: cameraOf(ST.view), pick: pickedIds(), pic: hash };
  }
  const used = () => topicFiles(ST.model.state).reduce((n, h) => n + (texts(h)?.length || 0), 0);
  function picture(r, v) {
    const key = v.pic || (v.snap && r.keep ? r.keep + '/' + v.snap : ''); if (!key) return null;
    const img = el('img', { className: 'dc-bcf-pic', alt: tr('bcf.picture', { title: r.title }), dataset: { bcfPic: '' }, onclick: () => go(r, v) }), show = (u) => { if (u) img.src = u; else img.replaceWith(el('p', { className: 'dc-note' }, tr('bcf.nopic'))); };
    if (pics.has(key)) show(pics.get(key)); else void pictureOf(v, r, texts).then((p) => { if (pics.size > 60) { for (const u of pics.values()) if (u) URL.revokeObjectURL(u); pics.clear(); } const u = p ? URL.createObjectURL(new Blob([p.bytes], { type: p.type })) : ''; pics.set(key, u); show(u); });
    return img;
  }

  // ---- windows ----
  function dialog(title, body, foot, wide) {
    const h = 'dc-bcf-h' + (++serial), dlg = el('dialog', { className: 'dc-dialog' + (wide ? '' : ' dc-ask dc-bcf-dlg'), 'aria-labelledby': h }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: h }, title)), el('div', { className: 'dc-report-body dlg-body-cc' }, ...body), el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, btn('cancel', tr('app.ask.cancel'), () => dlg.close()), ...foot));
    ST.lastFocus = document.activeElement; dlg.addEventListener('close', () => { dlg.remove(); ctx.restoreFocus(); }); ctx.root.append(dlg); dlg.showModal(); return dlg;
  }
  function edit(r = null) {
    const i = { title: el('input', { type: 'text', className: 'dc-input', maxLength: 250, value: r?.title || '', dataset: { bcf: 'f-title' } }), type: pick('f-type', TYPES, r?.type || 'Issue', 'type'), status: pick('f-status', STATUSES, r?.status || 'Open', 'status'), priority: el('input', { type: 'text', className: 'dc-input', maxLength: 60, value: r?.priority || '' }), who: el('input', { type: 'text', className: 'dc-input', maxLength: 120, value: r?.who || '', dataset: { bcf: 'f-who' } }), due: el('input', { type: 'date', className: 'dc-input', value: (r?.due || '').slice(0, 10) }), text: el('textarea', { className: 'dc-input', rows: 4, maxLength: 20000, dataset: { bcf: 'f-text' } }) };
    i.text.value = r?.text || ''; const see = el('input', { type: 'checkbox', checked: !r && !!ST.view, disabled: !ST.view, id: 'dc-bcf-see' }), msg = el('p', { className: 'dc-warn', role: 'status', hidden: true }), n = pickedIds().length;
    const dlg = dialog(tr(r ? 'bcf.edit.title' : 'bcf.new.title'), [el('div', { className: 'dc-bg-form' }, field(tr('bcf.f.title'), i.title), field(tr('bcf.f.type'), i.type), field(tr('bcf.f.status'), i.status), field(tr('bcf.f.priority'), i.priority), field(tr('bcf.f.who'), i.who), field(tr('bcf.f.due'), i.due), field(tr('bcf.f.text'), i.text)), r ? null : el('p', { className: 'dc-bg-check' }, see, ' ', el('label', { for: see.id }, tr('bcf.f.view', { n }))), msg].filter(Boolean),
      [btn('save', tr(r ? 'bcf.edit.save' : 'bcf.new.save'), async () => {
        const v = { title: i.title.value, type: i.type.value, status: i.status.value, priority: i.priority.value, who: i.who.value, text: i.text.value, due: i.due.value && (r?.due || '').slice(0, 10) === i.due.value ? r.due : i.due.value ? i.due.value + 'T00:00:00Z' : '' };
        if (!v.title.trim()) { msg.hidden = false; msg.textContent = tr('bcf.err.title'); i.title.focus(); return; }
        const seen = !r && see.checked ? await viewNow() : null; dlg.close(); let id = r?.id;
        if (edit1(tr(r ? 'bcf.undo.edit' : 'bcf.undo.new'), (tx) => { if (r) setTopic(tx, r.id, v, mine); else { id = addTopic(tx, { ...v, by: mine }); if (seen) addView(tx, id, seen); } return true; }) === null) return;
        open = id; if (!r && only === 'closed') only = 'open'; print(tr(r ? 'bcf.edit.done' : 'bcf.new.done', { title: v.title })); show();
      }, { main: true })]);
    i.title.focus();
  }
  /** Issues made from what the app found: those that are not in the list yet, as one step. */
  function bring(made, undo) {
    const have = new Set(list().map((r) => r.id)), fresh = made.filter((r) => !have.has(r.id)).slice(0, 500);
    if (!fresh.length) { print(tr('bcf.from.none', { n: made.length })); show(); return 0; }
    if (edit1(tr(undo), (tx) => { for (const r of fresh) addTopic(tx, r); return true; }) === null) return 0;
    only = 'open'; find = ''; print(tr('bcf.from.done', { n: fresh.length }) + (made.length > fresh.length ? ' ' + tr('bcf.from.rest', { n: made.length - fresh.length }) : '')); show(); return fresh.length;
  }
  const from = () => ({ model: ST.model, built: ST.built, marks: ST.marks, by: mine });
  const addClashes = (clashes) => bring(topicsFromClashes(clashes, from()), 'bcf.undo.clash');
  // ---- the check by rules: its clashes as issues, and what the issues say of them ----
  const issueOf = (x) => { const id = clashTopicId(x, guidSeed(ST.model.state)); return list().find((r) => r.id === id) || null; };
  /** items: of clashItems(), those to write; all: the state of every clash of the check, Map(issue id → [state]); solved: entries of the book that are no longer found; pictures(ids) →
   *  Map(id → JPEG bytes). New issues, and those that are there brought up to date with what was decided. */
  async function fromItems(items, all, solved, pictures) {
    const seed = guidSeed(ST.model.state), have = new Map(list().map((r) => [r.id, r])), fresh = new Map(), news = new Map(), more = (id, c) => { if (c) news.set(id, [...(news.get(id) || []), c]); };
    for (const x of items) {
      const id = clashTopicId(x, seed), was = fresh.get(id)?.rec; if (have.has(id)) { more(id, newsFor(have.get(id), x, seed)); continue; }
      if (!was) { fresh.set(id, { x, rec: { ...clashTopic(x, seed, { by: mine }), status: statusOf(all.get(id)) } }); continue; }
      const c = newsFor(was, x, seed); if (c) was.comments.push(c); was.text += '\n' + [x.ruleName, x.title].join('\n');   // the same two pieces by another rule
    }
    for (const e of solved) { const id = clashTopicId(e, seed); if (!all.has(id)) more(id, solvedNews(have.get(id), e, seed)); }
    if (!fresh.size && !news.size) { print(tr('bcf.from.none', { n: items.length })); show(); return; }
    const take = [...fresh.values()].slice(0, 500), P = await pictures(take.map((q) => q.x.id)); let room = MAX_KEPT_ALL - used(), without = 0;
    for (const { x, rec } of take) { const b = P.get(x.id); if (!b) { without++; continue; } const { hash, text } = await packPicture(b); if (text.length > room) { without++; continue; } room -= text.length; ST.model.refFiles.put(text); rec.views[0].pic = hash; }
    if (edit1(tr('bcf.undo.clash'), (tx) => { for (const q of take) addTopic(tx, q.rec); for (const [id, n] of news) { const r = tx.s.topics.find((q) => q.id === id); setTopic(tx, id, { status: statusOf(all.get(id) || ['solved']), comments: [...r.comments, ...n] }, mine); } return true; }) === null) return;
    only = 'all'; find = ''; print([tr('bcf.from.done', { n: take.length }), news.size ? tr('bcf.from.news', { n: news.size }) : '', without && ST.view ? tr('bcf.from.nopic', { n: without }) : '', fresh.size > take.length ? tr('bcf.from.rest', { n: fresh.size - take.length }) : ''].filter(Boolean).join(' ')); show();
  }
  const clashIssues = () => ({ any: list().length > 0, of: issueOf, status: (r) => word('status', r.status), said: (x) => { const r = issueOf(x); return r && saidOf(r, x, guidSeed(ST.model.state)); }, open: (id) => { only = 'all'; find = ''; show(id); }, make: fromItems, idOf: (x) => clashTopicId(x, guidSeed(ST.model.state)) });
  function fromClashes() { const f = ST.clashFollow?.last(); if (f && f.version === ST.model.version) { void ST.clashFollow.issues(true); return; } const c = ST.clashRes; if (!c || c.version !== ST.model.version) { print(tr(c ? 'clash.stale' : 'bcf.clash.first')); return; } addClashes(c.clashes); }
  const saysOf = (notes) => notes.map((n) => el('li', {}, tr('bcf.note.' + n.key, { n: n.n }) + (n.more.filter(Boolean).length ? ' (' + n.more.filter(Boolean).join('; ') + (n.n > n.more.length ? '; …' : '') + ')' : '')));

  async function read(file) {
    let got; print(tr('bcf.reading', { file: file.name }));
    try { if (file.size > 200e6) throw Object.assign(new Error('big'), { code: 'big' }); const b = await ctx.bytesOf(file); got = await readBcf(b instanceof Uint8Array ? b : new Uint8Array(b)); } catch (e) { const k = 'bcf.err.' + (e.code || 'other'); print(tr('bcf.err.read', { file: file.name, why: hasKey(k) ? tr(k, { more: e.more || '' }) : tr('bcf.err.other') })); return; }
    const have = new Map(list().map((r) => [r.id, r])), rows = got.topics.map((r) => ({ r, ...merged(have.get(r.id), r) })), ids = idsOf(ST.model, ST.built), all = new Set(rows.flatMap((q) => q.r.views.flatMap((v) => v.pick))), theirs = ST.rmUi?.byGuid(all) || new Map(), here = [...all].filter((g) => ids.refOf(g) || theirs.has(g)).length;
    for (const q of rows) q.on = q.how !== 'same';
    const go1 = btn('bring', '', async () => {
      const take = rows.filter((q) => q.on).map((q) => q.r), need = new Set(topicFiles({ topics: take })), size = [...need].reduce((n, h) => n + (got.texts.get(h)?.length || 0), 0);
      if (used() + size > MAX_KEPT_ALL) { print(tr('bcf.err.room')); dlg.close(); return; }
      const carried = new Map(); for (const r of take) if (have.has(r.id)) { const c = await carryPictures(have.get(r.id), r, texts); carried.set(r.id, c.rec); for (const x of c.texts) ST.model.refFiles.put(x); }
      dlg.close(); for (const h of need) if (got.texts.has(h)) ST.model.refFiles.put(got.texts.get(h)); let n;
      if (edit1(tr('bcf.undo.read', { file: file.name }), (tx) => { n = mergeTopics(tx, take, carried); return true; }) === null) return;
      only = 'all'; find = ''; print(tr('bcf.read.done', { added: n.added, changed: n.changed })); show();
    }, { main: true }), count = () => { const n = rows.filter((q) => q.on).length; go1.disabled = !n; go1.textContent = tr('bcf.read.go', { n }); };
    const dlg = dialog(tr('bcf.read.title', { file: file.name }), [el('p', {}, tr('bcf.read.lead', { version: got.version, n: got.topics.length }) + (got.project ? ' ' + tr('bcf.read.project', { name: got.project }) : '')), all.size ? el('p', { className: here < all.size ? 'dc-warn' : 'dc-note' }, tr(here ? 'bcf.read.pieces' : 'bcf.read.nopieces', { n: all.size, here })) : null,
      got.notes.length ? el('details', { open: true, dataset: { bcfNotes: '' } }, el('summary', {}, tr('bcf.read.notes')), el('ul', { className: 'dc-bg-notes' }, ...saysOf(got.notes))) : null,
      el('div', { className: 'dc-bcf-scroll' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['take', 'title', 'status', 'who', 'comments', 'how'].map((k) => el('th', { scope: 'col' }, tr('bcf.col.' + k))))), el('tbody', {}, ...rows.slice(0, 1000).map((q) => el('tr', {}, el('td', {}, el('input', { type: 'checkbox', checked: q.on, 'aria-label': q.r.title, dataset: { bcfTake: q.r.id }, onchange: (e) => { q.on = e.target.checked; count(); } })), el('td', {}, q.r.title), el('td', {}, word('status', q.r.status)), el('td', {}, q.r.who || ''), el('td', { className: 'n' }, String(q.r.comments.length)), el('td', {}, tr('bcf.how.' + q.how) + (q.older ? ' ' + tr('bcf.how.older') : ''))))))), el('p', { className: 'dc-note' }, tr('bcf.read.keep'))].filter(Boolean), [go1], true);
    count(); print(tr('bcf.read.look', { file: file.name })); (go1.disabled ? dlg.querySelector('button') : go1).focus();
  }
  const projectId = () => guidOf(guidSeed(ST.model.state) + 'project');
  function write() {
    const all = list(), filtered = hits(); const first = all.some((r) => r.v === '3.0') && !all.some((r) => r.v === '2.1') ? '3.0' : '2.1';
    const ver = el('select', { className: 'dc-select', dataset: { bcf: 'version' } }, ...['2.1', '3.0'].map((v) => el('option', { value: v, selected: v === first }, 'BCF ' + v))), which = el('select', { className: 'dc-select', dataset: { bcf: 'which' } }, el('option', { value: 'all' }, tr('bcf.write.all', { n: all.length })), el('option', { value: 'shown', selected: filtered.length < all.length }, tr('bcf.write.shown', { n: filtered.length }))), other = el('p', { className: 'dc-note' });
    const say = () => { const n = all.filter((r) => r.v && r.v !== ver.value).length; other.textContent = n ? tr('bcf.write.other', { n, version: ver.value }) : tr('bcf.write.same'); }; ver.onchange = say;
    const dlg = dialog(tr('bcf.write.title'), [el('div', { className: 'dc-bg-form' }, field(tr('bcf.write.version'), ver), field(tr('bcf.write.which'), which)), el('p', {}, tr('bcf.write.goes')), other, el('p', { className: 'dc-note' }, tr('bcf.write.ifc')), el('p', { className: 'dc-note' }, tr('xch.try'))], [btn('write-go', tr('bcf.write.go'), async () => {
      const take = which.value === 'all' ? all : filtered, version = ver.value; dlg.close(); if (!take.length) { print(tr('bcf.write.none')); return; }
      try {
        const r = await writeBcf(take, { version, texts, project: { id: projectId(), name: ST.model.state.name, ifc: idsOf(ST.model, ST.built).project, file: ctx.safeName() + '.ifc' } }), file = ctx.safeName() + (version === '3.0' ? '.bcf' : '.bcfzip');
        if (!(await ctx.download(file, new Blob([r.data], { type: 'application/octet-stream' })))) return;
        print(tr('bcf.write.done', { n: r.n, file }) + (r.lost.length ? ' ' + tr('bcf.write.lost', { list: r.lost.slice(0, 8).map((k) => (hasKey('bcf.lost.' + k) ? tr('bcf.lost.' + k) : k)).join(', ') }) : '') + ' ' + tr('xch.try'));
      } catch (e) { print(tr('bcf.write.failed', { why: String(e.message || e) })); }
    }, { main: true })]); say(); ver.focus();
  }

  // ---- the tab ----
  function card(r) {
    const on = open === r.id, bits = [word('type', r.type), r.priority, r.who ? tr('bcf.to', { who: r.who }) : '', day(r.changed || r.made), r.comments.length ? tr('bcf.answers', { n: r.comments.length }) : ''].filter(Boolean);
    const item = el('li', { className: 'dc-bg-item' + (on ? ' is-open' : ''), dataset: { bcfItem: r.id } }, el('div', { className: 'dc-bg-head' }, el('button', { type: 'button', className: 'dc-linkbtn', 'aria-expanded': String(on), dataset: { bcfOpen: r.id }, onclick: () => { open = on ? '' : r.id; ctx.renderReport(); } }, r.title), el('span', { className: 'dc-bcf-state' + (closed(r) ? ' is-closed' : '') }, word('status', r.status)), el('span', { className: 'dc-note' }, bits.join(' · ')), r.views[0] ? btn('go', tr('bcf.go'), () => go(r, r.views[0]), { link: true }) : null));
    if (!on) return item;
    const answer = el('textarea', { className: 'dc-input', rows: 2, maxLength: 20000, 'aria-label': tr('bcf.answer'), placeholder: tr('bcf.answer'), dataset: { bcf: 'answer' }, oninput: () => draft.set(r.id, answer.value) }), see = el('input', { type: 'checkbox', id: 'dc-bcf-ansview', disabled: !ST.view }); answer.value = draft.get(r.id) || '';
    const status = pick('status', STATUSES, r.status, 'status', () => { const v = status.value; if (edit1(tr('bcf.undo.status'), (tx) => { setTopic(tx, r.id, { status: v }, mine); return true; }) !== null) { print(tr('bcf.status.done', { title: r.title, status: word('status', v) })); again(); } });
    item.append(el('div', { className: 'dc-bcf-card' }, el('div', { className: 'dc-bcf-side' }, ...r.views.slice(0, 12).map((v) => el('figure', {}, picture(r, v), el('figcaption', {}, btn('go', tr('bcf.go'), () => go(r, v)), v.pick.length ? el('span', { className: 'dc-note' }, ' ' + tr('bcf.pieces', { n: v.pick.length })) : null))), r.views.length > 12 ? el('p', { className: 'dc-note' }, tr('bcf.views.more', { n: r.views.length - 12 })) : null, r.views.length ? null : el('p', { className: 'dc-note' }, tr('bcf.noview'))),
      el('div', { className: 'dc-bcf-main' }, r.text ? el('p', { className: 'dc-bcf-text' }, r.text) : null, el('p', { className: 'dc-note' }, [r.by ? tr('bcf.by', { who: r.by, day: day(r.made) }) : day(r.made), r.due ? tr('bcf.due', { day: dueDay(r.due) }) : '', r.stage ? tr('bcf.stage', { stage: r.stage }) : '', (r.labels || []).join(', '), r.v ? tr('bcf.came', { version: r.v }) : ''].filter(Boolean).join(' · ')),
        el('ul', { className: 'dc-bcf-talk' }, ...r.comments.map((c) => el('li', { dataset: { bcfComment: c.id } }, el('span', { className: 'dc-note' }, [c.by, day(c.date)].filter(Boolean).join(' · ')), el('p', { className: 'dc-bcf-text' }, c.text), c.view && r.views.some((v) => v.id === c.view) ? btn('go', tr('bcf.go'), () => go(r, r.views.find((v) => v.id === c.view)), { link: true }) : null))),
        answer, el('div', { className: 'dc-bg-acts' }, btn('answer-go', tr('bcf.answer.go'), async () => {
          if (!answer.value.trim()) { print(tr('bcf.err.empty')); answer.focus(); return; } const text = answer.value, v = see.checked ? await viewNow() : null;
          if (edit1(tr('bcf.undo.answer'), (tx) => { const id = v ? addView(tx, r.id, v) : undefined; comment(tx, r.id, { by: mine, text, view: id }); return true; }) === null) return; draft.delete(r.id); print(tr('bcf.answer.done', { title: r.title })); again();
        }, { main: true }), el('span', { className: 'dc-bg-check' }, see, ' ', el('label', { for: see.id }, tr('bcf.answer.view'))), el('span', { className: 'dc-bg-check' }, el('label', { for: status.id ||= 'dc-bcf-status' }, tr('bcf.f.status')), ' ', status), btn('edit', tr('bcf.edit'), () => edit(r)), btn('view-add', tr('bcf.view.add'), async () => { const v = await viewNow(); if (v && edit1(tr('bcf.undo.view'), (tx) => { addView(tx, r.id, v); return true; }) !== null) { print(tr('bcf.view.done')); again(); } }, { off: !ST.view }),
          btn('drop', tr('bcf.drop'), async () => { if (await ctx.ask({ title: tr('bcf.drop'), text: tr('bcf.drop.ask', { title: r.title }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('bcf.drop'), 'btn-plot']] }) !== 'yes') return; if (edit1(tr('bcf.undo.drop'), (tx) => { removeTopic(tx, r.id); return true; }) !== null) { open = ''; again(); } }, { danger: true })))));
    return item;
  }
  function panel() {
    const all = list(), L = hits(), others = [...new Set(all.map((r) => r.status))].filter((s) => s !== 'Open' && s !== 'Closed');
    const state = el('select', { className: 'dc-select', 'aria-label': tr('bcf.show'), dataset: { bcf: 'only' }, onchange: () => { only = state.value; ctx.renderReport(); } }, ...[['open', tr('bcf.show.open')], ['closed', tr('bcf.show.closed')], ['all', tr('bcf.show.all')], ...others.map((s) => ['s:' + s, word('status', s)])].map(([v, l]) => el('option', { value: v, selected: v === only }, l)));
    const q = el('input', { type: 'search', className: 'dc-input', value: find, placeholder: tr('bcf.find'), 'aria-label': tr('bcf.find'), dataset: { bcf: 'find' }, onchange: () => { find = q.value; shown = SHOWN; ctx.renderReport(); } }), name = el('input', { type: 'text', className: 'dc-input', maxLength: 120, value: mine, autocomplete: 'off', id: 'dc-bcf-name', dataset: { bcf: 'name' }, onchange: () => { mine = name.value.trim(); try { store()?.setItem(NAME, mine); } catch { /* for this visit */ } } });
    const out = [el('div', { className: 'dc-rep-head', dataset: { bcfPanel: '' } }, el('h3', {}, tr('bcf.title', { n: all.length })), btn('new', tr('bcf.new'), () => edit(), { main: true }), btn('clash', tr('bcf.from.clash'), fromClashes, { title: tr('bcf.from.clash.title') }), btn('problem', tr('bcf.from.problem'), () => bring(topicsFromProblems(ST.built.problems, from()), 'bcf.undo.problem'), { off: !ST.built.problems.length }), btn('read', tr('bcf.read'), async () => { let f; try { f = await ctx.fileHost().openFile({ types: BCF_TYPES }); } catch (e) { print(tr('file.open.failed', { error: e.message || String(e) })); return; } if (f?.[0]) await read(f[0]); }), btn('write', tr('bcf.write'), write, { off: !all.length }))];
    if (!all.length) { out.push(el('p', { className: 'dc-note' }, tr('bcf.intro'))); return out; }
    out.push(el('div', { className: 'dc-bg-acts dc-bcf-bar' }, state, q, el('label', { for: name.id }, tr('bcf.name')), name));
    if (!mine) out.push(el('p', { className: 'dc-note' }, tr('bcf.name.why')));
    out.push(L.length ? el('ul', { className: 'dc-bg-list' }, ...L.slice(0, shown).map(card)) : el('p', { className: 'dc-note' }, tr('bcf.show.none')));
    if (L.length > shown) out.push(btn('more', tr('bcf.more', { n: L.length - shown }), () => { shown += 200; ctx.renderReport(); }, { link: true }));
    return out;
  }
  function show(id = '') { if (id) { open = id; const at = hits().findIndex((r) => r.id === id); if (at >= shown) shown = at + 1; } ST.reportTab = 'topics'; ctx.renderReport(); if (id) ctx.root.querySelector(`[data-bcf-item="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
  return { panel, read, show, addClashes, clashIssues };
}
