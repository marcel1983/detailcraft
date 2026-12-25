/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-ui.js — "Send to production": the window that shows what goes before it goes, and the Sendings view of the Production tab (prod-ui.js). The engine is send-plan.js.
 *
 *   mountSendings(h) → { panel(), opened(), start(ids?) the window, colors() → Map(piece → its sending's color), legend() → [{ color, name, n }] }
 *     h: what prod-ui.js gives its views, with sendMake { drawings(state, marks), shop(state, marks) } → sets
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { localDay } from './numtext.js';
import { toPdf } from './pdf.js';
import { readCopy, batchesOf } from './issue-copies.js';
import { byRule, lotsOf } from './prod-lots.js';
import { COLORS, PIECE_TYPES, stageName } from './prod-rec.js';
import { compare } from './prod-state.js';
import { packVersion, addVersion } from './ver-rec.js';
import { planSend, storePlan, putPlan, openRevision, closeRevision, voidSending, changesOf, doneOf } from './send-plan.js';
import { openParcel, sendingSize } from './send-files.js';
import { live, putSendings, saySending, nextNo, frozenIds } from './send-rec.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', TOPIC = 'send-to-production', ROWS = 40;
export const helpButton = (topic, label, before = null) => el('button', { type: 'button', className: 'btn-line btn-sm-dc dc-send-help', title: label, 'aria-label': label, dataset: { sendHelp: '' }, hidden: !globalThis.cadcraftHelp?.open, onclick: () => { before?.(); globalThis.cadcraftHelp?.open(topic); } }, '?');
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function mountSendings(h) {
  const { ST, print, btn, field, input, select, check, table } = h, S = () => ST.model.state, all = () => S().sendings || [], one = (id) => all().find((x) => x.id === id); let at = '', busy = false;
  const kgOf = (n, ids) => ids.reduce((s, id) => s + (n.by.get(id)?.kg || 0), 0), idsOf = (x) => x.asm.flatMap((r) => r.ids), short = (l, k = ROWS) => l.slice(0, k).join(', ') + (l.length > k ? ' … (' + l.length + ')' : ''), help = (before) => helpButton(TOPIC, tr('send.help'), before); let draft = null;   // what was typed in the window, when it closed to read the help
  const world = (n) => ({ state: n.state, built: n.built, marks: n.marks, pieces: n.pieces, issueCopies: ST.model.issueCopies, refFiles: ST.model.refFiles, may: h.may, stem: h.safeName(), make: { ...h.sendMake, lists: h.listSheets, nc: h.nc } });
  const put = (label, fn) => { const ok = h.edit(label, (tx) => { putSendings(tx, fn()); return true; }); h.again(); return !!ok; };

  // ---- the window ----
  /** ids: these pieces at first; rev: the sending whose revision is sent. */
  function start(ids = null, rev = null) {
    if (!ST.built.parts.length) { print(tr('prod.empty')); return; }
    const m = ST.model, n0 = h.now(), st = S(), no = rev ? rev.no : nextNo(all()), lots = st.lots || [], some = h.picked(), R = { phases: [], types: [] };
    const v = { how: ids ? 'these' : some.length ? 'picked' : 'phase', phase: String(st.phases[0]?.n ?? 1), lot: lots[0]?.id || '', name: '', at: localDay(), by: h.who(), note: '', eq: 0, version: true, stage: h.may('status'), seen: false };
    if (draft?.m === m && draft.rev === rev?.id) { const { how, phase, lot, ...typed } = draft.v; Object.assign(v, typed, { seen: false }); if (!ids && !some.length && how !== 'these' && how !== 'picked') { v.how = how; v.phase = phase; v.lot = lot; Object.assign(R, draft.R); } } draft = null;
    let plan = null, turn = 0, done = false; const out = el('div', { className: 'dc-send-review', dataset: { sendReview: '' }, 'aria-live': 'polite' }), what = el('div', { className: 'dc-prod-form' }), no1 = el('p', { className: 'dc-note is-hard', role: 'alert', dataset: { sendNo: '' } });
    const chosen = () => { const n = h.now(); return v.how === 'these' ? ids : v.how === 'picked' ? h.picked().map((p) => p.id) : v.how === 'lot' ? (S().lots?.find((l) => l.id === v.lot)?.ids || []) : v.how === 'phase' ? n.pieces.filter((p) => String(p.phase) === v.phase).map((p) => p.id) : byRule(S(), n.pieces, { phases: R.phases, types: R.types, ...Object.fromEntries(['gx', 'gy', 'lv'].filter((k) => R[k]?.every(Boolean)).map((k) => [k, R[k]])) }).ids; };
    const ask = (seen = null) => ({ ids: rev ? [] : chosen(), id: rev?.id, name: v.name.trim(), at: v.at, by: v.by.trim(), note: v.note.trim(), eq: v.eq, stage: v.stage, ...seen });
    const go = el('button', { type: 'submit', className: 'btn-plot btn-sm-dc', disabled: true, dataset: { sendGo: '' } }, tr(rev ? 'send.rev.go' : 'send.go', { rev: rev ? nextOf(rev) : '' })), cancel = btn(tr('app.ask.cancel'), () => dlg.close(), { data: { key: 'cancel' } });
    const ready = () => { go.disabled = done || busy || !plan || !!plan.why || (needsYes(plan) && !v.seen); };
    async function review() {
      const my = ++turn; plan = null; v.seen = false; no1.textContent = ''; ready(); out.replaceChildren(el('p', { className: 'dc-note' }, tr('send.working'))); await wait(60); if (my !== turn || !dlg.open) return;
      let p; try { p = await planSend(world(h.now()), ask()); } catch (e) { p = { why: tr('prod.failed', { error: String(e.message || e) }) }; } if (my !== turn || !dlg.open) return;
      plan = p; plan.at = m.version; out.replaceChildren(...(p.why ? [el('p', { className: 'dc-note is-hard', dataset: { sendWhy: '' } }, p.why)] : seeing(p, v, ready))); ready();
    }
    const more = (w) => { what.replaceChildren(...w); }, choose = () => {
      const range = (key, names) => field(tr('prod.lot.r.' + key, { a: names[0], b: names.at(-1) }), el('div', {}, ...[0, 1].flatMap((i) => [select([['', '–'], ...names.map((q) => [q, q])], R[key]?.[i] || '', (w) => { R[key] ||= ['', '']; R[key][i] = w; if (!i && !R[key][1]) R[key][1] = w; choose(); void review(); }, { label: tr('prod.lot.r.' + key, { a: names[0], b: names.at(-1) }) + ' ' + tr(i ? 'prod.lot.to' : 'prod.lot.from'), data: { sendRange: key + i } }), i ? null : ' – '])));
      more(v.how === 'phase' ? [field(tr('prod.by.phase'), select(st.phases.map((p) => [p.n, p.n + (p.name ? ' ' + p.name : '')]), v.phase, (w) => { v.phase = w; void review(); }, { data: { sendPhase: '' } }))] : v.how === 'lot' ? [field(tr('prod.lot'), select(lots.map((l) => [l.id, l.name]), v.lot, (w) => { v.lot = w; void review(); }, { data: { sendLot: '' } }))]
        : v.how === 'area' ? [...['x', 'y'].filter((k) => st.grids[k].length > 1).map((k) => range('g' + k, st.grids[k].map((g) => g.label))), ...(st.levels.length > 1 ? [range('lv', [...st.levels].sort((a, b) => a.z - b.z).map((l) => l.name))] : []), el('div', { className: 'dc-prod-many' }, ...PIECE_TYPES.filter((k) => n0.pieces.some((p) => p.type === k)).map((k) => check(tr('rep.type.' + k), R.types.includes(k), (on) => { R.types = on ? [...R.types, k] : R.types.filter((q) => q !== k); void review(); }, { data: { sendType: k } })))] : []); };
    const how = [['phase', tr('prod.by.phase')], ...(lots.length ? [['lot', tr('prod.lot')]] : []), ['picked', tr('send.how.picked', { n: some.length })], ['area', tr('send.how.area')], ...(ids ? [['these', tr('send.how.these', { n: ids.length })]] : [])];
    const id = 'dc-send-h', name = input(v.name, (w) => { v.name = w; }, { max: 60, size: 22, hint: tr('send.f.name.hint'), data: { sendName: '' } }), fields = el('div', { className: 'dc-prod-form' }, ...(rev ? [] : [field(tr('send.f.name'), name)]), field(tr('send.f.at'), input(v.at, (w) => { v.at = w; }, { type: 'date', data: { sendDate: '' } })), field(tr('send.f.by'), input(v.by, (w) => { v.by = w; h.last('by', w); }, { max: 100, size: 16, data: { sendBy: '' } })), field(tr('prod.col.note'), input(v.note, (w) => { v.note = w; }, { max: 300, size: 26, data: { sendNote: '' } })));
    const head = (k) => el('h3', { className: 'dc-prod-h' }, tr(k)), diff = rev ? revTable(rev) : [];
    const body = el('div', { className: 'dc-ask-text dlg-body-cc' }, el('p', { className: 'dc-note' }, tr(rev ? 'send.rev.lede' : 'send.lede')), ...(rev ? [head('send.rev.diff'), ...diff] : [head('send.h1'), field(tr('send.how'), select(how, v.how, (w) => { v.how = w; choose(); void review(); }, { data: { sendHow: '' } })), what]), head('send.h2'), fields,
      ...(rev ? [] : [head('send.h3'), field(tr('send.f.eq'), select([0, 1, 2].map((k) => [k, tr('send.eq.' + k)]), v.eq, (w) => { v.eq = Number(w); eqSays.textContent = tr('send.eq.why.' + v.eq); void review(); }, { data: { sendEq: '' } }))]), ...(rev ? [] : [el('p', { className: 'dc-note' }, tr('send.eq.why.' + v.eq))]), head('send.h4'), out,
      el('div', { className: 'dc-send-ticks' }, check(tr('send.f.version'), v.version, (on) => { v.version = on; }, { data: { sendVersion: '' } }), check(tr('send.f.stage'), v.stage, (on) => { v.stage = on; }, { off: !h.may('status'), data: { sendStage: '' } }), h.may('status') ? null : el('p', { className: 'dc-note', dataset: { sendNoStage: '' } }, tr('send.no-stage'))), no1), eqSays = rev ? null : body.children[[...body.children].findIndex((q) => q.textContent === tr('send.eq.why.' + v.eq))];
    const foot = el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, cancel, go), dlg = el('dialog', { className: 'dc-dialog dc-ask dc-prod-dlg dc-send', 'aria-labelledby': id, dataset: { send: rev ? 'rev' : 'new' } }, el('form', { method: 'dialog' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id }, rev ? tr('send.rev.title', { send: saySending(rev), rev: nextOf(rev) }) : tr('send.title', { n: no })), help(() => { if (!done) { draft = { m, rev: rev?.id, v: { ...v }, R: { ...R } }; print(tr('send.help.kept')); } dlg.close(); })), body, foot));
    dlg.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); document.activeElement?.blur?.(); if (busy || done || go.disabled) return; busy = true; const was = plan, seen = v.seen; ready(); no1.textContent = ''; const said = el('p', { className: 'dc-note', role: 'status' }, tr('send.working')); foot.prepend(said);
      try {
        const p = await planSend(world(h.now()), ask()); if (ST.model !== m) { dlg.close(); return; }   // with the words typed since, and the model as it is now
        if (p.why) { no1.textContent = p.why; return; }
        if (face(p) !== face(was)) { plan = p; v.seen = false; out.replaceChildren(...seeing(p, v, ready)); no1.textContent = tr('send.moved'); return; }
        if (needsYes(p) && !seen) return;
        const r = await write(m, p, v); if (r) { no1.textContent = r; return; } done = true; ready_(p);
      } catch (err) { no1.textContent = tr('prod.failed', { error: String(err.message || err) }); } finally { busy = false; said.remove(); ready(); }
    });
    /** Sent: its files, there and then. */
    function ready_(p) { const x = one(p.rec.id); at = x.id; body.replaceChildren(el('p', { dataset: { sendDone: '' } }, el('strong', {}, tr('send.done', { send: saySending(x), n: p.pieces, sheets: x.sheets.length }))), el('p', { className: 'dc-note' }, tr('send.done.text')), ...(p.moves.length ? [el('p', { className: 'dc-note' }, tr('send.done.moves', { list: p.moves.map((q) => q.from + ' → ' + q.to).join(', ') }))] : []), el('div', { className: 'dc-prod-form' }, ...fileButtons(x, x))); go.hidden = true; cancel.textContent = tr('send.close'); body.querySelector('button')?.focus(); }
    dlg.addEventListener('close', () => { turn++; dlg.remove(); h.restoreFocus(); h.again(); }); dlg.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); }); ST.lastFocus = document.activeElement; h.root.append(dlg); choose(); dlg.showModal(); (rev ? go : dlg.querySelector('[data-send-how]')).focus(); void review();
  }
  const nextOf = (x) => (x.rev && x.rev !== 'Z' ? String.fromCharCode(x.rev.charCodeAt(x.rev.length - 1) + 1) : 'B');   // only to be read: send-plan.js counts them
  const needsYes = (p) => !!(p.empty || p.hard?.length || p.bare?.length || p.others?.length || p.ncNotes);
  const face = (p) => JSON.stringify([p.asm, p.part, p.moves, p.others, p.issue, p.again, p.joints, p.notes, p.bare, p.hard]);
  /** What will be done, all of it. */
  function seeing(p, v, ready) {
    const line = (k, vars, o = {}) => el('p', { className: 'dc-note' + (o.hard ? ' is-hard' : ''), dataset: o.data ? { [o.data]: '' } : {} }, el('strong', {}, tr(k, vars)), o.more ? ' ' + o.more : ''), rows = (l) => l.map((r) => el('tr', {}, el('td', {}, r.m), el('td', {}, r.name), el('td', { className: 'n' }, String(r.n)))), fold = (title, node, open) => { const d = el('details', { className: 'dc-send-fold' }, el('summary', {}, title), node); d.open = open; return d; };
    const heads = [tr('prod.col.mark'), tr('prod.col.what'), { n: tr('prod.col.qty') }], sum = (l) => l.reduce((n, r) => n + r.n, 0), mark = (q) => tr(q.of === 'asm' ? 'send.moves.asm' : 'send.moves.part'), sheets = (l) => short(l.map((x) => x.number + ' ' + tr('issue.tag.rev', { rev: x.rev }).trim()));
    const out = [el('p', { dataset: { sendTotals: '' } }, el('strong', {}, tr('send.totals', { n: p.pieces, marks: p.asm.length, parts: sum(p.part), kg: h.kg(p.kg) }))), ...(p.empty ? [line('send.t.empty', {}, { hard: true, data: 'sendAllGone' })] : []), ...(p.already ? [line('send.already', { n: p.already }, { data: 'sendAlready' })] : []), ...(p.waiting ? [line('send.waiting', { n: p.waiting }, { data: 'sendWaiting' })] : []),
      fold(tr('send.t.asm', { n: p.asm.length }), table(heads, rows(p.asm), { data: { sendAsm: '' } }), p.asm.length <= 12), fold(tr('send.t.part', { n: p.part.length }), table(heads, rows(p.part), { data: { sendPart: '' } }), false)];
    if (p.moves.length) out.push(line('send.t.moves', {}, { data: 'sendMovesHead' }), table([tr('send.moves.what'), tr('send.moves.from'), tr('send.moves.to'), { n: tr('prod.col.qty') }, ''], p.moves.map((q) => el('tr', {}, el('td', {}, mark(q)), el('td', {}, q.from), el('td', {}, q.to), el('td', { className: 'n' }, String(q.n)), el('td', { className: 'wrap' + (q.issued ? ' is-hard' : '') }, q.issued ? tr('send.moves.issued') : ''))), { data: { sendMoves: '' } }));
    if (p.others.length) out.push(line('send.t.others', {}, { hard: true, more: p.others.map((q) => q.from + ' → ' + q.to).join(', ') }));
    out.push(line('send.t.issue', { n: p.issue.length }, { more: sheets(p.issue), data: 'sendIssue' })); if (p.same) out.push(line('send.t.same', { n: p.same })); if (p.again.length) out.push(line('send.t.again', { n: p.again.length }, { more: short(p.again.map((x) => x.number)), data: 'sendAgain' }));
    out.push(line('send.t.nc', { n: p.nc }, { more: p.ncNotes, hard: !!p.ncNotes }));
    if (p.joints.length) out.push(line('send.t.joints', { n: p.joints.length }, { more: short(p.joints.map((q) => q.went.join('+') + ' – ' + q.stay.join('+')), 12) + '. ' + tr('send.t.joints.text'), data: 'sendJoints' })); if (p.notes.length) out.push(line('send.t.notes', {}, { more: short(p.notes) }));
    if (p.bare.length) out.push(line('send.t.bare', {}, { hard: true, more: short(p.bare) })); if (p.hard.length) out.push(line('send.t.hard', { n: p.hard.length }, { hard: true, data: 'sendHard' }), el('ul', { className: 'dc-note' }, ...p.hard.slice(0, 12).map((s) => el('li', {}, s)), ...(p.hard.length > 12 ? [el('li', {}, '… ' + (p.hard.length - 12))] : [])));
    out.push(el('p', { className: 'dc-note' }, tr('send.t.size', { kb: Math.max(1, Math.round(p.chars / 1000)) }) + (p.near ? ' ' + tr('send.t.near', { n: p.near }) : ''))); if (needsYes(p)) out.push(check(tr('send.seen'), false, (on) => { v.seen = on; ready(); }, { data: { sendSeen: '' } })); return out;
  }
  /** Everything in one edit; in a live session too narrow for that, the sheets first and the sending, which freezes, last. → '' or why not */
  async function write(m, p, v) {
    const ver = m.version, label = tr('send.undo', { send: saySending({ ...p.rec, name: '' }) }); let pack = null, said = '';
    storePlan(m, p); if (v.version) { const s = { ...p.after, sendings: [...(p.after.sendings || []).filter((x) => x.id !== p.rec.id), p.rec] }; pack = await packVersion(s); } if (ST.model !== m || m.version !== ver) return tr('send.moved');
    const parts = m.editRoom ? batchesOf(p.issues, p.copies, m.editRoom, p.pictures) : []; if (parts.length > 1) for (const some of parts) if (!h.edit(tr('issue.undo'), (tx) => { tx.addIssues(some); if (some === parts[0]) tx.keepMarks(p.kept); return true; })) return tr('send.err.half');
    const keep = (tx) => { try { addVersion(tx, { name: saySending(p.rec), note: p.rec.note || '', by: p.rec.by || '', date: p.rec.at, issue: true, n: { members: m.state.members.length, conns: m.state.connections.length, kg: ST.built.parts.reduce((s, q) => s + q.weight, 0) } }, pack, m.refFiles); } catch (e) { said = tr('send.no-version', { why: e.message }); } };
    if (!h.edit(label, (tx) => { putPlan(tx, p, parts.length <= 1); if (pack) keep(tx); return true; })) return tr('send.err.refused'); print(tr('send.done', { send: saySending(p.rec), n: p.pieces, sheets: p.rec.sheets.length }) + (said ? ' ' + said : '')); return '';
  }

  // ---- its files ----
  async function give(x, b, what) {
    if (busy) return; if (!b.asm.length && what !== 'lists') { print(tr('send.t.empty')); return; } busy = true;
    try {
      const stem = h.safeName() + ' ' + saySending({ ...x, rev: b.rev, past: b === x ? x.past : b.rev ? [1] : [], name: '' }), m = ST.model;
      if (what === 'pdf') {
        const sheets = []; let lost = 0; for (const s of b.sheets) { const text = m.issueCopies.get(s.copy), q = text && await readCopy(text, (g) => m.issueCopies.get(g)); if (q) sheets.push({ ...q, rev: s.rev }); else lost++; } if (!sheets.length) { print(tr('send.no-copies')); return; }
        const { bytes, missing } = await toPdf(sheets, { title: stem }); if (await h.download(stem + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(tr('send.gave.pdf', { n: sheets.length }) + (lost ? ' ' + tr('issued.left', { n: lost }) : '') + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '')); return;
      }
      const text = m.refFiles.get(b.file); if (!text) { print(tr('send.no-parcel')); return; } const f = (await openParcel(text))[what]; if (!f) { print(tr('app.export.nc.none2')); return; }
      if (await h.download(f.name, new Blob([f.bytes], { type: what === 'nc' ? 'application/zip' : XLSX }))) print(tr('send.gave', { file: f.name }));
    } catch (e) { print(e.message || String(e)); } finally { busy = false; }
  }
  const fileButtons = (x, b) => [['lists', 'send.b.lists'], ['nc', 'send.b.nc'], ['pdf', 'send.b.pdf']].map(([k, l]) => btn(tr(l), () => void give(x, b, k), { data: { sendGive: k }, title: k === 'pdf' ? tr('send.b.pdf.hint') : tr('send.b.same') }));

  // ---- a revision, and calling off ----
  const same = (x) => changesOf(S(), x, h.now()), names = (l) => { const n = new Map(); for (const q of l) n.set(q, (n.get(q) || 0) + 1); return [...n].map(([m, k]) => m + (k > 1 ? ' ×' + k : '')).join(', '); };
  const doneText = (x, ids = null) => doneOf(S(), h.now().prog, ids ? { asm: [{ ids }] } : x).map((q) => stageName(q.stage) + ' ' + q.n).join(', ');
  function revTable(x) {
    const d = same(x), rows = [['send.d.changed', d.changed.map((q) => q.m + ' → ' + (q.part && q.now === q.m ? q.m + ' (' + q.part + ')' : q.now)), d.changed], ['send.d.gone', d.gone.map((q) => q.m), d.gone], ['send.d.added', d.added.map((q) => q.m), d.added]].filter((r) => r[1].length);
    return rows.length ? [table(['', tr('prod.col.mark'), { n: tr('prod.col.qty') }, tr('send.d.done')], rows.map(([k, l, q]) => el('tr', {}, el('td', {}, tr(k)), el('td', { className: 'wrap' }, names(l)), el('td', { className: 'n' }, String(l.length)), el('td', { className: 'wrap' }, doneText(x, q.map((y) => y.id)) || '–'))), { data: { sendDiff: '' } })] : [el('p', { className: 'dc-note', dataset: { sendSame: '' } }, tr('send.d.none'))];
  }
  function reopen(x) {
    const mine = new Set(idsOf(x)), some = h.picked().filter((p) => mine.has(p.id)), v = { how: some.length ? 'picked' : 'all', why: '', version: true }, had = doneText(x), why = input('', (w) => { v.why = w; }, { max: 300, data: { sendRevWhy: '' } });
    h.dialog(tr('send.rev.open.title', { send: saySending(x) }), [el('p', {}, tr('send.rev.open.text')), field(tr('send.rev.which'), select([['all', tr('send.rev.all', { n: mine.size })], ['picked', tr('prod.f.picked', { n: some.length })]], v.how, (w) => { v.how = w; }, { data: { sendRevHow: '' } })), field(tr('send.f.why'), why), ...(had ? [el('p', { className: 'dc-note is-hard' }, tr('send.rev.had', { list: had }))] : []), check(tr('send.rev.version'), true, (on) => { v.version = on; })], tr('send.rev.open.yes'), () => {
      v.why = why.value; if (!v.why.trim()) return tr('send.err.why'); const ids = v.how === 'all' ? [...mine] : some.map((p) => p.id); if (!ids.length && mine.size) return tr('send.err.pick-of');
      void (async () => { const m = ST.model, ver = m.version, pack = v.version ? await packVersion(m.state) : null; if (ST.model !== m || m.version !== ver) { print(tr('send.moved')); return; } let said = '';
        if (h.edit(tr('send.undo.open', { send: saySending({ ...x, name: '' }) }), (tx) => { putSendings(tx, openRevision(S(), x.id, { ids, at: localDay(), by: h.who(), why: v.why })); if (pack) try { addVersion(tx, { name: tr('send.rev.version.name', { send: saySending({ ...x, name: '' }) }), note: v.why, by: h.who(), date: localDay(), issue: true, n: { members: m.state.members.length, conns: m.state.connections.length, kg: ST.built.parts.reduce((s, q) => s + q.weight, 0) } }, pack, m.refFiles); } catch (e) { said = ' ' + tr('send.no-version', { why: e.message }); } return true; })) print(tr('send.rev.opened', { n: ids.length, send: saySending(x) }) + said); h.again(); })(); return ''; }, why);
  }
  /** What is picked goes into the revision that is open: pieces of the sending may change too, and those that were not sent are added. */
  function add(x) {
    const own = new Set(idsOf(x)), on = new Set([...x.open.ids, ...x.open.add]), other = new Set(live(S()).flatMap((q) => (q === x ? [] : [...idsOf(q), ...(q.open?.add || [])]))), l = h.picked().map((p) => p.id).filter((id) => !on.has(id) && !other.has(id)), ids = l.filter((id) => own.has(id)), more = l.filter((id) => !own.has(id)); if (!l.length) { print(tr('send.err.add')); return; }
    const had = ids.length ? doneText(x, ids) : ''; if (put(tr('send.undo.add'), () => openRevision(S(), x.id, { ids, add: more, at: x.open.at, why: x.open.why }))) print([ids.length ? tr('send.rev.opened', { n: ids.length, send: saySending(x) }) : '', more.length ? tr('send.rev.added', { n: more.length }) : '', had ? tr('send.rev.had', { list: had }) : ''].filter(Boolean).join(' '));
  }
  function close(x) { const d = same(x); if (!d.same) { print(tr('send.rev.not-same', { list: names([...d.changed, ...d.gone, ...d.added].map((q) => q.m)) })); return; } if (put(tr('send.undo.close', { send: saySending({ ...x, name: '' }) }), () => closeRevision(S(), x.id))) print(tr('send.rev.closed')); }
  function callOff(x) {
    const had = doneText(x); if (had) { print(tr('send.void.done', { list: had })); return; } const why = input('', () => {}, { max: 300, data: { sendVoidWhy: '' } });
    h.dialog(tr('send.void.title', { send: saySending(x) }), [el('p', {}, tr('send.void.text')), field(tr('send.f.why'), why)], tr('send.void.yes'), () => { if (!why.value.trim()) return tr('send.err.why'); if (put(tr('send.undo.void', { send: saySending({ ...x, name: '' }) }), () => voidSending(S(), x.id, { at: localDay(), by: h.who(), why: why.value }))) print(tr('send.void.did', { send: saySending(x) })); return ''; }, why);
  }

  const voids = (x) => btn(tr('send.void') + '…', () => callOff(one(x.id)), { data: { sendVoid: '' } });

  // ---- the view ----
  const state = (x) => (x.void ? tr('send.st.void') : x.bad ? tr('send.st.bad') : x.open ? tr('send.st.open') : x.past?.length ? tr('send.st.rev', { rev: x.rev }) : tr('send.st.sent'));
  function detail(x, n) {
    const ids = idsOf(x).filter((id) => n.by.has(id)), files = (b, title) => el('div', { className: 'dc-prod-form' }, el('span', { className: 'dc-note' }, title), ...fileButtons(x, b)), marks = (l) => l.map((r) => r.m + ' ×' + r.ids.length).join(', ');
    return el('section', { className: 'dc-prod-one', dataset: { sendOne: x.id }, 'aria-label': saySending(x) }, el('div', { className: 'dc-rep-head' }, el('h3', {}, saySending(x)), btn(tr('prod.show'), () => h.find(ids.map((id) => n.by.get(id))), { link: true, data: { sendShow: '' } })),
      el('p', { className: 'dc-note' }, [x.at, x.by, x.note].filter(Boolean).join(' · ')), ...(x.bad ? [el('p', { className: 'dc-note is-hard' }, tr('send.bad.text'))] : []), ...(x.void ? [el('p', { className: 'dc-note is-hard' }, tr('send.void.said', { date: x.void.at, by: x.void.by || '–', why: x.void.why }))] : []), files(x, tr('send.files')),
      table([tr('prod.col.mark'), tr('prod.col.what'), { n: tr('prod.col.qty') }], x.asm.map((r) => el('tr', {}, el('td', {}, btn(r.m, () => h.find(r.ids.map((id) => n.by.get(id)).filter(Boolean)), { link: true })), el('td', {}, n.by.get(r.ids.find((id) => n.by.has(id)))?.name || ''), el('td', { className: 'n' }, String(r.ids.length)))), { data: { sendMarks: '' } }), el('p', { className: 'dc-note' }, el('strong', {}, tr('send.parts-of')), ' ', marks(x.part)), el('p', { className: 'dc-note' }, el('strong', {}, tr('send.sheets-of')), ' ', x.sheets.map((s) => s.no + ' ' + s.rev).join(', ')),
      ...(x.open ? [el('h3', { className: 'dc-prod-h is-hard' }, tr('send.rev.is', { date: x.open.at, by: x.open.by || '–', why: x.open.why })), ...revTable(x), el('div', { className: 'dc-prod-form' }, btn(tr('send.rev.send', { rev: nextOf(x) }) + '…', () => start(null, one(x.id)), { main: true, data: { sendRevGo: '' } }), btn(tr('send.rev.add'), () => add(x), { data: { sendRevAdd: '' }, title: tr('send.rev.add.hint') }), btn(tr('send.rev.close'), () => close(x), { data: { sendRevClose: '' } }), voids(x))]
        : x.void ? [] : [el('div', { className: 'dc-prod-form' }, btn(tr('send.rev.open') + '…', () => reopen(one(x.id)), { data: { sendRevOpen: '' } }), voids(x))]),
      ...(x.past?.length ? [el('h3', { className: 'dc-prod-h' }, tr('send.past')), table([tr('send.past.rev'), tr('prod.col.date'), tr('prod.col.mark'), tr('send.past.why'), ''], [...x.past].reverse().map((b) => el('tr', {}, el('td', {}, b.rev || 'A'), el('td', {}, b.at), el('td', { className: 'wrap' }, marks(b.asm)), el('td', { className: 'wrap' }, b.why || ''), el('td', { className: 'wrap' }, ...fileButtons(x, b).flatMap((q) => [q, ' '])))), { data: { sendPast: '' } })] : []), el('p', { className: 'dc-note' }, tr('send.size', { kb: Math.max(1, Math.round(sendingSize(x, ST.model.refFiles, ST.model.issueCopies) / 1000)) })));
  }
  function panel() {
    const n = h.now(), l = all(), held = frozenIds(S()).asm, out = [el('div', { className: 'dc-rep-head' }, btn(tr('send.button'), () => start(), { main: true, data: { sendStart: '' } }), help(), ...(l.length ? [check(tr('send.paint'), h.painting() === 'sent', (on) => h.paintBy(on ? 'sent' : ''), { data: { sendPaint: '' } })] : []))]; if (!one(at)) at = '';
    if (!l.length) { out.push(el('p', { className: 'dc-note', dataset: { sendEmpty: '' } }, tr('send.empty'))); return out; } const left = n.pieces.filter((p) => !live(S()).some((x) => idsOf(x).includes(p.id))).length; out.push(el('p', { className: 'dc-note', dataset: { sendSum: '' } }, tr('send.sum', { n: held.size, left })));
    out.push(table(['#', tr('send.f.name'), tr('prod.col.date'), tr('prod.col.by'), { n: tr('send.col.pieces') }, { n: tr('prod.li.total') }, tr('send.col.state')], l.map((x) => { const q = idsOf(x); return el('tr', { className: (at === x.id ? 'is-on' : '') + (x.void ? ' is-off' : '') }, el('td', {}, btn(tr('send.name', { n: x.no }), () => { at = at === x.id ? '' : x.id; h.again(); }, { link: true, on: at === x.id, data: { sendOpen: x.id } })), el('td', { className: 'wrap' }, x.name), el('td', {}, x.at), el('td', {}, x.by || ''), el('td', { className: 'n' }, String(q.length)), el('td', { className: 'n' }, h.kg(x.kg || kgOf(n, q))), el('td', { className: x.open || x.bad ? 'is-hard' : '' }, state(x))); }), { data: { sendList: '' } })); if (at) out.push(detail(one(at), n)); return out;
  }
  const colorOf = (x) => COLORS[(x.no - 1) % COLORS.length];
  return { panel, start, opened() { at = ''; busy = false; }, colors: () => new Map(live(S()).flatMap((x) => idsOf(x).map((id) => [id, colorOf(x)]))), legend: () => live(S()).map((x) => ({ color: colorOf(x), name: saySending(x) + (x.open ? ' · ' + tr('send.st.open') : ''), n: idsOf(x).length })) };
}
