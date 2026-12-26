/* SPDX-License-Identifier: Apache-2.0 */
/**
 * asks-ui.js — in a window that works on the shop's server (central.js): a change that somebody's reservation stopped is asked to its owner, and what others ask is answered. A line over the status bar says it when it happens,
 * without covering the drawing or taking the keyboard; the list is in the window of the server. The server decides (server/requests.mjs). Loaded with central-ui.js.
 *
 *   mountAsks(app, C, { root, print, open, shut })      open(), shut(): the window of the server
 *   C.askSeen()   the list was looked at
 *   C.askRows() → the requests, for the window of the server      C.askDo() → what to do with the changes that were put back      C.askCount() → ' · 2 to answer' for its button
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { openDialog } from './notes-dialogs.js';
import { targets, makes, follows, NOTE, WHY, reason } from './reserve-ask.js';
import { thing } from './central-words.js';
import { until, say } from './reserve-words.js';
import { saysAsk, saysWhole, doesLines, didLines, stateText, staleText, newsText, REASONS, askErr, badLines, oldText, more } from './asks-words.js';

const KIND = { members: 'member', footings: 'footing', stairs: 'stair', 'rc/elements': 'rc' }, BURST = 3000;
const mayYes = (q) => q.need.some((d) => d.may?.in);   // he has not answered yet
let serial = 0;

export function mountAsks(app, C, { root, print, open, shut }) {
  const base = '/api/p/' + C.project + '/asks', run = async (path, body) => (await C.post(base + path, body)).json(), now = () => C.serverNow(), told = new Set(); let burst = [];
  const btn = (label, onclick, key, main = false, more = {}) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { askDo: key }, onclick, ...more }, label);
  const online = () => C.status === 'on', field = (id, label, i) => { i.id = id + ++serial; return el('p', {}, el('label', { for: i.id }, label), i); }, lines = (title, l, key) => (l.length ? [el('h3', {}, title), el('ul', { className: 'dc-central-list', dataset: { ask: key } }, ...l.map((s) => el('li', {}, s)))] : []);

  // ---- the line over the status bar ----
  const foot = root.querySelector('.dc-status'), text = el('span', { role: 'status', 'aria-live': 'polite' }), does = el('span', { className: 'dc-central-do' }), bar = el('div', { className: 'dc-ask-bar', hidden: true, dataset: { askBar: '' } }, text, does); foot?.prepend(bar);
  const hide = () => { bar.hidden = true; text.textContent = ''; does.replaceChildren(); }, tell = (s, ...b) => { text.textContent = s; does.replaceChildren(...b, btn(t('note.close'), hide, 'hide')); bar.dataset.askBar = ''; bar.hidden = false; };
  C.onAsk = (x) => {
    if (x) {   // a change was put back: with the ones just before it, or made on the same places, it is one thing to ask
      const same = (a, b) => { const l = new Set(targets(a.ask.ops)); return targets(b.ask.ops).some((k) => l.has(k)) || follows(b.ask.ops, makes(a.ask.ops)); }; burst = [...burst.filter((b) => C.refused.includes(b) && (x.at - b.at < BURST || same(b, x))), x];
      const by = x.ask.by || t('central.someone'), set = burst; return tell(say('reserve.req.bar' + (x.ask.near ? '.near' : ''), { by, piece: x.ask.what && typeof x.ask.what === 'object' ? thing(x.ask.what) : '—', until: until(x.ask.until, now()) }), btn(t('reserve.req.ask.of', { by }), () => void ask(set), 'ask', true, { disabled: !online() }));
    }
    const fresh = [...C.asks.to, ...C.asks.mine].filter((q) => q.news && !told.has(q.id + q.state + q.rev)), whole = C.asks.whole.filter((w) => !told.has('w' + w.id + w.u + w.at)); if (!fresh.length && !whole.length) { if (bar.dataset.askBar === 'news' && !C.asks.to.length && !C.asks.mine.some((q) => q.news)) hide(); return; }
    for (const q of fresh) told.add(q.id + q.state + q.rev); for (const w of whole) told.add('w' + w.id + w.u + w.at); const n = fresh.length + whole.length, s = fresh.length ? newsText(fresh[0]) : saysWhole(whole[0]);
    const q = fresh[0]; tell(n > 1 ? t('reserve.req.news.many', { n, first: s }) : s, n > 1 || !q ? btn(t('reserve.req.see'), () => { hide(); open(); }, 'see', true) : q.mine ? (q.state === 'free' ? btn(t('reserve.req.go'), () => void go(q), 'go', true) : btn(t('reserve.req.read'), () => void read(q), 'read')) : q.state === 'wait' ? btn(t('reserve.req.answer'), () => answer(q), 'answer', true) : btn(t('reserve.req.read'), () => void read(q), 'read')); bar.dataset.askBar = 'news';
  };
  const read = async (q) => { hide(); try { await run('/seen', { ids: [q.id] }); } catch { /* it is said again when he comes in */ } };

  C.on(() => { for (const b of does.querySelectorAll('[data-ask-do="ask"], [data-ask-do="go"]')) b.disabled = !online(); });

  // ---- asking ----
  async function ask(entries) {
    entries = entries.filter((x) => C.refused.includes(x) && x.ask); if (!entries.length) return; const sets = entries.map((x) => x.ask.ops); let r; try { r = await run('/look', { sets }); } catch (e) { return print(askErr(e)); }
    // what was not asked for stays in his list, with its reason; what there was no time for can be asked for again
    const done = (left) => { const no = new Map((left || []).map((b) => [entries[b.i], b.code])); for (const [x, code] of no) if (x && code !== 'late') delete x.ask; C.refused = C.refused.filter((x) => !entries.includes(x) || no.has(x)); hide(); C.onAsk(null); }, bad = r.bad?.length ? lines(t('reserve.req.bad'), badLines(r.bad), 'bad') : [],
      by = r.to.map((x) => x.by || t('central.someone')).join(', '), label = entries.at(-1).label || '';
    if (!r.asks && !r.free) { openDialog(root, { title: t('reserve.req.ask.title'), body: [el('p', {}, t('central.err.ask-fit')), ...bad], buttons: [[null, t('note.close'), true]] }); return; }
    const note = el('textarea', { className: 'dc-input', rows: 2, maxLength: NOTE }), send = async () => {
      try { const q = await run('', { sets, label, note: note.value }); d.close(true); done(q.bad); if (q.free) for (const id of q.made) { const x = C.asks.mine.find((m) => m.id === id); if (!x || x.state === 'free') await go({ id }); } if (q.to.length) print([t('reserve.req.done', { by: q.to.join(', ') }), oldText(q.old), q.bad.length ? t('reserve.req.done.not', { n: q.bad.length }) : ''].filter(Boolean).join(' ')); }
      catch (e) { d.tell(askErr(e)); }
    };
    const d = openDialog(root, { title: r.asks ? t('reserve.req.ask.of', { by }).replace(/…$/, '') : t('reserve.req.ask.title'), body: [r.asks ? el('p', {}, r.to.map((x) => say('reserve.req.has', { by: x.by || t('central.someone'), n: x.n, until: until(x.until, now()) })).join(' ')) : el('p', {}, t('reserve.req.free.now')), ...lines(t('reserve.req.what'), didLines(r), 'did'), ...lines(t('reserve.req.does.title'), r.to.flatMap((x) => doesLines(x.on, x.onN)), 'does'), ...bad, oldText(r.old) ? el('p', { className: 'dc-note', dataset: { askOld: r.old } }, oldText(r.old)) : null,
      ...(r.asks ? [el('p', { className: 'dc-note' }, t('reserve.req.ask.text')), field('dc-ask-note', t('reserve.req.note'), note)] : [])], buttons: [[null, t('app.ask.cancel')], [send, t(r.asks ? 'reserve.req.do' : 'reserve.req.go'), true]] });
    d.dlg.dataset.askNew = ''; if (r.asks) note.focus();
  }
  async function go(q) { try { const r = await run('/' + q.id + '/go', {}); hide(); print(r.state === 'in' ? t('reserve.req.is.self') : t('reserve.req.is.stale', { why: staleText(r) })); if (r.state === 'in') void read(q); } catch (e) { print(askErr(e)); } }
  const drop = async (q) => { try { await run('/' + q.id + '/drop', {}); } catch (e) { print(askErr(e)); } };

  // ---- answering ----
  function look(keys) {   // near enough to see them, and what is round them
    const st = app.model.state, pts = keys.flatMap((k) => { const i = k.indexOf('/#'), id = k.slice(i + 2), x = k.startsWith('members/') ? st.members.find((m) => m.id === id) : k.startsWith('footings/') ? st.footings.find((f) => f.id === id) : null; return !x ? [] : Array.isArray(x.start) ? [x.start, x.end] : [[x.x || 0, x.y || 0, x.top || 0]]; }); if (!pts.length) return;
    const a = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), b = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i]))); app.view?.focusPoint(a.map((v, i) => (v + b[i]) / 2), Math.max(2500, 1.3 * Math.hypot(...a.map((v, i) => b[i] - v))));
  }
  /** Picks the pieces in the view; the window over it closes. */
  function show(keys, d = null) { d?.close(null); shut(); const refs = keys.map((k) => { const i = k.indexOf('/#'), kind = KIND[k.slice(0, i)]; return kind ? { kind, id: k.slice(i + 2) } : null; }).filter(Boolean); app.setSelection(refs); look(keys); print(t('reserve.req.shown', { n: refs.length })); }
  /** The reason of a no: the usual ones to pick, and his own words. */
  function no(q, send) {
    const why = el('textarea', { className: 'dc-input', rows: 3, maxLength: WHY[1] }), d = openDialog(root, { title: t('reserve.req.no').replace(/…$/, ''), body: [el('p', {}, t('reserve.req.why.text', { by: q.by || t('central.someone') })), el('p', { className: 'dc-central-do' }, ...REASONS().map((s, i) => btn(s, () => { why.value = s; why.focus(); }, 'why-' + i))), field('dc-ask-why', t('reserve.req.why.label'), why)],
      buttons: [[null, t('app.ask.cancel')], [async () => { if (!reason(why.value)) { d.tell(t('central.err.ask-why')); why.focus(); return; } try { await send(why.value); d.close(true); print(t('reserve.req.no.done', { by: q.by || t('central.someone') })); } catch (e) { d.tell(askErr(e)); } }, t('reserve.req.why.send'), true]] }); d.dlg.dataset.askNo = ''; why.focus(); return d.done;
  }
  function answer(q) {
    const d0 = q.need.find((x) => x.may?.in && x.own) || q.need.find((x) => x.may?.in) || q.need.find((x) => x.may); if (!d0) return; hide(); if (q.news) void run('/seen', { ids: [q.id] }).catch(() => {});
    const send = (how, why = '') => run('/' + q.id + '/answer', { how, rev: q.rev, print: d0.print, why }), n = q.need.filter((x) => !x.yes && x !== d0).length, told = el('div', {}), tell2 = (x, on) => told.replaceChildren(...lines(t('reserve.req.what.of', { by: q.by || t('central.someone') }), didLines(x), 'did'), ...lines(t('reserve.req.does.title'), doesLines(on.on, on.onN), 'does'), ...(x === q && more({ ...q, need: [d0] }) ? [el('p', { className: 'dc-central-do' }, btn(t('reserve.req.all'), () => void all(), 'all'))] : []));
    const all = async () => { try { const x = await run('/' + q.id + '/all', {}), on = x.need.find((y) => y.own === d0.own && y.by === d0.by); if (x.same && on) tell2(x, on); else d.tell(t('central.err.ask-again')); } catch (e) { d.tell(askErr(e)); } }; tell2(q, d0);
    const yes = async (how) => { try { const r = await send(how); d.close(true); print(r.state === 'in' ? t('reserve.req.in.done', { by: q.by }) : r.state === 'stale' ? t('reserve.req.is.stale', { why: staleText(r) }) : t('reserve.req.in.wait', { by: (r.by || []).join(', ') })); } catch (e) { d.tell(askErr(e)); if (e.code === 'ask-again') setTimeout(() => { const x = C.asks.to.find((y) => y.id === q.id); if (x && d.dlg.open) { d.close(null); answer(x); print(askErr(e)); } }, 600); } };
    const d = openDialog(root, { title: t('reserve.req.title.one', { by: q.by || t('central.someone') }), body: [el('p', {}, saysAsk(q)), q.note ? el('blockquote', { className: 'dc-ask-note' }, q.note) : null, told, d0.yes ? el('p', { className: 'dc-note' }, t('reserve.req.gave')) : null, d0.may.free ? el('p', { className: 'dc-note' }, t('reserve.req.free.text', { n: d0.free })) : null, n ? el('p', { className: 'dc-note' }, t('reserve.req.others', { n })) : null],
      buttons: [[() => show(d0.keys, d), t('reserve.req.show')], [() => void no(q, (why) => send('no', why)).then((v) => { if (v) d.close(true); }), t('reserve.req.no')], ...(d0.may.free ? [[() => void yes('free'), t('reserve.req.free', { n: d0.free })]] : []), ...(d0.may.in ? [[() => void yes('in'), t('reserve.req.in'), true]] : [])] });
    d.dlg.dataset.askAnswer = '';
  }
  const whole = async (w, how, why = '') => { try { await run('/whole/' + w.id + '/' + w.u, { how, why }); if (how !== 'no') print(t(how === 'in' ? 'reserve.req.is.in.whole' : 'reserve.req.freed', { by: t('reserve.you') })); } catch (e) { if (how === 'no') throw e; print(askErr(e)); } };

  // ---- the list ----
  const row = (key, main, more, ...b) => el('li', { dataset: { askRow: key } }, el('p', {}, main), ...more.filter(Boolean).map((s) => el('p', { className: 'dc-note' }, s)), online() ? el('p', { className: 'dc-central-do' }, ...b) : null);
  C.askRows = () => {
    const { to, mine, whole: W } = C.asks, open_ = to.filter((q) => q.state === 'wait'), wait = open_.filter(mayYes), gave = open_.filter((q) => !mayYes(q)), over = to.filter((q) => q.state !== 'wait'), out = []; if (!to.length && !mine.length && !W.length) return []; out.push(el('h3', {}, t('reserve.req')));
    if (wait.length || W.length) out.push(el('h4', {}, t('reserve.req.to', { n: wait.length + W.length })), el('ul', { className: 'dc-ask-list', tabIndex: 0, dataset: { askTo: '' } }, ...wait.map((q) => row(q.id, saysAsk(q), [q.note && '“' + q.note + '”'], btn(t('reserve.req.answer'), () => answer(q), 'answer', true), btn(t('reserve.req.show'), () => show(q.need.filter((d) => d.may).flatMap((d) => d.keys)), 'show'))),
      ...W.map((w) => row(w.id, saysWhole(w), [w.note && '“' + w.note + '”'], w.may.in ? btn(t('reserve.req.in.whole', { by: w.by }), () => void whole(w, 'in'), 'in', true) : null, w.may.free ? btn(t('reserve.req.free', { n: w.n }), () => void whole(w, 'free'), 'free') : null, btn(t('reserve.req.no'), () => void no(w, (why) => whole(w, 'no', why)), 'no'), btn(t('reserve.req.show'), () => show(w.keys), 'show')))));
    if (gave.length) out.push(el('ul', { className: 'dc-ask-list', tabIndex: 0, dataset: { askGave: '' } }, ...gave.map((q) => row(q.id, saysAsk(q), [t('reserve.req.gave'), stateText(q, now())], btn(t('reserve.req.see.one'), () => answer(q), 'gave')))));
    if (over.length) out.push(el('ul', { className: 'dc-ask-list', tabIndex: 0 }, ...over.map((q) => row(q.id, newsText(q), [], btn(t('reserve.req.away'), () => void drop(q), 'away')))));
    if (mine.length) out.push(el('h4', {}, t('reserve.req.mine', { n: mine.length })), el('ul', { className: 'dc-ask-list', tabIndex: 0, dataset: { askMine: '' } }, ...mine.map((q) => row(q.id, didLines(q).join('; ') || q.label, [stateText(q, now()), q.note && '“' + q.note + '”'], q.state === 'free' ? btn(t('reserve.req.go'), () => void go(q), 'go', true) : null, ['wait', 'free'].includes(q.state) ? btn(t('reserve.req.withdraw'), () => void drop(q), 'withdraw') : btn(t('reserve.req.away'), () => void drop(q), 'away')))));
    return out;
  };
  /** The changes that a reservation stopped and that were not asked for yet: one button for each owner. */
  C.askDo = () => { const by = new Map(); for (const x of C.refused) if (x.ask) (by.get(x.ask.by) || by.set(x.ask.by, []).get(x.ask.by)).unshift(x); return by.size && online() ? [el('p', { className: 'dc-central-do' }, ...[...by].slice(0, 10).map(([who, l]) => btn(t('reserve.req.ask.all', { by: who || t('central.someone'), n: l.length }), () => void ask(l), 'ask-all', true)))] : []; };
  /** What the list has shown is no news any more. */
  C.askSeen = () => { const ids = [...C.asks.to, ...C.asks.mine].filter((q) => q.news && q.state !== 'wait' && q.state !== 'free').map((q) => q.id); if (ids.length && online()) void run('/seen', { ids }).catch(() => {}); };
  C.askCount = () => { const n = C.asks.to.filter((q) => q.state === 'wait' && mayYes(q)).length + C.asks.whole.length, m = C.asks.mine.filter((q) => q.news && q.state !== 'wait').length; return (n ? ' · ' + t('reserve.req.count', { n }) : '') + (m ? ' · ' + t('reserve.req.count.mine', { n: m }) : ''); };
}
