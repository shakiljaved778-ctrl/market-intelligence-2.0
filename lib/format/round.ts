/**
 * One rounding rule for displayed percentages (Mizaan 2.0, audit #22): round
 * half away from zero to `dp` places, with a small epsilon so binary floats
 * such as 1.005 round as written. PURE.
 */
export function roundHalfAway(x: number, dp = 2): number {
  const f = 10 ** dp;
  return (Math.sign(x) * Math.round(Math.abs(x) * f + 1e-9)) / f;
}

/** The average of values as displayed (each rounded first), so a group's average reconciles with its tiles. */
export function displayedAverage(values: readonly number[], dp = 2): number {
  if (values.length === 0) return 0;
  const shown = values.map((v) => roundHalfAway(v, dp));
  return roundHalfAway(shown.reduce((a, b) => a + b, 0) / shown.length, dp);
}
