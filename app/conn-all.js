/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-all.js — imports every file that defines a kind of connection or adds to one (conn-kinds.js). A model is read and built with this loaded.
 * A file that is not written yet is here already, empty, so that what fills it in edits that file only.
 */
import './connections.js';     // end plate, base plate, shear tab, clip angles, flange plates, splice, gusset, miter
import './purlin.js';
import './conn-bracing.js';    // braces at a beam and a column, on one gusset
import './conn-tee.js';        // a tee on the beam's web
import './conn-beamplate.js';  // moment plates from beam to beam over a girder
import './conn-embed.js';      // a plate cast into concrete, with a shear tab or a bracket on it
import './conn-capplate.js';   // a beam over the top of a column
import './conn-hatplate.js';   // a plate on a column with nothing over it
import './conn-joistseat.js';  // a joist's seat on a beam
import './conn-tierod.js';     // a clevis on a gusset, a turnbuckle between two bars
import './conn-shear.js';      // more ways to make shear tabs and clip angles
import './conn-miterweld.js';  // miters welded without plates, stiffeners in line with the other piece
import './conn-splice.js';     // more ways to make a splice
import './conn-moment.js';     // more ways to make a moment connection
import './conn-base.js';       // more ways to make a base plate
import './conn-slots.js';      // oversize and slotted holes, how bolts are tightened
import './bolt-rule.js';       // the length of every bolt by its own standard
import './conn-own.js';        // joints made with a connection of the user's
