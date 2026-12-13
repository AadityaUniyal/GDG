/** Academic terms run July to June, written "2026-27". */
export function academicTerm(date: Date): string {
  const y = date.getUTCFullYear();
  const start = date.getUTCMonth() >= 6 ? y : y - 1; // July = month 6
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
