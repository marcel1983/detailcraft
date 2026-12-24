/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sixteen.js — does a model hold something that a build before file version 16 does not know? One place for all of it. No DOM.
 *
 *   newerConn(c) → boolean         a connection or a template: slotted holes, bolt tightening, the newer end plates and splices (conn-slots.js), what is said of the
 *                                  concrete round its anchors, an embedded plate (anchor/uses.js), welded miters, beam flanges on a tube, turned haunches, stiffeners at a haunch,
 *                                  bolts by the table of their standard (bolt-rule.js)
 *   usesSixteen(state) → boolean   those of a model, its stairs, and members with a cut of any shape (block-cut.js): model.js writes version 16 only then, so that every other model saves the same file as before
 */
import { newerFile } from './conn-slots.js';
import { usesMiterWeld } from './conn-miterweld.js';
import { usesTubeFlange } from './conn-tubeflange.js';
import { usesHaunchTurn } from './conn-haunch.js';
import { usesStiffHaunch } from './conn-stiff.js';
import { carves } from './block-cut.js';
import { usesAnchors, castConn } from './anchor/uses.js';
import { usesBoltStd } from './bolt-rule.js';

export const newerConn = (c) => newerFile(c) || castConn(c) || usesMiterWeld(c) || usesTubeFlange(c) || usesHaunchTurn(c) || usesStiffHaunch(c) || usesBoltStd(c);
export const usesSixteen = (s) => (s.connections || []).some(newerConn) || (s.connTemplates || []).some(newerConn) || (s.stairs || []).some((x) => x.boltStd) || (s.gens || []).some((g) => g.boltStd && Object.keys(g.made.b).length) || (s.members || []).some(carves) || usesAnchors(s);
