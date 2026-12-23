/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-edit-try.js — the last step of the editor of the user's connections (own-edit-ui.js): the connection on other sections and at the places of the model,
 * whether it is the same steel as what it was made from, what a change does to the joints made with it, and what Save will do.
 *
 *   trySteps(X, F) → { page(), options: { place, keep } } as pages.try and pages.options
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { ROLES, placeType } from './own-def.js';
import { roleText, nameAt } from './own-solve.js';
import { tryOwn, changePlan } from './own-use.js';
import { joinedWith } from './own-state.js';
import { baseOf, withSizes, placesFor, saysAt, memberIds, sampleBase } from './own-trial.js';
import { freeName } from './own-carry.js';

const MOST = 200;
/** Places with the same sections and the same thing to say, together: what can be done first, then with a warning, then what cannot. told: saysAt's answers */
export function groupPlaces(state, list, told = null) {
  const by = new Map(), sec = (id) => state.members.find((m) => m.id === id)?.profile || '';
  for (const p of list) {
    const j = p.place, s = (!p.why && told?.get(JSON.stringify(j))) || { says: [], mixed: false }, text = [j.beam || j.a, j.beam ? j.column : j.b].filter(Boolean).map(sec).join(' – ') || sec(j.column), k = JSON.stringify([text, p.where, p.why, s.says]);
    if (!by.has(k)) by.set(k, { text, where: p.where, why: p.why, says: s.says, mixed: s.mixed, list: [] }); by.get(k).list.push(p.place);
  }
  return [...by.values()].sort((a, b) => !!a.why - !!b.why || !!a.says.length - !!b.says.length || b.list.length - a.list.length);
}
export function trySteps(X, F) {
  const { ctx, id, reading } = X, options = { place: !!reading, keep: false }; let sizes = {}, spot = 'first';
  const page = () => {
    const own = X.own(), state = ctx.ST.model.state, out = [], head = (k) => el('h3', { className: 'dc-sub' }, tr(k)), note = (s, cls = '') => el('p', { className: 'dc-note ' + cls }, s);
    // other members
    const all = placesFor(state, own).slice(0, MOST), free = all.filter((p) => p.where === 'free'), taken = all.filter((p) => p.where === 'taken').length, key = (i) => 'at' + i;
    const base = () => { if (spot === 'first') return [X.firstBase, X.firstWhere]; if (spot === 'sample') return [sampleBase(state, own), tr('own.try.sample')]; const p = free[Number(spot.slice(2))]?.place; if (!p) return [X.firstBase, X.firstWhere]; const c = { type: placeType(own.place), ...p, extra: { own: 'd1' } }; return [baseOf(state, c), ctx.joint(c)]; };
    const put = () => { const [b, where] = base(), names = Object.values(sizes).filter(Boolean); if (b) X.setBase(withSizes(b, own, sizes), where + (names.length ? ' ' + tr('own.try.with', { list: names.join(', ') }) : '')); };
    out.push(head('own.try.head'), F.row(tr('own.try.at'), F.choice('try-at', [['first', X.firstWhere], ...(X.firstWhere === tr('own.try.sample') ? [] : [['sample', tr('own.try.sample')]]), ...free.slice(0, 60).map((p, i) => [key(i), ctx.joint({ type: placeType(own.place), ...p.place, extra: {} })])], spot, (v) => { spot = v; sizes = {}; put(); }), X.fid('try-at')));
    const b = X.base(), ids = b ? memberIds(own, b.state.connections[0]) : {};
    for (const r of ROLES[own.place]) out.push(F.row(tr('own.try.section', { who: roleText(r) }), F.choice('try-' + r, X.profiles(), b?.state.members.find((m) => m.id === ids[r])?.profile || '', (v) => { sizes = { ...sizes, [r]: v }; put(); }), X.fid('try-' + r)));
    // the same steel as before?
    if (reading) {
      const t = tryOwn(state, ctx.ST.built, reading, { ...own, name: freeName(X.name() || own.name, state.ownConns || []) }); out.push(head('own.try.same'));
      out.push(el('ul', { className: 'dc-msgs', dataset: { ownSame: t.ok ? '1' : '0' } }, ...(t.ok ? [el('li', { className: 'is-ok' }, tr('own.try.same.yes'))] : [el('li', {}, tr('own.try.same.no')), ...t.differs.map((s) => el('li', {}, s))])));
      if (t.state) out.push(F.tick('place', tr('own.ed.place'), options.place, (v) => { options.place = v; })); else options.place = false;
    }
    // the joints it has already
    const joints = id ? joinedWith(state, id) : [];
    if (joints.length) {
      const p = changePlan(state, id, { ...own, name: X.name() || own.name }), li = [], label = (c) => ctx.joint(ctx.ST.model.connection(c)), nameOf = (k) => own.nums.find((n) => n.key === k)?.name || nameAt(own, 'nums.' + k); out.push(head('own.plan'));
      if (p.error) li.push(el('li', { className: 'is-hard' }, p.error)); else {
        li.push(el('li', { className: p.change.length ? '' : 'is-ok' }, tr('own.plan.change', { n: p.change.length }))); if (p.same.length) li.push(el('li', { className: 'is-ok' }, tr('own.plan.same', { n: p.same.length })));
        for (const c of p.cannot.slice(0, 20)) li.push(el('li', { className: 'is-hard' }, tr('own.plan.cannot', { joint: label(c.id), why: c.why }))); if (p.cannot.length > 20) li.push(el('li', { className: 'is-hard' }, tr('own.plan.more', { n: p.cannot.length - 20 })));
        for (const k of p.keeps.slice(0, 20)) li.push(el('li', {}, tr('own.plan.keeps', { joint: label(k.id), list: k.keys.map(nameOf).join(', ') }))); if (p.welds.length) li.push(el('li', {}, tr('own.plan.welds', { n: p.welds.length })));
        const gone = joints.filter((c) => Object.keys(c.extra.set || {}).some((k) => !own.nums.some((n) => n.key === k))); if (gone.length) li.push(el('li', {}, tr('own.plan.gone', { list: gone.slice(0, 5).map((c) => ctx.joint(c)).join('; '), n: gone.length })));
      }
      out.push(el('ul', { className: 'dc-msgs', dataset: { ownPlan: '' } }, ...li));
    }
    // everywhere else
    out.push(head('own.try.places')); if (!all.length) out.push(note(tr('own.try.places.none')));
    out.push(el('ul', { className: 'dc-msgs', dataset: { ownPlaces: '' } }, ...groupPlaces(state, all.filter((p) => p.where !== 'taken'), saysAt(state, { ...own, id: own.id || 'd1' }, free.filter((p) => !p.why).map((p) => p.place))).slice(0, 40).map((g) => el('li', { className: g.why || g.says.length ? '' : 'is-ok' }, g.text + ': ' + tr('own.places.n', { n: g.list.length }) + '. ' + (g.why || (g.says.length ? tr('own.places.warn', { why: g.says.join(' ') }) : tr('own.places.ok'))))), ...(taken ? [el('li', {}, tr('own.places.taken', { n: taken }))] : [])));
    if (all.length === MOST) out.push(note(tr('own.try.places.most', { n: MOST })));
    out.push(F.tick('keep', tr('own.ed.keep'), options.keep, (v) => { options.keep = v; }), note(tr('own.strength')));
    return out;
  };
  return { page, options };
}
