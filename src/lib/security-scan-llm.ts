import { openaiChatJson } from "@/lib/openai-json";
import {
  SENIOR_EXPERT_ROLE,
  VIBE_CODER_SYSTEM_GUIDANCE,
  VULNERABILITY_FOCUS_CHECKLIST,
} from "@/lib/security-prompts";
import type { SecurityFinding, SecuritySeverity } from "@/types/security";

function isSeverity(s: unknown): s is SecuritySeverity {
  if (typeof s !== "string") return false;
  const v = s.toLowerCase();
  return (
    v === "critical" ||
    v === "high" ||
    v === "medium" ||
    v === "low" ||
    v === "info"
  );
}

function normalizeSeverity(raw: unknown): SecuritySeverity {
  if (typeof raw !== "string") return "medium";
  const v = raw.toLowerCase();
  if (v === "informational") return "info";
  if (isSeverity(v)) return v;
  return "medium";
}

function parseFindingsJson(raw: string): unknown[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Invalid JSON from model");
    parsed = JSON.parse(m[0]);
  }
  if (Array.isArray(parsed)) return parsed;
  if (
    parsed &&
    typeof parsed === "object" &&
    "findings" in parsed &&
    Array.isArray((parsed as { findings: unknown }).findings)
  ) {
    return (parsed as { findings: unknown[] }).findings;
  }
  return [];
}

function normalizeFinding(
  item: unknown,
  index: number,
  lines: string[],
  maxLineInPrompt: number,
): SecurityFinding | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  const lineNum = Number(o.line);
  const lineCount = lines.length;
  const upper = Math.min(lineCount, maxLineInPrompt);
  if (!Number.isFinite(lineNum) || lineNum < 1 || lineNum > upper) {
    return null;
  }
  const title = String(o.title ?? "Security issue").slice(0, 240);
  const description = String(o.description ?? "").slice(0, 4000);
  const ruleIdRaw = o.ruleId != null ? String(o.ruleId) : `llm_finding_${index}`;
  const ruleId = ruleIdRaw.replace(/\s+/g, "_").slice(0, 96);
  const severity = normalizeSeverity(o.severity);
  const recommendation =
    typeof o.recommendation === "string" ? o.recommendation.slice(0, 2000) : undefined;

  const lineLen = Math.max(1, (lines[lineNum - 1] ?? "").length);
  let wholeLine = Boolean(o.wholeLine);
  let startColumn = Number(o.startColumn);
  let endColumn = Number(o.endColumn);
  if (!wholeLine && (!Number.isFinite(startColumn) || !Number.isFinite(endColumn))) {
    wholeLine = true;
  }
  if (wholeLine) {
    startColumn = 1;
    endColumn = lineLen;
  } else {
    startColumn = Math.max(1, Math.floor(startColumn));
    endColumn = Math.max(startColumn, Math.floor(endColumn));
    endColumn = Math.min(endColumn, lineLen);
    startColumn = Math.min(startColumn, endColumn);
  }

  const id = `llm:${lineNum}:${index}:${ruleId}`;
  return {
    id,
    ruleId,
    line: lineNum,
    startColumn,
    endColumn,
    title,
    description,
    wholeLine,
    severity,
    recommendation,
  };
}

/**
 * Uses OpenAI to analyze numbered source lines and return structured findings (1-based lines/columns for Monaco).
 */
export async function scanSourceWithOpenAI(content: string): Promise<SecurityFinding[]> {
  const lines = content.split(/\r?\n/);
  if (lines.length === 0) return [];

  const maxChars = 95_000;
  let numbered = "";
  let linesAudited = 0;
  for (let i = 0; i < lines.length; i++) {
    const piece = `${i + 1}\t${lines[i]}\n`;
    if (numbered.length + piece.length > maxChars) break;
    numbered += piece;
    linesAudited = i + 1;
  }
  if (linesAudited === 0 && lines.length > 0) {
    numbered = `1\t${lines[0]}\n`;
    linesAudited = 1;
  }

  const system = `${SENIOR_EXPERT_ROLE}

${VULNERABILITY_FOCUS_CHECKLIST}

${VIBE_CODER_SYSTEM_GUIDANCE}

Respond with JSON only (no markdown fences). The JSON object must use this exact shape:
{"findings":[{"ruleId":"string","line":number,"title":"string","description":"string","severity":"critical"|"high"|"medium"|"low"|"info","wholeLine":boolean,"startColumn":number|null,"endColumn":number|null,"recommendation":"string"}]}

For each finding, tie "line" (and columns when used) to the exact vulnerable code in the input.

Rules:
- "line" is 1-based and must refer to a line number from the input (each input line starts with N<TAB>rest).
- Prefer "wholeLine": true unless you can give accurate 1-based "startColumn"/"endColumn" within that line.
- Use "ruleId" as a short snake_case identifier (e.g. sql_injection_risk).
- Keep descriptions concise (1–3 sentences). Add "recommendation" when helpful.
- High signal only — skip style and hypothetical issues with no basis in the code.
- If there are no issues: {"findings":[]}.
- At most 35 findings.`;

  const truncated =
    linesAudited < lines.length
      ? `\n\nOnly lines 1–${linesAudited} of ${lines.length} total lines are shown (size limit). Report findings only for line numbers you can see below.`
      : "";

  const user = `The following is the file to audit. Each line begins with its 1-based line number, a tab character, then the source text.
${truncated}

${numbered}`;

  const raw = await openaiChatJson({
    system,
    user,
    maxTokens: 4096,
    responseFormat: { type: "json_object" },
  });

  const arr = parseFindingsJson(raw);
  const out: SecurityFinding[] = [];
  for (let i = 0; i < arr.length; i++) {
    const f = normalizeFinding(arr[i], i, lines, linesAudited);
    if (f) out.push(f);
  }
  return out.sort(
    (a, b) => a.line - b.line || a.startColumn - b.startColumn,
  );
}
