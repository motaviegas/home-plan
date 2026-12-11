/**
 * Lengths as the editor shows them.
 *
 * The plan's canvas unit is one centimetre: a wall 300 units long is 3 m of
 * wall, an ordinary door 60 units wide is 60 cm. That is what the editor shows
 * and what its dimension fields accept once `units` says so.
 *
 * Every stored length stays in canvas units whatever unit is chosen. `units`
 * only changes what a person reads and types, so a plan saved in centimetres
 * still holds its centimetres after a switch to inches, and no value moves
 * because the display did.
 */
import type { LengthUnit } from "./types";

/** How many centimetres one of each unit is. */
export const CM_PER_LENGTH_UNIT: Record<LengthUnit, number> = {
  mm: 0.1,
  cm: 1,
  m: 100,
  in: 2.54,
  ft: 30.48,
};

/** Decimal places a unit is read and typed with — mm precision in every case. */
export function lengthDecimals(unit: LengthUnit): number {
  return unit === "cm" ? 1 : unit === "in" ? 2 : 3;
}

/** cm → the chosen unit, exactly. */
export function lengthToUnit(cm: number, unit: LengthUnit): number {
  return cm / CM_PER_LENGTH_UNIT[unit];
}

/**
 * The chosen unit → cm, rounded to a thousandth of a centimetre so a display
 * round trip cannot leave float noise behind in the stored value.
 */
export function lengthFromUnit(value: number, unit: LengthUnit): number {
  const cm = value * CM_PER_LENGTH_UNIT[unit];
  return Number.isFinite(cm) ? Math.round(cm * 1000) / 1000 : cm;
}

/** cm → the number a form box shows: the chosen unit, rounded for typing. */
export function displayLength(cm: number, unit: LengthUnit): number {
  const v = lengthToUnit(cm, unit);
  if (!Number.isFinite(v)) return v;
  const f = 10 ** lengthDecimals(unit);
  return Math.round(v * f) / f;
}

/** One number, with no trailing zeros: 3, 0.6, 1.25. */
export function formatNumber(value: number, decimals: number): string {
  if (!Number.isFinite(value)) return "—";
  const f = 10 ** decimals;
  return String(Math.round(value * f) / f);
}

/** A length and its unit, as a person reads it: `3 m`, `60 cm`, `23.62 in`. */
export function formatLength(cm: number, unit: LengthUnit): string {
  return `${formatNumber(lengthToUnit(cm, unit), lengthDecimals(unit))} ${unit}`;
}

/** True for the two imperial units, so a caller can name the family. */
export function isImperialUnit(unit: LengthUnit): boolean {
  return unit === "in" || unit === "ft";
}
