/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-kinds.js — the generators of this app and what is stored of them (state.gens). No DOM.
 *
 *   state.gens: [{ id 'z<n>', kind, rec, phase, made: { m, c, w, b, h }, detached?: [keys], loose?: { key: member id } }]     absent until there is one
 *     rec       the form as it was filled in: gen-truss.js, gen-portal.js, gen-spiral.js, gen-shell.js, tank-rec.js with gen-tank.js clean and build it
 *     made      what each piece became, with a short print of how it was made, so that a change by hand is seen (gen-make.js):
 *               m { key: print }   members (they carry the tag gen '<id>:<key>')      c, w, b { key: [id, print] }   connections, welds, bolts
 *               h { key: [member id, hole id] }   holes in what the piece stands on
 *     detached  the keys of members the person took out: the form leaves them alone
 *     loose     which member each of those was: new steel of the form is still held to it
 *   The steel is ordinary steel: a build before version 11 of the file would only lose the form.
 *
 *   cleanGen(raw) → the entry without its id, or null         buildGen(rec, { profileOf }) → gen-kit.js done()
 */
import { usesLong } from './gen-portal-long.js';
import { TRUSS_DEFAULTS, cleanTruss, buildTruss } from './gen-truss.js';
import { PORTAL_DEFAULTS, cleanPortal, buildPortal } from './gen-portal.js';
import { PURLIN_DEFAULTS, cleanPurlins, buildPurlins } from './gen-purlins.js';
import { SPIRAL_DEFAULTS, cleanSpiral, buildSpiral } from './gen-spiral.js';
import { SHELL_DEFAULTS, cleanShellForm, buildShell } from './gen-shell.js';
import { TANK_DEFAULTS, cleanTank } from './tank-rec.js';
import { buildTank } from './gen-tank.js';
import { PIPE_NAME } from './tank-open.js';

export const GEN_KINDS = Object.freeze({
  truss: { defaults: TRUSS_DEFAULTS, clean: cleanTruss, build: buildTruss },
  portal: { defaults: PORTAL_DEFAULTS, clean: cleanPortal, build: buildPortal },
  purlins: { defaults: PURLIN_DEFAULTS, clean: cleanPurlins, build: buildPurlins },   // file version 53
  spiral: { defaults: SPIRAL_DEFAULTS, clean: cleanSpiral, build: buildSpiral },
  shell: { defaults: SHELL_DEFAULTS, clean: cleanShellForm, build: buildShell },   // file version 13
  tank: { defaults: TANK_DEFAULTS, clean: cleanTank, build: buildTank },   // file version 22
});
export const MAX_GENS = 500, GEN_ID = /^z\d+$/;
const KEY = /^[A-Za-z0-9_.-]{1,40}$/, ID = /^[a-z]\d{1,16}$/, PRINT = /^[0-9a-z]{1,16}$/, MOST = 5000, JOINTS = 50000;

export const cleanRec = (raw) => (Object.hasOwn(GEN_KINDS, String(raw?.kind)) ? GEN_KINDS[raw.kind].clean(raw) : null);
/** Has the model purlins or girts on steel of its own? A build before version 53 of the file does not know their form. */
export const usesPurlins = (state) => (state.gens || []).some((g) => g.kind === 'purlins');
/** Has a building of portal frames end walls? A build before version 57 of the file does not know them. */
export const usesEndWalls = (state) => (state.gens || []).some((g) => g.kind === 'portal' && g.rec.ends);
/** Has a building trusses on its columns? A build before version 58 of the file would make rafters of them. */
export const usesTrussFrames = (state) => (state.gens || []).some((g) => g.kind === 'portal' && g.rec.build === 'truss');
/** Has a building roof struts, bars through its webs, moment frames along its walls or canopies (gen-portal-long.js)? A build before version 59 would lose them. */
export const usesLongFrames = (state) => (state.gens || []).some((g) => usesLong(g.rec));
/** Has the model joists on beams over the columns, or bought joists? A build before version 60 would make rafters of the ones and draw only the top chord of the others. */
export const usesJoists = (state) => (state.gens || []).some((g) => g.kind === 'portal' && g.rec.build === 'joist') || (state.members || []).some((m) => m.joist);
/** Has a form windows, or more doors than it could hold? A build before them cannot read their sills, and would cut the text. */
export const usesWindows = (state) => (state.gens || []).some(({ kind, rec }) => ['portal', 'purlins'].includes(kind) && (/\+/.test(rec.doors) || rec.doors.length > 400 || rec.doors.split(/[;\n]+/).filter((q) => q.trim()).length > 40));
export const buildGen = (rec, o) => GEN_KINDS[rec.kind].build(rec, o);

const rows = (raw, ok, most = MOST) => Object.fromEntries((raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : []).slice(0, most).filter(([k, v]) => KEY.test(k) && k !== '__proto__' && ok(v)));
const pair = (v) => Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string' && ID.test(v[0]);
export function cleanGen(raw) {
  const rec = raw && typeof raw === 'object' ? cleanRec(raw.rec) : null; if (!rec) return null;
  const out = { kind: rec.kind, rec, made: { m: rows(raw.made?.m, (v) => typeof v === 'string' && PRINT.test(v)) } };
  for (const k of ['c', 'w', 'b']) out.made[k] = rows(raw.made?.[k], (v) => pair(v) && PRINT.test(v[1]), k === 'c' ? MOST : JOINTS);
  out.made.h = rows(raw.made?.h, (v) => pair(v) && ID.test(v[1]));
  const det = [...new Set((Array.isArray(raw.detached) ? raw.detached : []).slice(0, MOST).filter((k) => typeof k === 'string' && KEY.test(k)))];
  if (det.length) out.detached = det;
  const loose = rows(raw.loose, (v) => typeof v === 'string' && /^m\d{1,16}$/.test(v)); if (Object.keys(loose).length) out.loose = loose;
  const own = [...new Set((Array.isArray(raw.sections) ? raw.sections : []).slice(0, 60).filter((k) => typeof k === 'string' && (/^ROD \d{1,3}(\.\d)?$/.test(k) || PIPE_NAME.test(k))))]; if (own.length) out.sections = own;
  if (raw.boltStd === true) out.boltStd = true;   // its bolts have the lengths of their standard (bolt-rule.js); one made before says nothing
  return out;
}
/** 'z3:t1.D4' → ['z3', 't1.D4']; a rack's tag too. */
export const tagOf = (gen) => { const i = String(gen || '').indexOf(':'); return i < 0 ? ['', ''] : [gen.slice(0, i), gen.slice(i + 1)]; };
export const isGenTag = (gen) => GEN_ID.test(tagOf(gen)[0]);
