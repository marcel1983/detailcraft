/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-asks.mjs — a change on a reserved piece asked to its owner (requests.mjs has the rules, and decides).
 *   GET  p/<project>/asks                       → { to: [request to answer], mine: [his own], whole: [who asked for a whole piece], all: [the others that wait, for who manages] }
 *   POST p/<project>/asks/look                  { sets: [[step ..] ..] } → { to: [{ by, until, n, what, on, onN }], did, didN, asks, free, old, bad }      what would be asked; nothing is kept
 *   POST p/<project>/asks                       { sets, label, note } → { made: [id], to: [name], free, bad }
 *   POST p/<project>/asks/plan                  { plan, on, note }      what a copy that is joined cannot put on reserved pieces is asked for when it is joined (room.mjs join3): on, or not
 *   POST p/<project>/asks/seen                  { ids }
 *   POST p/<project>/asks/<rq>/answer           { how: 'in' | 'free' | 'no', rev, print, why }      /go {}   /drop {}   /all {} → { did, didN, need, same }      all that it does
 *   POST p/<project>/asks/whole/<rs>/<user>     { how, why }
 * Texts are only cut far beyond what they may be: one that is too long is refused by the rules, not shortened.
 */
export const asksApi = ({ inProject, projects }) => {
  const ID = '([0-9a-f]{16})', at = (end) => new RegExp('^p/' + ID + '/asks' + end + '$'), run = (s, id, a) => { const { p, who } = inProject(s, id); return projects.ask(p.id, 'asks', { who, ...a }); }, str = (v, n = 5000) => (typeof v === 'string' ? v.slice(0, n) : '');
  return [
    ['GET', at(''), 0, ({ s, m }) => run(s, m[1], { what: 'list' })],
    ['POST', at(''), 2e6, ({ s, m, body }) => run(s, m[1], { what: 'add', sets: body.sets, label: str(body.label), note: str(body.note) })],
    ['POST', at('/look'), 2e6, ({ s, m, body }) => run(s, m[1], { what: 'look', sets: body.sets })],
    ['POST', at('/plan'), 1e5, ({ s, m, body }) => run(s, m[1], { what: 'plan', plan: str(body.plan, 40), on: body.on === true, note: str(body.note) })],
    ['POST', at('/seen'), 1e5, ({ s, m, body }) => run(s, m[1], { what: 'seen', ids: body.ids })],
    ['POST', at('/(rq-[1-9]\\d{0,8})/(answer|go|drop|all)'), 1e5, ({ s, m, body }) => run(s, m[1], { what: m[3], id: m[2], how: str(body.how, 10), rev: body.rev, print: str(body.print, 100), why: str(body.why) })],
    ['POST', at('/whole/(rs-[1-9]\\d{0,8})/([\\w-]{1,40})'), 1e5, ({ s, m, body }) => run(s, m[1], { what: 'whole', rs: m[2], user: m[3], how: str(body.how, 10), why: str(body.why) })],
  ];
};
