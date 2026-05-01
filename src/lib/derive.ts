/**
 * Heuristics that turn raw engine fields into UI-friendly judgments.
 * Kept centralised so the same rules apply across the app.
 */

const NEG = /\b(no |not |lacks|missing|silent|undefined|placeholder|exceed|consider|exposed|unecon)/;
const POS = /\b(standard|fair|strong|balanced|protect|reasonable)/;

/** Classify a clause as OK or needing review based on its implications text. */
export function deriveClauseOk(implications: string | null | undefined): boolean {
  const t = (implications ?? "").toLowerCase();
  return POS.test(t) && !NEG.test(t);
}
