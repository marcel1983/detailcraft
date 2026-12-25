/* SPDX-License-Identifier: Apache-2.0 */
/**
 * api-history.mjs — the history of a project with filters (history.mjs), and in it, for who manages the project, what was done beside the model (acts.mjs); and what was done on the server itself, for administrators. Only read:
 * there is no request that changes or removes a line.
 *   POST p/<project>/history   { u, from, to, how, kind, phase, zone (its id), piece, before: { q, a }, most, full } → { rows, next: { q, a } | null, gone, unknown, people, at }      how: as history.mjs, or 'rules'
 *   POST acts                  { u, from, to, how: '' | 'signin' | 'people' | 'projects', before, most } → { rows, next, people }
 */
import { KINDS } from '../app/central-rights.js';
import { HOW } from './history.mjs';

const SERVER = { signin: ['signin'], people: ['user', 'useradd', 'password'], projects: ['made', 'removed', 'restored', 'copynow'] };
const day = (v) => { const s = typeof v === 'string' ? v.slice(0, 40) : ''; return s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : ''; };
const num = (v, max = Number.MAX_SAFE_INTEGER) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
const one = (v, of) => (typeof v === 'string' && of.includes(v) ? v : '');
/** Two lists, each the newest first and in its own order, as one. `ends`: from when on the first one is known; what is older of the second waits for the next question. */
export function merge(model, acts, most) {
  const rows = []; let i = 0, k = 0;
  while (rows.length < most) {
    const m = model.rows[i], a = acts[k]; if (!m && !a) break;
    if (a && (m ? a.at > m.at : model.done || !(a.at < model.at))) { rows.push({ act: a }); k++; } else if (m) { rows.push(m); i++; } else break;
  }
  return { rows, i, k };
}

export const historyApi = ({ inProject, admin, projects, acts, text, no }) => [
  ['POST', /^p\/([0-9a-f]{16})\/history$/, 64e3, async ({ s, m, body }) => {
    const { p, who } = inProject(s, m[1]), manage = who.rights.includes('manage'), rules = body.how === 'rules'; if (rules && !manage) throw no('right', 403, { right: 'manage' });
    const how = one(body.how, HOW), f = { u: text(body.u, 40), from: day(body.from), to: day(body.to), how, kind: one(body.kind, KINDS), phase: Number.isInteger(num(body.phase, 999)) ? body.phase : 0, zone: projects.zonesOf(p).find((z) => z.id === body.zone) || null, piece: text(body.piece, 200).trim(), most: Math.max(1, Math.floor(num(body.most, 500) ?? 100)), full: body.full === true };
    if (body.zone && !f.zone) throw no('zone-gone', 409);
    const q = num(body.before?.q), a = num(body.before?.a), over = body.before?.q === -1;   // -1: the model's own came to its end before the others did
    const model = rules || over ? { rows: [], done: true, next: null, at: '', people: [] } : await projects.ask(p.id, 'history', { ...f, before: q === null ? null : Math.floor(q) });
    const mine = manage && !how && !f.kind && !f.phase && !f.zone && !f.piece ? acts.list(p.id, { before: a, from: f.from, to: f.to, u: f.u, most: f.most + 1 }) : [];
    const { rows, i, k } = merge(model, mine, f.most), left = i < model.rows.length, last = model.rows[i - 1], next = left ? (last ? Math.floor(last.q) + (last.gap ? 1 : 0) : q) : model.next;
    const done = !left && model.done && k === mine.length, people = new Map([...(manage ? acts.people(p.id) : []), ...model.people].map((x) => [x.u, x.name]));
    return { rows: rows.map(({ u, ...r }) => (r.act ? { act: { ...r.act, u: undefined, who: undefined } } : r.gap ? r : { ...r, mine: u === s.user.id })), next: done ? null : { q: left || !model.done ? next : -1, a: k ? mine[k - 1].n : a }, at: model.at, gone: !!model.gone, unknown: !!model.unknown, people: [...people].map(([u, name]) => ({ u, name })).sort((x, y) => x.name.localeCompare(y.name)) };
  }],
  ['POST', /^acts$/, 64e3, async ({ s, body }) => {
    admin(s); const most = 100, kinds = typeof body.how === 'string' && Object.hasOwn(SERVER, body.how) ? SERVER[body.how] : null, l = acts.list(null, { before: num(body.before), from: day(body.from), to: day(body.to), u: text(body.u, 40), kinds, most: most + 1 });
    return { rows: l.slice(0, most).map((act) => ({ act: { ...act, u: undefined } })), next: l.length > most ? l[most - 1].n : null, people: acts.people(null) };
  }],
];
