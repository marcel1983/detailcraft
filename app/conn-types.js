/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only */
/** conn-types.js: the types of node a connection can be at, and the commands (conn-kinds.js connectOrder) that go at each: what a rule for it may choose (conn-rules.js, conn-index.js). No DOM, and no import. */
export const NODE_TYPES = Object.freeze(['foot', 'head', 'column', 'girder', 'line', 'corner', 'brace', 'over', 'concrete']);
export const TYPE_KINDS = Object.freeze({
  foot: ['baseplate'], head: ['capplate', 'hatplate'], column: ['endplates', 'sheartabs', 'clipangles', 'tee', 'moments', 'weldflanges'], girder: ['endplates', 'sheartabs', 'clipangles', 'tee'],
  line: ['splice', 'turnbuckle'], corner: ['mitre'], brace: ['gusset', 'bracing'], over: ['purlins', 'joistseat'], concrete: ['embed'],
});
