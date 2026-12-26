/* SPDX-License-Identifier: Apache-2.0 */
/**
 * finish-words.js — what a finish written by hand says of zinc. No DOM. The text is free, in English or Spanish, so what is read is shown with it wherever it is used (paint-notes.js).
 *
 *   zincOf(text) → { zinc, coat }   zinc: it is to be galvanized; coat: it says that the piece gets some finish at all. "No galvanizar" alone says neither: the piece may be painted or not
 *
 * A "no" counts only when it is about the galvanizing: "Galvanized, no paint" is galvanized, "No paint or galvanizing" is not. Where one place says it is and another that it is not, it is.
 */
const NOT = '(?:no|not|non|never|without|sin|ni|nor|nunca|don[\'’]?t|cannot)';
/** Words that may stand between the "no" and the galvanizing and leave it about that. */
const SMALL = '(?:be|been|is|are|to|do|does|any|a|the|need|needs|needed|require|requires|required|have|has|get|gets|hot|dip|dipped|se|lo|la|el|las|los|de|del|en|por|al|es|son|va|van|ir|ser|estar|está|esta|debe|deben|deberá|debera|puede|pueden|lleva|llevan|llevar|requiere|requieren|necesita|necesitan|hacer|hay|que|caliente|inmersión|inmersion|proceso|ningún|ningun|tipo|acabado|hot-dip)';
const GAP = '[\\s\\-–]+', GALV = '[\\p{L}-]*galv\\p{L}*\\.?';
// "no … galvanizing"; "no paint or galvanizing"; "ungalvanized"; "galvanized: no"
const NONE = [
  `(?<!\\p{L})${NOT}${GAP}(?:${SMALL}${GAP})*${GALV}`,
  `(?<!\\p{L})${NOT}${GAP}(?:[\\p{L}]+${GAP}){1,3}(?:or|nor|o|u|ni)${GAP}(?:${SMALL}${GAP})*${GALV}`,
  `(?<!\\p{L})(?:un|non)galv\\p{L}*`,
  `(?<!\\p{L})${GALV}\\s*[:=(\\-–]\\s*(?:no|none|not required|not needed|n/a|no requerido|no requiere|no se requiere|no aplica|no lleva)(?=\\s*(?:[).,;]|$))`,
  `(?<!\\p{L})${GALV}\\s+(?:is |es )?(?:not required|not needed|no requerido|no requiere|no se requiere|no aplica)(?!\\p{L})`,
].map((s) => new RegExp(s, 'giu')), LEFT = new RegExp(`(?<!\\p{L})(?:${SMALL}|it|not?)(?!\\p{L})`, 'giu');   // LEFT: what may be over of such a phrase and says nothing

export function zincOf(text) {
  const all = String(text || ''), rest = NONE.reduce((s, r) => s.replace(r, ' '), all);
  return { zinc: /galv/i.test(rest), coat: /[\p{L}\d]/u.test(rest.replace(LEFT, ' ')) };
}
