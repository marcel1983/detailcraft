/* SPDX-License-Identifier: Apache-2.0 */
/**
 * replay.mjs — the edits of a journal put on a model that nobody works in: for the versions (room.mjs modelAt), the lists of changes and the history (history.mjs).
 *
 *   const put = replayer(model);   put(edit)      one after another, each on the model as the one before left it
 *
 * live.apply does the same and also keeps the steps for undoing in order. Nobody undoes here, and in a model of some thousand pieces that takes a hundred times as long as the edit itself.
 */
import { createLive, putSteps } from '../app/live.js';

export function replayer(m) {
  const live = createLive(() => m);
  return (e) => {
    if (e.whole !== undefined) return void m.load(e.whole);
    putSteps(m.state, e.ops); const texts = e.ops.flatMap((op) => (op.o === 'g' && Array.isArray(op.texts) ? op.texts : [])); if (texts.length) live.give(texts);
  };
}
