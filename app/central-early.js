/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-early.js — a window that works on the shop's server says at once when a change is outside what its person may do there, before it goes on the line (central.js). No DOM. The rule is the server's own (central-quick.js
 * rightsWhy), and the server asks it again: this only saves the way there and back, also while there is no connection.
 *
 *   refuseEarly(client, { model, me, held, user, now, why, changed })      me() → { rights, phases, kinds, zones, places } as the server said last, or null while it has not      why(n, b)   why edit n is put back, for the words
 *            held() → what others have reserved (reserve.js Held), user: this person's id, now() → the server's time; none: not looked at
 * Only an edit made now is looked at; one that waited (a closed window's, or from before a new model came in) is left to the server. What cannot be told here goes to the server too.
 */
import { lightCopy, rightsWhy } from './central-quick.js';
import { putSteps } from './live.js';
import { heldWhy } from './reserve.js';

const sheets = () => { throw new Error('asked'); };   // whose pieces a sheet shows is worked out by the server
export function refuseEarly(client, { model, me, held = () => null, user = '', now = Date.now, why, changed = () => {} }) {
  const send = client.sendEdit.bind(client);
  client.sendEdit = (p) => {
    const who = p.looked || client.loading || !p.applied || (p.by && p.by !== client) ? null : me(); p.looked = true;
    let b = null; if (who) { const after = model().state, V = held(), t = now(); let was = null; const before = () => (was ||= putSteps(lightCopy(after, p.inverse), p.inverse)); try { b = rightsWhy(who, p.ops, before(), after, { sheets }); } catch { b = null; } if (!b && V?.others(user, t)) try { b = heldWhy(V, user, p.ops, before(), after, t); } catch { b = null; } }
    if (!b) return send(p);
    why(p.n, b); client.inbox.push({ refuse: true, n: p.n, reason: b.code }); client.flushSoon(); changed();
  };
}
