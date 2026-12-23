/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-step.js — a STEP file (AP203, AP214, AP242) as a reference model (rmod-flat.js). The faces are read by ./step (cc-step, a copy of the one in tests/lib/step: a test holds them equal).
 * A solid with faces that could not be read is shown without them and marked `bad`; solids given as a tree of primitives, which that reader does not build, are named and left out. No DOM.
 *
 *   readStepModel(bytes, { limits, until }) → flat in mm + { kind: 'step', version, unitMm: 1, unitName }
 */
import { readStep } from './step/read.js';
import { flatBuilder, RmError, LIMITS } from './rmod-flat.js';

const OF = { brep: 'Solid', faceted: 'Faceted solid', tessellated: 'Tessellated solid', surface: 'Surface' };   // i18n-ignore: rm.kind.* says them
export function readStepModel(bytes, { limits = LIMITS, until = Infinity } = {}) {
  let r;
  try { r = readStep(bytes, { tol: 0.5, light: true, most: { triangles: limits.tris, points: 20000, until } }); }
  catch (e) {
    const c = String(e?.code || ''); if (/too_slow/.test(c)) throw new RmError('slow', { s: limits.seconds }); if (e?.trees?.length) throw new RmError('step-tree');
    if (/too_many_triangles|too_many_faces/.test(c)) throw new RmError('tris', { max: limits.tris }); if (/too_many/.test(c)) throw new RmError('pieces', { max: limits.pieces });
    throw new RmError(/no_solids|no_faces/.test(c) ? 'step-none' : 'step');
  }
  const B = flatBuilder({ limits, until }); let holes = 0;
  if (r.solids.length > limits.pieces) throw new RmError('pieces', { max: limits.pieces });
  for (const s of r.solids) {
    const c = s.color || s.colour || (s.faceColors || s.faceColours || []).find(Boolean); if (s.failedFaces) holes++;
    B.piece({ name: s.name || '', key: s.name || OF[s.kind], type: OF[s.kind] || s.kind, bad: s.failedFaces > 0, sets: s.failedFaces ? [B.set('', [['Faces', s.faces], ['Faces not read', s.failedFaces]])] : [] });   // i18n-ignore
    B.part(s.positions, s.indices, { rgb: c ? c.slice(0, 3).map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))) : null });
    if (!B.end()) B.note('empty', s.name || ''); B.tick();
  }
  if (holes) B.note('holes', '', holes);
  for (const t of r.trees || []) B.note('tree', t.name || '');
  if (!B.pieces) throw new RmError(B.odd() ? 'numbers' : 'step-none');
  return B.finish({ kind: 'step', version: r.schema === 'other' ? r.schemaName || '' : r.schema, unitMm: 1, unitName: Math.abs(r.unitMm - 1) < 1e-9 ? 'mm' : Math.abs(r.unitMm - 1000) < 1e-6 ? 'm' : Math.abs(r.unitMm - 25.4) < 1e-6 ? 'in' : Math.abs(r.unitMm - 304.8) < 1e-3 ? 'ft' : '', axes: [] });
}
