/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plan-view.js — what a plan would do to a project, before anybody says yes (server/web/): what goes in, the questions, what cannot be done. The same for a copy that is brought back and for changes that are
 * taken back (`undo`), with the words of each.
 *
 *   const V = planView(box, project, { undo })      V.show(plan)   as the server gave it      V.plan      await V.join(say) → what was done, or false: shown again or said why not
 *   did(d), didList(list, n)      what an edit did, in the reader's language
 */
import { el, put, t, has, api, tell, when, field } from './parts.js';
import { NOTE } from '/assets/apps/detailcraft/dev/reserve-ask.js';
import { thing, FIELD, plainly, sayBars, value, whyMore, did, fieldsText as fields } from '/assets/apps/detailcraft/dev/central-words.js';
import { clashList } from './clashes.js';

export { did };
export const didList = (l, n, say = did) => [...l.map((d) => el('div', {}, say(d))), n > l.length ? el('div', { className: 'note' }, t('central.did.more', { n: n - l.length })) : null];
const NAMES = new Map();   // the names the shop gave its stages
/** Stages of the shop, and what an entry of its log says. */
const stages = (s) => { let l; try { l = JSON.parse(s); } catch { return s + '…'; } return Array.isArray(l) && l.length ? l.map((x) => NAMES.get(x) || (has('prod.stage.' + x) ? t('prod.stage.' + x) : x)).join(', ') + '.' : t('cmp.made.nothing') + '.'; };
const saidOf = (s) => { let e; try { e = JSON.parse(s); } catch { return s + '…'; } return t('cmp.made.k.' + e.k, { stages: stages(JSON.stringify(e.st)).replace(/\.$/, '') }) + '.'; };
const why = (r) => whyMore({ ...r, what: r.piece }, thing(r.what)) || t(has('central.why.' + r.code) ? 'central.why.' + r.code : 'central.why.invalid', { what: thing(r.what), by: r.by || t('central.someone'), piece: r.piece || '', phase: r.phase || 0, kind: t(has('central.kind.' + r.kind) ? 'central.kind.' + r.kind : 'central.kind.base'), right: t('central.right.' + (r.right || 'detail')) });

/** The same of changes that are taken back: nothing was sent and put back, it just stays. */
const whyNot = (r) => whyMore({ ...r, what: r.piece }, thing(r.what), 'central.undo.why') || t(has('central.undo.why.' + r.code) ? 'central.undo.why.' + r.code : 'central.undo.why.invalid', { what: thing(r.what), piece: r.needs ? thing(r.needs) : '', phase: r.phase || 0, kind: t(has('central.kind.' + r.kind) ? 'central.kind.' + r.kind : 'central.kind.base'), right: t('central.right.' + (r.right || 'detail')) });

export function planView(box, project, { undo = false } = {}) {
  const base = 'p/' + project, word = (k, v) => t(undo && has('central.undo.' + k) ? 'central.undo.' + k : 'central.join.' + k, v); let plan = null, timer = 0, asked = 0;
  const left = (o) => t(o.d ? 'central.join.truck.on.day' : 'central.join.truck.on', { load: o.load, date: o.d }), changed = (c) => t('central.join.changed') + (c.did?.length ? ': ' + fields(c.did, c.what.list) : ''), its = (c) => thing(c.was) + (c.did?.length ? ' — ' + fields(c.did, c.what.list) : '');
  const inWords = (s, f) => { let v; try { v = JSON.parse(s); } catch { /* cut short */ } return typeof v === 'string' ? plainly(v, f) : sayBars(f, v) || value(s); };
  /** What each side says of it, and what it is. */
  const gone = (c) => t(/^(grids|levels|profiles)/.test(c.what.list) ? 'central.join.deleted.name' : 'central.join.deleted');
  const said = (c) => (c.why === 'lacks' ? [t('central.join.lacks.theirs'), t('central.join.lacks.mine', { list: c.list.map(did).join('; ') + (c.what.n > c.list.length ? ' …' : '') })] : c.why === 'status' ? [stages(c.theirs) + ' ' + t('central.join.status.theirs'), saidOf(c.mine) + ' ' + t('central.join.status.mine')] : c.why === 'both' ? [inWords(c.theirs, c.field), inWords(c.mine, c.field)] : c.why === 'truck' ? [left(c.theirs), left(c.mine)] : c.why === 'gone' ? [gone(c), changed(c)] : c.why === 'changed' ? [changed(c), t('central.join.deleted')] : [thing(c.what), its(c)]);
  const stays = (c) => t('central.undo.stays') + (c.did?.length ? ': ' + fields(c.did, c.what.list) : '');
  const saidBack = (c) => (c.why === 'both' ? [inWords(c.theirs, c.field), inWords(c.mine, c.field)] : c.why === 'gone' ? [gone(c), t('central.undo.is.again')] : c.why === 'changed' || c.why === 'worked' ? [stays(c), t('central.undo.goes')] : c.why === 'used' ? [t('central.undo.stays'), t(c.can.includes('mine') ? 'central.undo.goes.with' : 'central.undo.goes.not')] : c.why === 'names' ? [stays(c), t('central.undo.before')] : c.why === 'end' || c.why === 'place' ? [t('central.undo.out'), t('central.undo.instead')] : c.why === 'list' ? [t(c.gone ? 'central.join.deleted' : 'central.undo.stays'), t(c.del ? 'central.undo.goes' : 'central.undo.before')] : [thing(c.what), t('central.undo.before')]);
  const note = (s) => el('div', { className: 'note' }, s), listOn = (c) => c.on.map(thing).join('; ') + (c.onN > c.on.length ? ' …' : ''), onIt = (c) => t('central.undo.on', { list: listOn(c) });
  const about = (c) => (c.why === 'lacks' ? [c.day ? t('central.join.lacks.day', { n: c.what.n, date: when(c.day) }) : t('central.join.lacks', { n: c.what.n }), note(t('central.join.lacks.why'))] : [thing(c.what), c.field ? note(FIELD(c.field, c.what.list)) : null, c.why === 'used' ? note(onIt(c)) : c.why === 'end' || c.why === 'place' ? note(t(c.why === 'place' ? 'central.undo.place' : c.only ? 'central.undo.end' : 'central.undo.end.like', { list: listOn(c) })) : c.why === 'names' && c.was.length ? note(t('central.undo.names', { list: c.was.map((w) => w.join(' → ')).join('; ') })) : undo && c.what.n ? note(t('central.undo.with', { n: c.what.n })) : c.why === 'truck' ? note(t('central.join.truck', { list: c.mine.marks })) : c.why === 'number' ? note(t('central.join.number')) : c.why === 'twice' ? note(undo ? t('central.undo.twice') : t(c.what.list === 'connections' ? 'central.join.twice.joint' : 'central.join.twice')) : c.what.n > 1 ? note(t('central.join.status.n', { n: c.what.n })) : null].filter(Boolean));
  // one question to the server when the person has stopped clicking; an answer that is no longer the newest is let go
  const list = clashList({ said: undo ? saidBack : said, about, word, onTake: () => { clearTimeout(timer); timer = setTimeout(() => void refresh().catch(tell), 400); } }), head = el('div', {}), foot = el('div', {});
  async function refresh() { clearTimeout(timer); timer = 0; const n = ++asked, r = await api(base + '/look', { id: plan.id, take: list.take }); if (n === asked) show(r); }
  const lines = (key, title, l, n) => (n ? [el('h3', {}, title), el('ul', { className: 'scroll small', dataset: { list: key } }, ...l.map((s) => el('li', {}, s)), n > l.length ? el('li', { className: 'note' }, t('central.did.more', { n: n - l.length })) : null)] : []);
  /** Of changes taken back: whose they were, what stays, and what others built on them. */
  function told(u) {
    return [...lines('beside', t('central.undo.beside', { n: u.besideN }), u.beside.map((w) => t('central.undo.beside.one', { what: thing(w.what), by: w.by || t('central.someone'), on: thing(w.on) })), u.besideN), ...lines('stays', t('central.undo.later', { n: u.staysN }), u.stays.map((w) => t(w.gone ? 'central.undo.later.gone' : w.field ? 'central.undo.later.field' : 'central.undo.later.one', { what: thing(w.what), field: FIELD(w.field, w.what.list), by: w.by || t('central.someone') })), u.staysN),
      ...[[u.made, 'made'], [u.drawn, 'drawn']].filter(([n]) => n).map(([n, k]) => el('p', { className: 'warn' }, t('central.undo.' + k, { n }))), u.left ? el('p', { className: 'note' }, t('central.undo.left', { n: u.left })) : null, u.order ? el('p', { className: 'note' }, t('central.undo.order')) : null];
  }
  function show(next) {
    plan = { ...plan, ...next }; NAMES.clear(); for (const [k, name] of plan.stages || []) NAMES.set(k, name); const at = (q) => head.querySelector(q)?.scrollTop || 0, into = at('.into'), tops = ['beside', 'stays'].map((k) => [k, at(`[data-list=${k}]`)]), u = plan.undo;
    put(head, u ? el('p', {}, t('central.undo.of', { n: u.picked, who: u.who.join(', '), from: when(u.from), to: when(u.to) })) : null, el('p', {}, plan.things || !undo ? word('things', { n: plan.things }) : t('central.undo.none'), plan.same ? ' ' + word('same', { n: plan.same }) : ''),
      ...(plan.into?.length ? [el('div', { className: 'scroll into', tabIndex: 0, role: 'region', 'aria-label': word('into') }, ...didList(plan.into, plan.intoN, undo ? (d) => (d.how === 'add' ? thing(d.what) + ': ' + t('central.undo.is.again') : did(d)) : did))] : []), ...(plan.names || []).map((n) => el('p', { className: 'note' }, word('renamed', { what: t('central.thing.' + n.list), was: n.was, now: n.now }))), ...(u ? told(u) : []),
      plan.numbersN ? el('p', { className: 'note', dataset: { numbers: '' } }, t('central.join.numbers', { n: plan.numbersN }) + ' ' + [...new Set(plan.numbers.slice(0, 8).map(thing))].join('; ') + (plan.numbersN > 8 ? ' …' : '.')) : null);
    if (head.querySelector('.into')) head.querySelector('.into').scrollTop = into; for (const [k, y] of tops) { const n = head.querySelector(`[data-list=${k}]`); if (n) n.scrollTop = y; }
    list.show(plan);
    put(foot, ...(plan.refused.length ? [el('h3', {}, word('refused', { n: plan.refused.length })), el('ul', { className: 'scroll' }, ...plan.refused.map((r) => el('li', {}, (undo ? whyNot : why)(r)))), ...askToo(plan.refused.filter((r) => r.code === 'reserved' || r.code === 'after').length)] : []));
    if (!list.node.isConnected) put(box, head, list.node, foot);
    const go = box.closest('form')?.querySelector('[type=submit]'); if (go) go.textContent = plan.gone ? word(plan.goneG === 'joints' ? 'do.gone.joints' : 'do.gone', { n: plan.gone }) : word('do');   // how many pieces go is said on the button
  }
  // what somebody's reservation stops can be asked for, together with the joining (server/requests.mjs)
  const tick = el('input', { type: 'checkbox' }), noteFor = el('textarea', { rows: 2, maxLength: NOTE }), noteAt = field(t('reserve.req.note'), noteFor); noteAt.hidden = true; tick.addEventListener('change', () => { noteAt.hidden = !tick.checked; if (tick.checked) noteFor.focus(); });
  const askToo = (n) => (!undo && n ? [el('label', { className: 'check', dataset: { askToo: '' } }, tick, ' ', t('reserve.req.join.tick', { n })), noteAt] : []);
  async function join(say) {
    clearTimeout(timer); asked++; if (!undo && plan.refused.some((r) => r.code === 'reserved')) await api(base + '/asks/plan', { plan: plan.id, on: tick.checked, note: noteFor.value });
    const r = await api(base + '/join', { id: plan.id, take: list.take, q: plan.q, big: plan.big });
    if (r.again) { show(r); say(word('again')); return false; }
    if (r.failed) { say(undo && has('central.undo.why.' + r.failed) ? t('central.undo.why.' + r.failed, { what: '', n: plan.gone, of: plan.goneOf }) : t(has('central.why.' + r.failed) ? 'central.why.' + r.failed : 'central.why.invalid', { what: t(undo ? 'central.undo' : 'central.join'), by: '', n: plan.gone, of: plan.goneOf })); return false; }
    return r;
  }
  return { show, join, get plan() { return plan; }, reset() { plan = null; for (const k of Object.keys(list.take)) delete list.take[k]; } };
}
