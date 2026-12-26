/* SPDX-License-Identifier: Apache-2.0 */
/** api-door.mjs — what the state page asks about the outside, and who is signed in where (server/web.mjs has the checks before it: the door, signed in, the page's token, the sizes). Everybody sees and ends his own; administrators everybody's. */
import { look } from './check.mjs';

export function doorApi({ admin, text, users, acts, say, no, SMALL, config, dir, copies, door, run, shut }) {
  const by = (s) => ({ u: s.user.id, by: s.user.shown });
  return [
    ['GET', /^door$/, 0, async ({ s }) => { admin(s); return { rows: look({ dir, config, people: users.list(), copies: copies.list(), copiesDir: copies.to, refused: door.refused(), run }) }; }],
    ['GET', /^sessions$/, 0, async ({ s }) => ({ here: users.placeOf(s.key), list: users.places(s.user.id) })],
    ['GET', /^sessions\/all$/, 0, async ({ s }) => { admin(s); return { here: users.placeOf(s.key), list: users.places() }; }],
    ['POST', /^sessions\/out$/, SMALL, async ({ s, body }) => {
      const mine = users.places(s.user.id), here = users.placeOf(s.key);
      if (body.others === true) { const n = mine.filter((p) => p.id !== here).length; users.closeAll(s.user.id, s.key); shut((c) => c.who.id === s.user.id && c.key !== s.key); if (n) { say(`${s.user.name} signed out the other ${n} windows`); acts.after(null, { ...by(s), k: 'user', name: s.user.name, what: ['out'] }); } return { n }; }
      const id = text(body.id, 16), p = users.places().find((x) => x.id === id);
      if (!p || (p.u !== s.user.id && !s.user.admin)) throw no('gone', 404);
      const key = users.closePlace(id); shut((c) => c.key === key); say(`${s.user.name} signed out ${p.name}, who came from ${p.from || '?'}`); acts.after(null, { ...by(s), k: 'user', name: p.name, what: ['out'] }); return { n: 1 };
    }],
  ];
}
