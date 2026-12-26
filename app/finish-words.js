/* SPDX-License-Identifier: Apache-2.0 */
/**
 * finish-words.js — what a finish written by hand says of zinc. No DOM. The text is free, in English or Spanish, so what is read is shown with it wherever it is used (paint-notes.js).
 *
 *   zincOf(text) → { zinc, coat }   zinc: it is to be galvanized; coat: it says that the piece gets some finish at all. "No galvanizar" alone says neither: the piece may be painted or not
 *
 * A "no" counts only when it is about the galvanizing: "Galvanized, no paint" is galvanized, "No paint or galvanizing" is not. Where one place says it is and another that it is not, it is.
 * What is looked at is the text without its accents and in small letters.
 */
const NOT = "(?:no|not|non|never|without|sin|ni|nor|nunca|tampoco|jamas|cannot|dont|[a-z]+n't|avoid|omit|exempt|free|instead of|rather than|exent[oa]s?|libres?|evitar|evite|evitese|omitir|omita|prohibido|en vez|en lugar)";
/** Words that may stand between the "no" and the galvanizing and leave it about that. */
const SMALL = '(?:be|been|being|is|are|was|were|will|shall|should|must|may|to|do|does|any|a|an|the|of|from|by|for|with|need|needs|needed|require|requires|required|have|has|had|get|gets|use|used|using|apply|applied|hot|dip|dipped|hot-dip|coat|coating|finish|bath|process|se|lo|la|le|el|las|los|un|una|de|del|en|por|al|con|para|es|son|sea|sean|sera|seran|va|van|vaya|ir|ira|iran|ser|sido|estar|esta|estan|estara|estaran|este|esten|debe|deben|debera|deberan|puede|pueden|podra|podran|lleva|llevan|llevar|llevara|llevaran|requiere|requieren|requerir|requerira|necesita|necesitan|necesitara|hacer|hace|hara|hay|habra|que|usar|usa|usan|usara|use|usen|utilizar|aplicar|aplica|aplicara|aplique|apliquen|dar|recibe|recibira|incluye|incluir|bano|capa|recubrimiento|caliente|inmersion|proceso|ningun|ninguno|tipo|acabado)';
const GAP = '[\\s\\-–]+', GALV = '[\\p{L}-]*galv\\p{L}*\\.?', OVER = '(?=\\s*(?:[),;!]|\\.(?!\\s*\\d)|$))';   // OVER: nothing is said after it; "no. 5" is a number
const NONE = [
  `(?<!\\p{L})${NOT}${GAP}(?:${SMALL}${GAP})*${GALV}`,   // "no … galvanizing"
  `(?:^|[,.;:(])\\s*(?:s/|w/o)\\s*(?:${SMALL}${GAP})*${GALV}`,   // "s/ galvanizar"; in "pintura s/ galvanizado" it means on
  `(?<!\\p{L})${NOT}${GAP}(?:[\\p{L}]+${GAP}){1,3}(?:or|nor|o|u|ni)${GAP}(?:${SMALL}${GAP})*${GALV}`,   // "no paint or galvanizing"
  `(?<!\\p{L})(?:un-?|non[-\\s]?)galv\\p{L}*`,
  `(?<!\\p{L})${GALV}[\\s?:=(\\-–]*\\b(?:no|none|not|ninguno|n/a)${OVER}`,   // "galvanized: no"
  `(?<!\\p{L})${GALV}[\\s?:=(\\-–]*\\b(?:is |are |es |esta )?(?:isn't (?:required|needed)|not (?:required|needed|necessary|applicable|applied)|no (?:es |se )?(?:requerido|requiere|necesario|necesita|aplica|aplicable|lleva|usa)|innecesario|unnecessary)(?!\\p{L})`,
].map((s) => new RegExp(s, 'giu')), LEFT = new RegExp(`(?<!\\p{L})(?!(?:coat|coating|finish|capa|recubrimiento)(?!\\p{L}))(?:${SMALL}|it|not?)(?!\\p{L})`, 'giu');   // LEFT: what may be over of such a phrase and says nothing

export function zincOf(text) {
  const all = String(text || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘`´]/g, "'").replace(/_/g, ' ').toLowerCase(), rest = NONE.reduce((s, r) => s.replace(r, ' '), all);
  return { zinc: /galv/.test(rest), coat: /[\p{L}\d]/u.test(rest.replace(LEFT, ' ')) };
}
