/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bcf-from.js — issues (bcf-rec.js) made from what the app found, and the IFC GlobalIds of its pieces. No DOM.
 *
 *   idsOf(model, built) → { idOf(kind, id) → GlobalId, refOf(GlobalId) → { kind: 'part' | 'asm' | 'footing' | 'bolt' | 'rc' | 'rcbar' | 'rchand', id, ref? (what to select) } | null, project }        the ids ifc.js writes
 *   partsOf(built, refs of the selection) → Set of part ids
 *   topicsFromClashes(clashes, { model, built, marks, by }) → [topic]      clashes: of clash.js, { a, b, aPart, bPart, depth, at, kind }; one for each pair of pieces, the deepest place first
 *   topicsFromProblems(problems, { model, built, by }) → [topic]            problems: build.js { ref, text, hard }
 * Their GUIDs come from the model and the pieces: made again, the same clash is the same issue and is not put in twice.
 */
import { guidFor, guidSeed } from './ifc.js';
import { coverKeys } from './cover/cover-ifc.js';
import { placedGroups } from './rc/handbars.js';
import { BARS } from './rebar.js';
import { crc32 } from './zip.js';
import { nodeName } from './model.js';
import { t } from './i18n.js';
import { anchorOf } from './problems-detailcraft.js';

const enc = new TextEncoder();
/** A GUID (8-4-4-4-12) that is always the same for the same text. */
export function guidOf(text) { const h = [0, 1, 2, 3].map((i) => crc32(enc.encode(i + '|' + text)).toString(16).padStart(8, '0')).join(''); return [h.slice(0, 8), h.slice(8, 12), '5' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20)].join('-'); }

export function idsOf(model, built) {
  const base = guidSeed(model.state), back = new Map(), code = { part: 'part', asm: 'asm', footing: 'footing' }, idOf = (kind, id) => guidFor(base + code[kind] + id);
  for (const p of built.parts) { back.set(idOf('part', p.id), { kind: 'part', id: p.id }); back.set(idOf('asm', p.id), { kind: 'asm', id: p.id }); }
  for (const f of model.state.footings) back.set(idOf('footing', f.id), { kind: 'footing', id: f.id });
  let far = null; const rest = () => { if (far) return far; far = new Map(); const no = new Map();   // bolts and concrete: worked out when something is not a part
    for (const b of built.bolts) { const by = b.conn || b.loose || b.stair, i = no.get(by) || 0; no.set(by, i + 1); far.set(guidFor(base + 'bolt' + by + ':' + i), { kind: 'bolt', id: by, ref: b.conn ? { kind: 'conn', id: b.conn } : b.stair ? { kind: 'stair', id: b.stair } : { kind: 'bolt', id: b.loose } }); }
    for (const e of model.state.rc?.elements || []) far.set(guidFor(base + 'rc' + e.id), { kind: 'rc', id: e.id, ref: { kind: 'rc', id: e.id } });
    const said = (key, kind, id) => far.set(guidFor(base + key), { kind, id, ref: { kind, id } }), rc = model.state.rc, at = new Map();   // bars read from a file and placed by hand, corbels: the keys of ifc.js
    for (const w of model.state.genericWalls || []) said('gwall' + w.id, 'gwall', w.id); for (const w of model.state.masonry || []) said('masonry' + w.id, 'masonry', w.id); for (const [key, id] of coverKeys(model.state, built, true)) said(key, 'cover', id);
    for (const b of rc?.loose || []) said('loose' + b.id, 'rcbar', b.id); for (const c of model.state.corbels || []) if (c.host) said('rccorbel' + c.host.el + ':' + c.id, 'rc', c.host.el);
    for (const g of placedGroups(rc?.placed || [], BARS, rc?.settings)) for (let k = 0; k < g.polys.length; k++) { const i = at.get(g.recId) || 0; at.set(g.recId, i + 1); said('hand' + g.recId + ':' + i, 'rchand', g.recId); }
    return far; };
  return { idOf, refOf: (g) => back.get(g) || rest().get(g) || null, project: guidFor(base + 'project') };
}

/** The built parts of what is selected: a member's own, a connection's, a stair's. */
export function partsOf(built, refs) { const by = { member: new Set(), conn: new Set(), stair: new Set(), plant: new Set() }; for (const r of refs) by[r.kind]?.add(r.id); return new Set(built.parts.filter((p) => (p.conn ? by.conn.has(p.conn) : p.stair ? by.stair.has(p.stair) : p.plant ? by.plant.has(p.plant) : by.member.has(p.member))).map((p) => p.id)); }

/** A camera (mm) that looks at a point from above and one side, `far` away. */
export const lookingAt = (p, far = 2500) => { const d = [0.56, 0.7, -0.44], l = Math.hypot(...d), dir = d.map((v) => v / l), k = -dir[2] / Math.hypot(dir[0], dir[1]); const up = [dir[0] * k, dir[1] * k, Math.hypot(dir[0], dir[1])]; return { k: 'p', at: p.map((v, i) => Math.round(v - dir[i] * far)), dir, up, fov: 45 }; };

export function topicsFromClashes(clashes, { model, built, marks, by = '' }) {
  const ids = idsOf(model, built), pairs = new Map();
  for (const c of clashes) { const k = [c.aPart || c.a?.id, c.bPart || c.b?.id].sort().join('|'), o = pairs.get(k); if (!o) pairs.set(k, { c, n: 1 }); else { o.n++; if ((c.depth || 0) > (o.c.depth || 0)) o.c = c; } }
  const name = (part, ref) => (ref?.kind === 'footing' ? t('clash.footing') + ' ' + (marks.footingMark?.get(ref.id) || ref.id) : marks.partMark.get(part) || built.byId.get(part)?.name || (ref?.kind === 'bolt' || !part ? t('clash.bolt') : part));
  const size = (part) => { const p = built.byId.get(part); return p ? p.profileName : ''; }, guid = (part, ref) => (ref?.kind === 'footing' ? ids.idOf('footing', ref.id) : built.byId.has(part) ? ids.idOf('part', part) : null);
  return [...pairs].map(([k, { c, n }]) => {
    const a = name(c.aPart, c.a), b = name(c.bPart, c.b), depth = Math.round((c.depth || 0) * 10) / 10;
    return { id: guidOf(guidSeed(model.state) + 'clash' + k), title: t('bcf.clash.title', { a, b, where: c.at ? nodeName(model.state, c.at) : '' }).replace(/[\s,]+$/, ''), type: 'Clash', status: 'Open', by, text: t('bcf.clash.text', { a: [a, size(c.aPart)].filter(Boolean).join(' '), b: [b, size(c.bPart)].filter(Boolean).join(' '), depth, n }),
      views: c.at ? [{ id: guidOf(guidSeed(model.state) + 'view' + k), cam: lookingAt(c.at), pick: [guid(c.aPart, c.a), guid(c.bPart, c.b)].filter(Boolean) }] : [] };
  });
}

export function topicsFromProblems(problems, { model, built, by = '' }) {
  const ids = idsOf(model, built), out = new Map();
  for (const p of problems) {
    const ref = p.ref || '', id = guidOf(guidSeed(model.state) + 'problem' + ref + p.text), what = { m: 'member', j: 'conn', f: 'footing', s: 'stair' }[ref[0]], at = what ? anchorOf(model.state, { kind: what, id: ref }) : null;
    const pick = what === 'footing' ? [ids.idOf('footing', ref)] : what ? [...partsOf(built, [{ kind: what, id: ref }])].slice(0, 40).map((q) => ids.idOf('part', q)) : [];
    out.set(id, { id, title: p.text.length > 90 ? p.text.slice(0, 88) + '…' : p.text, type: 'Issue', status: 'Open', by, text: p.text, views: at ? [{ id: guidOf(guidSeed(model.state) + 'view' + ref + p.text), cam: lookingAt(at), pick }] : [] });
  }
  return [...out.values()];
}
