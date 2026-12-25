/* SPDX-License-Identifier: Apache-2.0 */
/**
 * msg-words.js — the words of a problem's message, for the titles of the groups in Problems. No DOM.
 *
 *   wordsOf(said, vars) → { name: text }      said: what the sentence is filled with, in words and rounded; vars: the check's own values. Those that are new or read otherwise.
 *
 * They go beside `vars` (msg.words) and not into them: what was accepted is known by the numbers of `vars` (problems.js fingerprint), which stay as they are.
 */
export const wordsOf = (said, vars = {}) => Object.fromEntries(Object.entries(said).filter(([k, v]) => v !== undefined && v !== null && v !== '' && (v !== vars?.[k])).map(([k, v]) => [k, String(v)]));
