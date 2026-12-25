/* SPDX-License-Identifier: Apache-2.0 */
/** api-takeback.mjs — changes taken back (take-back.mjs): what may be chosen, and the plan of what was chosen; the plan goes on with look and join, as the one of a copy does (server/web.mjs). */
export const takeBackApi = ({ inProject, projects, text, no, words }) => [
  ['POST', /^p\/([0-9a-f]{16})\/takeback\/list$/, 64e3, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1]); if (!who.rights.length) throw no('right', 403); return projects.ask(p.id, 'takeBackList', { who, u: text(body.u, 40), from: text(body.from, 40), to: text(body.to, 40), join: body.join === true }); }],
  ['POST', /^p\/([0-9a-f]{16})\/takeback$/, 1e6, async ({ s, m, body, req }) => {
    const { p, who } = inProject(s, m[1]); if (!who.rights.length) throw no('right', 403); if (!Array.isArray(body.qs) || body.qs.length > 20000) throw no('body');
    return projects.ask(p.id, 'takeBack', { who, qs: body.qs.filter((q) => Number.isSafeInteger(q)), label: words(req)['central.undo.label'] || '' });
  }],
];
