/** Pretty-print sorted 1-based line numbers as `L1, L3–5, L9`. */
export function formatLineRanges(lines: number[]): string {
  const sorted = [...new Set(lines)].sort((a, b) => a - b);
  if (sorted.length === 0) return "—";

  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    const start = sorted[i]!;
    let end = start;
    while (i + 1 < sorted.length && sorted[i + 1]! === end + 1) {
      i++;
      end = sorted[i]!;
    }
    parts.push(start === end ? `L${start}` : `L${start}–${end}`);
    i++;
  }
  return parts.join(", ");
}
