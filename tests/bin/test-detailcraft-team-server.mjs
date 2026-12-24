#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Passwords, the daily copy, and a shop of twenty people on the server (server/users.mjs, disk.mjs, copies.mjs, room.mjs): made-up people and models only.
 *  Run: node bin/test-detailcraft-team-server.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { Md, Live, srv, ok, done, settle, who, beam, column, cast, newRoom, person, same, go, openAt, bring, PID, TMP, K, words } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), D = await srv('disk.mjs'), { Copies } = await srv('copies.mjs'), { Projects } = await srv('projects.mjs');
const code = async (f) => { try { await f(); return 'fine'; } catch (e) { return e.code || String(e); } };
{ // passwords
  const dir = path.join(TMP, 'users'); fs.mkdirSync(dir); let now = Date.now(); const U = new Users(dir, { now: () => now }), pw = (i) => 'made up word ' + i, N = 34; for (let i = 0; i < N; i++) await U.add({ name: 'P' + i + 'x', password: pw(i) });
  const all = await Promise.all(Array.from({ length: N }, (_, i) => code(() => U.check('P' + i + 'x', pw(i), 'office')))); ok(all.every((c) => c === 'fine'), 'the whole shop signs in at once from one address', all.filter((c) => c !== 'fine'));
  for (let i = 0; i < 40; i++) if (await code(() => U.check('P1x', pw(1), 'office')) !== 'fine') { ok(false, 'forty right ones after each other', i); break; }
  ok(await code(() => U.check('P2x', pw(2), 'office')) === 'fine', 'nobody waits for right ones');
  const guess = async (from, n, name = 'P3x') => (await Promise.all(Array.from({ length: n }, (_, i) => code(() => U.check(name, 'guess ' + i, from))))).filter((c) => c === 'wrong').length;
  ok(await guess('w', 20) === 4 && await code(() => U.check('P3x', pw(3), 'w')) === 'wait', 'twenty guesses at once: five are looked at, then it waits'); now += 31e3; ok(await guess('w', 20) === 0, 'after the wait one try, and a longer wait'); now += 31e3; ok(await code(() => U.check('P3x', pw(3), 'w')) === 'wait', 'longer than the first'); now += 31e3; ok(await code(() => U.check('P3x', pw(3), 'w')) === 'fine', 'and then the right one goes in');
  let seen = 0; for (let i = 0; i < 60; i++) { const c = await code(() => U.check('Q' + i, 'guess', 'far')); if (c === 'wrong') seen++; if (i % 3 === 0) await code(() => U.check('P5x', pw(5), 'far')); } ok(seen === 29, 'thirty wrong ones from one address, also with right ones in between', seen);
  ok(await code(() => U.check('P5x', pw(5), 'far')) === 'wait' && await code(() => U.check('P5x', pw(5), 'office')) === 'fine', 'that address waits, the others do not'); ok(await code(() => U.check('P6x', 'x'.repeat(500), 'o2')) === 'wrong' && await code(() => U.check('P6x', null, 'o2')) === 'wrong', 'what is no password is a wrong one');
}
done('team-server');
