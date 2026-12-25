/* SPDX-License-Identifier: Apache-2.0 */
/** api-guard.mjs — whether large deletes are asked in a project, and who may make them (large.mjs): said by who manages all of it. */
export const guardApi = ({ inProject, projects, acts, say, no, SMALL }) => [
  ['POST', /^p\/([0-9a-f]{16})\/guard$/, SMALL, async ({ s, m, body }) => {
    const { p } = inProject(s, m[1], 'manage', true); if (typeof body.on !== 'boolean' || !['ask', 'manage'].includes(body.who)) throw no('body');
    const to = { on: body.on, who: body.who }; acts.around(p.id, { u: s.user.id, by: s.user.shown, k: 'guard', from: projects.guardOf(p), to }, () => projects.setGuard(p.id, to)); say(`${s.user.name} set large deletes in project ${p.id}: ${!body.on ? 'not asked' : body.who === 'ask' ? 'asked' : 'only who manages it'}`); return { guard: projects.guardOf(p) };
  }],
];
