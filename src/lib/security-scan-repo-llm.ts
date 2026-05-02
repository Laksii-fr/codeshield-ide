import { openaiChatJson } from "@/lib/openai-json";
import {
  SENIOR_EXPERT_ROLE,
  VIBE_CODER_SYSTEM_GUIDANCE,
  VULNERABILITY_FOCUS_CHECKLIST,
} from "@/lib/security-prompts";
import { scanSource } from "@/lib/security-scan";
import type { SecurityFinding } from "@/types/security";
import type { RepoReportVulnerability } from "@/types/repo-security-report";

function normalizeReportSeverity(raw: string): RepoReportVulnerability["severity"] {
  const s = raw.trim().toLowerCase();
  if (s === "critical") return "Critical";
  if (s === "high") return "High";
  if (s === "medium") return "Medium";
  if (s === "low") return "Low";
  if (s === "info" || s === "informational") return "Info";
  return "Medium";
}

function snippetForLines(
  content: string,
  startLine: number,
  endLine: number,
  maxChars = 4000,
): string {
  const lines = content.split(/\r?\n/);
  const from = Math.max(0, startLine - 1);
  const to = Math.min(lines.length, Math.max(startLine, endLine));
  const slice = lines.slice(from, to);
  let text = slice.map((l, i) => `${from + i + 1}: ${l}`).join("\n");
  if (text.length > maxChars) text = `${text.slice(0, maxChars)}\n…`;
  return text;
}

function findingsToReportVulns(
  findings: SecurityFinding[],
  filePath: string,
  content: string,
): RepoReportVulnerability[] {
  const lines = content.split(/\r?\n/);
  return findings.map((f) => {
    const endL = f.wholeLine ? f.line : f.line;
    const rawLine = lines[f.line - 1] ?? "";
    const startCol = Math.max(0, f.startColumn - 1);
    const endCol = Math.min(rawLine.length, f.endColumn);
    const focus =
      f.wholeLine || endCol <= startCol
        ? rawLine
        : rawLine.slice(startCol, endCol);
    const sev =
      f.severity === "critical"
        ? "Critical"
        : f.severity === "high"
          ? "High"
          : f.severity === "medium"
            ? "Medium"
            : f.severity === "low"
              ? "Low"
              : f.severity === "info"
                ? "Info"
                : "Medium";
    return {
      vulnerability_type: f.title,
      severity: sev,
      file_path: filePath,
      start_line: f.line,
      end_line: endL,
      description: f.description,
      code_snippet: focus || rawLine,
      recommendation: f.recommendation ?? "",
      cwe_id: "",
      owasp_category: "",
      vibe_coder_explanation: f.description,
    };
  });
}

function parseVulnsJson(raw: string): unknown[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return [];
    try {
      parsed = JSON.parse(m[0]);
    } catch {
      return [];
    }
  }
  if (Array.isArray(parsed)) return parsed;
  if (
    parsed &&
    typeof parsed === "object" &&
    "vulnerabilities" in parsed &&
    Array.isArray((parsed as { vulnerabilities: unknown[] }).vulnerabilities)
  ) {
    return (parsed as { vulnerabilities: unknown[] }).vulnerabilities;
  }
  return [];
}

function normalizeLlmVuln(
  item: unknown,
  filePath: string,
  maxLineInPrompt: number,
): RepoReportVulnerability | null {
  if (!item || typeof item !== "object") return null;
  const o = item as Record<string, unknown>;
  const type = String(o.vulnerability_type ?? o.title ?? "Issue").slice(0, 500);
  const start = Math.floor(Number(o.start_line ?? o.line ?? 1));
  const end = Math.floor(Number(o.end_line ?? o.start_line ?? o.line ?? start));
  if (!Number.isFinite(start) || start < 1 || start > maxLineInPrompt)
    return null;
  const endClamped = Math.min(
    maxLineInPrompt,
    Math.max(start, Number.isFinite(end) ? end : start),
  );
  return {
    vulnerability_type: type,
    severity: normalizeReportSeverity(String(o.severity ?? "Medium")),
    file_path: String(o.file_path || filePath).replace(/\\/g, "/"),
    start_line: start,
    end_line: endClamped,
    description: String(o.description ?? "").slice(0, 8000),
    code_snippet: String(o.code_snippet ?? "").slice(0, 8000),
    recommendation: String(o.recommendation ?? "").slice(0, 8000),
    cwe_id: String(o.cwe_id ?? "").slice(0, 64),
    owasp_category: String(o.owasp_category ?? "").slice(0, 120),
    vibe_coder_explanation: String(
      o.vibe_coder_explanation ?? o.description ?? "",
    ).slice(0, 8000),
  };
}

/**
 * OpenAI file-level audit returning report-shaped vulnerabilities (or heuristic if no API key / on failure).
 */
export async function auditFileForRepoReport(params: {
  content: string;
  filePath: string;
  useOpenAI: boolean;
}): Promise<RepoReportVulnerability[]> {
  const { content, filePath, useOpenAI } = params;
  const lines = content.split(/\r?\n/);
  const lineCount = lines.length;
  if (lineCount === 0) return [];

  if (!useOpenAI) {
    return findingsToReportVulns(scanSource(content), filePath, content);
  }

  const maxChars = 90_000;
  let numbered = "";
  let linesAudited = 0;
  for (let i = 0; i < lines.length; i++) {
    const piece = `${i + 1}\t${lines[i]}\n`;
    if (numbered.length + piece.length > maxChars) break;
    numbered += piece;
    linesAudited = i + 1;
  }
  if (linesAudited === 0) {
    numbered = `1\t${lines[0]}\n`;
    linesAudited = 1;
  }

  const truncated =
    linesAudited < lines.length
      ? `\n\nOnly lines 1–${linesAudited} of ${lines.length} are included (size limit). Only report issues in visible lines.`
      : "";

  const safePath = filePath.replace(/\\/g, "/").replace(/"/g, '\\"');

  const system = `${SENIOR_EXPERT_ROLE}

${VULNERABILITY_FOCUS_CHECKLIST}

For each vulnerability found, provide:
- vulnerability_type, severity (Critical, High, Medium, Low, or Info), exact line range, detailed description, vulnerable code_snippet, specific recommendation, CWE ID if applicable, OWASP Top 10 category if applicable, and vibe_coder_explanation.

${VIBE_CODER_SYSTEM_GUIDANCE}

Return JSON only (no markdown fences). The JSON object must be exactly: {"vulnerabilities":[...]}
Each vulnerability must use these keys (snake_case):
- "vulnerability_type": short title string
- "severity": one of Critical, High, Medium, Low, Info
- "file_path": must be exactly "${safePath}"
- "start_line": number (1-based, within the file)
- "end_line": number (1-based, >= start_line)
- "description": clear technical explanation
- "code_snippet": excerpt from the file showing the issue (quote the numbered lines when possible)
- "recommendation": concrete remediation steps
- "cwe_id": e.g. "CWE-79" or "" if unknown
- "owasp_category": e.g. "A03:2021-Injection" or "" if unknown
- "vibe_coder_explanation": plain-language summary for quick fixes (can include short examples)

If no vulnerabilities are found, return {"vulnerabilities":[]}.
Rules: high signal only; max 20 vulnerabilities; every start_line/end_line must refer to lines present in the input.`;

  const user = `File path (POSIX): ${filePath}
${truncated}

Numbered source (LINE<TAB>text):
${numbered}`;

  try {
    const raw = await openaiChatJson({
      system,
      user,
      maxTokens: 4096,
      responseFormat: { type: "json_object" },
    });
    const arr = parseVulnsJson(raw);
    const out: RepoReportVulnerability[] = [];
    for (const item of arr) {
      const v = normalizeLlmVuln(item, filePath, linesAudited);
      if (v) {
        if (!v.code_snippet) {
          v.code_snippet = snippetForLines(
            content,
            v.start_line,
            v.end_line,
            2500,
          );
        }
        v.file_path = filePath;
        out.push(v);
      }
    }
    if (out.length > 0) return out;
  } catch {
    /* fall through */
  }

  return findingsToReportVulns(scanSource(content), filePath, content);
}

export function aggregateSeverityCounts(vulns: RepoReportVulnerability[]) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const v of vulns) {
    const key = String(v.severity).toLowerCase();
    if (key === "critical") counts.critical++;
    else if (key === "high") counts.high++;
    else if (key === "medium") counts.medium++;
    else if (key === "low") counts.low++;
    else if (key === "info" || key === "informational") counts.info++;
    else counts.medium++;
  }
  const total = vulns.length;
  return {
    total_vulnerabilities: total,
    critical_count: counts.critical,
    high_count: counts.high,
    medium_count: counts.medium,
    low_count: counts.low,
    info_count: counts.info,
  };
}
