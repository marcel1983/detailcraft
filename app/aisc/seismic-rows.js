/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/seismic-rows.js — the kinds of row the checks of the prequalified connections share. No DOM, no import.
 *
 *   DUCTILE  the factor of a ductile limit state, 358-22 2.4.1; BRITTLE that of the others. (The second number of each is never used: these rows are of LRFD.)
 *   most(C, dim, eq, v, limit, unit) · least(…)    a size against the limits of the prequalification; `dim`: which one (texts aisc.pl.dim-<dim>)
 *   count(C, what, eq, has, need)                  something there has to be (texts aisc.pl.has-<what>): how many are there, and how many there must be
 */
export const DUCTILE = [1, 1.5], BRITTLE = [0.9, 1.67];
export const PER = { note: 'per-100', vars: { mm: { l: 100 } } };   // welds that go by the length are worked out for 100 mm
export const most = (C, dim, eq, v, limit, unit = 'mm') => C.R.limit('preqMax', 'dim-' + dim, eq, v, limit, { unit });
export const least = (C, dim, eq, v, limit, unit = 'mm') => C.R.limit('preqMin', 'dim-' + dim, eq, v, limit, { unit, least: true });
export const count = (C, what, eq, has, need = 1) => C.R.limit('preqCount', 'has-' + what, eq, Number(has), need, { least: true });
