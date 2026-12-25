/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-zones.mjs — the zones of a project (app/zones.js) and what each person can change with his rights. Zones are made, changed and taken away by who manages the whole project; who works on it may see them.
 *   GET  p/<project>/zones          → what zone-list.mjs zonePlan says, and `used`: { zone id: [names] } for who manages it
 *   POST p/<project>/zones          { id: '' for a new one, name, pts, z, edge, was } → { id, used: [names] }      was: the zone as the page had it, so that nobody writes over what somebody else has just set
 *   POST p/<project>/zones/drop     { id }      not while somebody's rights go by it
 *   GET  p/<project>/reach          → { people: { user id: { n, of, j, jOf } } }
 */
import { cleanZone, ZONES } from '../app/zone-shape.js';
import { readRights } from '../app/central-rights.js';

export const zonesApi = ({ inProject, projects, users, acts, text, say, no, refresh, SMALL }) => {
  const names = (p, id) => projects.usesZone(p, id).map((u) => users.get(u)?.shown || '—').sort((a, b) => a.localeCompare(b)), form = (z) => z && { name: z.name, pts: z.pts, z: z.z, edge: z.edge }, same = (a, b) => JSON.stringify(form(a)) === JSON.stringify(form(b));
  return [
    ['GET', /^p\/([0-9a-f]{16})\/zones$/, 0, async ({ s, m }) => {
      const { p, who } = inProject(s, m[1]), zones = projects.zonesOf(p), r = await projects.ask(p.id, 'zones', { zones });
      return { ...r, ...(who.rights.includes('manage') ? { used: Object.fromEntries(zones.map((z) => [z.id, names(p, z.id)])) } : {}) };
    }],
    ['POST', /^p\/([0-9a-f]{16})\/zones$/, SMALL, async ({ s, m, body }) => {
      const { p } = inProject(s, m[1], 'manage', true), id = text(body.id, 16), r = cleanZone({ name: body.name, pts: body.pts, z: body.z ?? null, edge: body.edge }); if (r.why) throw no('zone-' + r.why);
      const lined = await projects.ask(p.id, 'lineUp', { zone: r.zone }), all = projects.zonesOf(p), was = id ? all.find((z) => z.id === id) : null; if (id && !was) throw no('zone-gone', 409);
      if (was && body.was !== undefined && !same(was, cleanZone({ ...body.was, z: body.was?.z ?? null }).zone)) throw no('zone-changed', 409);
      if (!was && all.length >= ZONES.most) throw no('zone-many'); if (all.some((z) => z !== was && z.name.toLowerCase() === lined.name.toLowerCase())) throw no('zone-taken');
      // a number once used is not given again: somebody's rights may still say it
      const n = 1 + Math.max(0, Number(p.more?.zoneLast) || 0, ...all.map((z) => Number(z.id.slice(3))), ...Object.values(p.people).flatMap((x) => (readRights(x).zones || []).map((z) => Number(z.slice(3))))), zone = { ...lined, id: was ? was.id : 'zn-' + n };
      if (was && same(was, zone)) return { id: was.id, used: names(p, was.id) };
      acts.around(p.id, { u: s.user.id, by: s.user.shown, k: 'zone', id: zone.id, from: form(was), to: form(zone) }, () => projects.setZones(p.id, was ? all.map((z) => (z === was ? zone : z)) : [...all, zone], Number(zone.id.slice(3))));
      say(`${s.user.name} ${was ? 'changed' : 'made'} zone ${zone.id} of project ${p.id}`); refresh(); return { id: zone.id, used: names(p, zone.id) };
    }],
    ['POST', /^p\/([0-9a-f]{16})\/zones\/drop$/, SMALL, async ({ s, m, body }) => {
      const { p } = inProject(s, m[1], 'manage', true), all = projects.zonesOf(p), was = all.find((z) => z.id === body.id); if (!was) throw no('zone-gone', 409);
      const l = names(p, was.id); if (l.length) throw no('zone-used', 409, { say: l.join(', ') });
      acts.around(p.id, { u: s.user.id, by: s.user.shown, k: 'zone', id: was.id, from: form(was), to: null }, () => projects.setZones(p.id, all.filter((z) => z !== was))); say(`${s.user.name} took zone ${was.id} of project ${p.id} away`); refresh(); return {};
    }],
    ['GET', /^p\/([0-9a-f]{16})\/reach$/, 0, async ({ s, m }) => {
      const { p } = inProject(s, m[1], 'manage'), people = users.list().filter((u) => !u.off && !u.admin).map((u) => projects.whoIn(u, p)).filter((w) => w && !w.newer);
      return { people: await projects.ask(p.id, 'reach', { people }) };
    }],
  ];
};
