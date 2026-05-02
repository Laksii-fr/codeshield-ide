import { diffLines } from "diff";

/** How many logical lines are in a diff chunk `value` (handles trailing newline). */
function lineCountInChunk(value: string): number {
  if (value === "") return 0;
  const lines = value.split(/\r?\n/);
  if (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return lines.length;
}

/**
 * 1-based line numbers in `newText` that were added or replaced vs `oldText`
 * (suitable for highlighting the post-LLM buffer).
 */
export function llmChangedLineNumbers(oldText: string, newText: string): number[] {
  if (oldText === newText) return [];
  const parts = diffLines(oldText, newText);
  const highlighted = new Set<number>();
  let newLine = 1;

  for (const part of parts) {
    const n = lineCountInChunk(part.value);
    if (n === 0) continue;

    if (part.added) {
      for (let i = 0; i < n; i++) highlighted.add(newLine + i);
      newLine += n;
    } else if (part.removed) {
      /* only exists in old text */
    } else {
      newLine += n;
    }
  }

  return [...highlighted].sort((a, b) => a - b);
}
