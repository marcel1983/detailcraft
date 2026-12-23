/* SPDX-License-Identifier: Apache-2.0 */
/**
 * numbering.js — the mark prefixes of each family and the numbering scheme a model can carry. No DOM.
 *
 * Part marks: b beam, c column, br brace, st stair stringer, p plate, a a connection's angle, hr guard rail, ld ladder.
 * Assembly marks: B, C, BR, ST, P, A, HR, LD. A scheme (state.numbering.scheme) changes any of these prefixes and pads
 * the number with zeros, for an office or a region that numbers its drawings its own way:
 *   { part: { plate: 'PL-' }, asm: { column: 'C-' }, pad: 2 }  →  PL-01, C-01
 * What a scheme cannot say (start numbers, series of their own, what makes two pieces equal …) is in the project's mark rules: mark-rules.js.
 * A prefix starts with a letter and has 1 to 6 letters, digits, '-', '.' or '_'; pad is 0 to 4. Anything else is dropped.
 */
export const PART_PREFIX = Object.freeze({ beam: 'b', column: 'c', brace: 'br', stringer: 'st', plate: 'p', angle: 'a', hr: 'hr', ld: 'ld' });   // 0.13 FX.745: hr guard rails, ld ladders (a part's `markAs`)
export const ASM_PREFIX = Object.freeze({ beam: 'B', column: 'C', brace: 'BR', stringer: 'ST', plate: 'P', angle: 'A', hr: 'HR', ld: 'LD' });
export const PREFIX_RE = /^[A-Za-z][A-Za-z0-9._-]{0,5}$/;
/** Any mark a scheme can give, with its phase or without: a prefix as above and a number. */
export const MARK_RE = /^(\d{1,3}-)?[A-Za-z][A-Za-z0-9._-]{0,5}\d{1,6}$/;
/** Any mark the project's rules can give (mark-rules.js): the prefix may be left out, and a separator may follow it. */
export const RULE_MARK_RE = /^(\d{1,3}-)?([A-Za-z][A-Za-z0-9._-]{0,6})?\d{1,6}$/;

/** A scheme as read from a file or a form: only valid prefixes of known families and a pad of 0 to 4; null when nothing is left. */
export function cleanScheme(o) {
  if (!o || typeof o !== 'object') return null;
  const pre = (src, base) => {
    const out = {};
    for (const k of Object.keys(base)) { const v = src && typeof src[k] === 'string' ? src[k].trim() : ''; if (PREFIX_RE.test(v)) out[k] = v; }
    return out;
  };
  const part = pre(o.part, PART_PREFIX), asm = pre(o.asm, ASM_PREFIX), pad = Number.isInteger(o.pad) && o.pad >= 0 && o.pad <= 4 ? o.pad : 0;
  return Object.keys(part).length || Object.keys(asm).length || pad ? { part, asm, pad } : null;
}
