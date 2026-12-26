/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-reserve.mjs — pieces reserved for a time (reserve.mjs has the rules, and decides). Whoever is on the project's list may see them.
 *   GET  p/<project>/reserve                 → { now, list: [{ id, by, mine, from, until, note, n, what: [names of some], with, asked, may: end | longer … }], people: [{ id, name }], pieces, most }
 *   POST p/<project>/reserve                 { ids: ['members/#m5' ..], hours, note, with: [user id ..], rest } → { id, n, until, short, left }
 *   POST p/<project>/reserve/<rs>/longer     { hours }        /end { why }        /give { ids }        /with { with }        /ask { note }        /unask {}
 * What was done is written by the project's thread as a line of the history (acts.mjs): reserved, lengthened, given back, ended and how.
 */
import { asksApi } from './api-asks.mjs';

export const reserveApi = (tools) => {
  const { inProject, projects, text, no } = tools;
  const args = { longer: (b) => ({ hours: b.hours }), end: (b) => ({ why: text(b.why, 200) }), give: (b) => ({ ids: b.ids }), with: (b) => ({ with: b.with }), ask: (b) => ({ note: text(b.note, 200) }), unask: () => ({}) };
  return [
    ['GET', /^p\/([0-9a-f]{16})\/reserve$/, 0, async ({ s, m }) => { const { p, who } = inProject(s, m[1]); return projects.ask(p.id, 'reserveList', { who }); }],
    ['POST', /^p\/([0-9a-f]{16})\/reserve$/, 1e6, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1], 'detail'); if (!Array.isArray(body.ids) || !body.ids.length) throw no('body'); return projects.ask(p.id, 'reserve', { who, ids: body.ids, hours: body.hours, note: text(body.note, 200), with: Array.isArray(body.with) ? body.with.slice(0, 50) : [], rest: body.rest === true }); }],
    ['POST', /^p\/([0-9a-f]{16})\/reserve\/(rs-[1-9]\d{0,8})\/(longer|end|give|with|ask|unask)$/, 1e6, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1]); return projects.ask(p.id, 'reserveDo', { who, id: m[2], what: m[3], ...args[m[3]](body) }); }],
    ...asksApi(tools),
  ];
};
