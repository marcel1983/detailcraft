/* SPDX-License-Identifier: Apache-2.0 */
/** api-people.mjs — what a page asks and says of the people of a project and what each may do (server/web.mjs has the checks before it: signed in, the page's token, the sizes). */
import { cleanRights, mayGive, hisToGive, partOf } from '../app/central-rights.js';

export const peopleApi = ({ inProject, projects, users, acts, text, say, no, refresh, SMALL }) => [
  ['GET', /^p\/([0-9a-f]{16})\/people$/, 0, async ({ s, m }) => {
    const { p } = inProject(s, m[1], 'manage'), of = (u) => { const w = projects.whoIn(u, p); return w && { rights: w.rights, phases: w.phases, kinds: w.kinds, ...(w.zones ? { zones: w.zones } : {}), ...(w.newer ? { newer: true } : {}) }; };
    return { people: users.list().filter((u) => !u.off).map((u) => ({ id: u.id, name: u.name, shown: u.shown, admin: u.admin, rights: of(u) })), phases: (await projects.ask(p.id, 'info')).phases, zones: projects.zonesOf(p).map((z) => ({ id: z.id, name: z.name })) };
  }],
  ['POST', /^p\/([0-9a-f]{16})\/people$/, SMALL, async ({ s, m, body }) => {
    const { p, who } = inProject(s, m[1], 'manage'), u = users.get(text(body.user, 16)); if (!u || u.admin) throw no('gone', 404);
    if (u.id === s.user.id) throw no('self');
    const was = projects.whoIn(u, p), said = body.rights;
    if (was?.newer && said !== null) throw no('newer', 409);   // a later server wrote what he may do: this one cannot change a part of it
    // a limit the page says nothing about stays as it was: only `null`, said on purpose, takes one off
    const next = said === null ? null : cleanRights({ rights: said?.rights, phases: said?.phases === undefined ? was?.phases : said.phases, kinds: said?.kinds === undefined ? was?.kinds : said.kinds, zones: said?.zones === undefined ? was?.zones : said.zones });
    const all = projects.zonesOf(p), had = new Set(was?.zones || []); if (next?.zones?.some((z) => !had.has(z) && !all.some((q) => q.id === z))) throw no('zone-gone', 409);   // somebody has just taken it away
    if (next && !s.user.admin && !hisToGive(who, was, next)) throw no('right', 403);   // nobody gives what he has not
    if (!s.user.admin && !mayGive(who, was, next)) throw no(partOf(who) || 'right', 403);   // nor lifts his own limit through somebody else
    const name = Object.fromEntries([...(was?.zones || []), ...(next?.zones || [])].map((z) => [z, all.find((q) => q.id === z)?.name || '']));
    acts.around(p.id, { u: s.user.id, by: s.user.shown, k: 'rights', who: u.id, name: u.shown, from: was && { rights: was.rights, phases: was.phases, kinds: was.kinds, ...(was.zones ? { zones: was.zones } : {}), ...(was.newer ? { newer: true } : {}) }, to: next, ...(Object.keys(name).length ? { zones: name } : {}) }, () => projects.setPeople(p.id, u.id, next)); say(`${s.user.name} set the rights of ${u.name} in project ${p.id}: ${next ? next.rights.join(' ') || 'look' : 'none'}${next?.phases ? ' phases ' + next.phases.join(' ') : ''}${next?.kinds ? ' kinds ' + (next.kinds.join(' ') || 'none') : ''}${next?.zones ? ' zones ' + (next.zones.join(' ') || 'none') : ''}`); refresh(); return {};
  }],
];
