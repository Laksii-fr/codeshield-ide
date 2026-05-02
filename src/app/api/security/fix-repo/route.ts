import fs from "fs/promises";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { openaiChatJson } from "@/lib/openai-json";
import { assertValidFullName } from "@/lib/workspace";
import { safeResolveInsideRepo } from "@/lib/resolve-repo-path";
import { llmChangedLineNumbers } from "@/lib/llm-change-lines";
import type { RepoReportVulnerability } from "@/types/repo-security-report";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_FILE_CHARS = 120_000;
const MAX_FILES_PER_REQUEST = 40;

function normPath(p: string) {
  return p.replace(/\\/g, "/").replace(/^\/+/, "");
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return Boolean(x) && typeof x === "object";
}

function parseVuln(v: unknown): RepoReportVulnerability | null {
  if (!isRecord(v)) return null;
  const vulnerability_type =
    typeof v.vulnerability_type === "string"
      ? v.vulnerability_type
      : typeof v.vulnerability_type === "number"
        ? String(v.vulnerability_type)
        : "";
  if (!vulnerability_type.trim()) return null;
  const start_line = Number(v.start_line);
  const end_line = Number(v.end_line);
  return {
    vulnerability_type: vulnerability_type.slice(0, 400),
    severity: String(v.severity ?? "Medium").slice(0, 32),
    file_path: typeof v.file_path === "string" ? v.file_path : "",
    start_line: Number.isFinite(start_line) ? start_line : 1,
    end_line: Number.isFinite(end_line) ? end_line : start_line,
    description: String(v.description ?? "").slice(0, 2000),
    code_snippet: String(v.code_snippet ?? "").slice(0, 1500),
    recommendation: String(v.recommendation ?? "").slice(0, 1500),
    cwe_id: String(v.cwe_id ?? ""),
    owasp_category: String(v.owasp_category ?? ""),
    vibe_coder_explanation: String(v.vibe_coder_explanation ?? "").slice(0, 1000),
  };
}

function mergeVulnsByFilePath(
  chunks: unknown[],
): Map<string, RepoReportVulnerability[]> {
  const map = new Map<string, RepoReportVulnerability[]>();
  for (const raw of chunks) {
    if (!isRecord(raw)) continue;
    const fp =
      typeof raw.file_path === "string"
        ? normPath(raw.file_path)
        : "";
    if (!fp) continue;
    const arr = Array.isArray(raw.vulnerabilities)
      ? raw.vulnerabilities
      : [];
    const list = map.get(fp) ?? [];
    for (const item of arr) {
      const v = parseVuln(item);
      if (v) list.push(v);
    }
    map.set(fp, list);
  }
  return map;
}

function dedupeVulns(vulns: RepoReportVulnerability[]): RepoReportVulnerability[] {
  const seen = new Set<string>();
  const out: RepoReportVulnerability[] = [];
  for (const v of vulns) {
    const k = `${Math.floor(v.start_line)}:${v.vulnerability_type}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

function vulnListForPrompt(vulns: RepoReportVulnerability[]): string {
  return vulns
    .map((v, i) => {
      const lines = `lines ${Math.max(1, Math.floor(v.start_line))}–${Math.max(
        Math.floor(v.start_line),
        Math.floor(v.end_line),
      )}`;
      return [
        `--- Issue ${i + 1} ---`,
        `Type: ${v.vulnerability_type}`,
        `Severity: ${v.severity}`,
        `${lines}`,
        `Description: ${v.description}`,
        v.recommendation ? `Recommendation: ${v.recommendation}` : null,
        v.vibe_coder_explanation
          ? `Guidance: ${v.vibe_coder_explanation}`
          : null,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

async function fixFileWithOpenAi(
  relativePath: string,
  code: string,
  vulns: RepoReportVulnerability[],
): Promise<string> {
  const fixed = await openaiChatJson({
    system: `You are a senior security engineer. The user sends one source file and a numbered list of ALL security issues found in that file.
Return ONLY the complete corrected file as plain text — no markdown fences, no commentary before or after.
Remediate every listed issue. Preserve imports, unrelated code, and formatting where possible.
If two issues overlap, resolve both safely.`,
    user: [
      `File path: ${relativePath}`,
      "",
      "Issues to fix:",
      vulnListForPrompt(vulns),
      "",
      "Full file:",
      code.slice(0, MAX_FILE_CHARS),
    ].join("\n"),
    maxTokens: 16_384,
  });

  return fixed
    .replace(/^```[\w]*\n?/i, "")
    .replace(/\n?```$/i, "")
    .trim();
}

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      {
        error:
          "OPENAI_API_KEY is not set. Whole-repo fix uses OpenAI on the server.",
      },
      { status: 503 },
    );
  }

  let body: { repo?: string; chunks?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const chunksRaw = Array.isArray(body.chunks) ? body.chunks : [];

  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const byPath = mergeVulnsByFilePath(chunksRaw);
  const work: Array<{ path: string; vulns: RepoReportVulnerability[] }> = [];
  for (const [path, vulns] of byPath) {
    const deduped = dedupeVulns(vulns);
    if (deduped.length > 0) {
      work.push({ path, vulns: deduped });
    }
  }

  if (work.length === 0) {
    return NextResponse.json(
      { error: "No vulnerabilities in chunks to fix" },
      { status: 400 },
    );
  }

  work.sort((a, b) => a.path.localeCompare(b.path));
  const truncated = work.length > MAX_FILES_PER_REQUEST;
  const slice = work.slice(0, MAX_FILES_PER_REQUEST);

  const files: Array<{
    path: string;
    ok: boolean;
    error?: string;
    findingsFixed: number;
    /** 1-based lines in the written file that differ from pre-fix content (successful fixes only). */
    changedLines?: number[];
  }> = [];

  for (const { path, vulns } of slice) {
    let abs: string;
    try {
      abs = safeResolveInsideRepo(repo, path).abs;
    } catch {
      files.push({
        path,
        ok: false,
        error: "Invalid path",
        findingsFixed: vulns.length,
      });
      continue;
    }

    let st;
    try {
      st = await fs.stat(abs);
    } catch {
      files.push({
        path,
        ok: false,
        error: "File not found",
        findingsFixed: vulns.length,
      });
      continue;
    }

    if (!st.isFile()) {
      files.push({
        path,
        ok: false,
        error: "Not a file",
        findingsFixed: vulns.length,
      });
      continue;
    }

    let content: string;
    try {
      content = await fs.readFile(abs, "utf-8");
    } catch {
      files.push({
        path,
        ok: false,
        error: "Could not read file",
        findingsFixed: vulns.length,
      });
      continue;
    }

    if (content.length > MAX_FILE_CHARS) {
      files.push({
        path,
        ok: false,
        error: `File larger than ${MAX_FILE_CHARS} characters; skipped`,
        findingsFixed: vulns.length,
      });
      continue;
    }

    try {
      const fixedCode = await fixFileWithOpenAi(path, content, vulns);
      if (!fixedCode) {
        throw new Error("Empty fix from model");
      }
      const changedLines = llmChangedLineNumbers(content, fixedCode);
      await fs.writeFile(abs, fixedCode, "utf-8");
      files.push({
        path,
        ok: true,
        findingsFixed: vulns.length,
        changedLines,
      });
    } catch (e) {
      files.push({
        path,
        ok: false,
        error: e instanceof Error ? e.message : "Fix failed",
        findingsFixed: vulns.length,
      });
    }
  }

  const okPaths = files.filter((f) => f.ok).map((f) => f.path);
  const failed = files.filter((f) => !f.ok).length;

  return NextResponse.json({
    ok: true,
    files,
    fixedFileCount: okPaths.length,
    failedFileCount: failed,
    truncated,
    truncatedRemaining: truncated ? work.length - MAX_FILES_PER_REQUEST : 0,
    /** Paths successfully written — client clears matching scan chunks and reloads editor. */
    fixedPaths: okPaths,
  });
}
