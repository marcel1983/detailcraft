/* SPDX-License-Identifier: Apache-2.0 */
/** api-removed.mjs — the projects taken off the server, and bringing one back (removed.mjs): administrators only. There is no way here to delete one. */
export const removedApi = ({ admin, projects, acts, say, SMALL, lang }) => [
  ['GET', /^removed$/, 0, async ({ s }) => { admin(s); return { removed: projects.removedList(), dir: projects.removed }; }],
  ['POST', /^removed\/([0-9a-f]{16}-\d{13})$/, SMALL, async ({ s, m, body, req }) => { admin(s); const r = await projects.restore(m[1], typeof body.name === 'string' ? body.name : undefined, lang(req)); for (const at of [r.id, null]) acts.after(at, { u: s.user.id, by: s.user.shown, k: 'restored', name: r.name }); say(`${s.user.name} brought back project ${r.id}, taken off as ${m[1]}`); return r; }],
];
