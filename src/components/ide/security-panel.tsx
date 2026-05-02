"use client";

import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import Link from "next/link";
import {
  FolderGit2,
  Loader2,
  ShieldAlert,
  Sparkles,
  UploadCloud,
  Wand2,
} from "lucide-react";
import { formatLineRanges } from "@/lib/format-line-ranges";
import type { RepoScanResultChunk } from "@/types/repo-security-report";
import type { SecurityFinding } from "@/types/security";

type RepoFixFileChange = {
  path: string;
  changedLines: number[];
};

function normRepoPath(p: string) {
  return p.replace(/\\/g, "/");
}

function lineRangeLabel(f: SecurityFinding): string {
  const end = f.endLine != null && f.endLine > f.line ? f.endLine : null;
  return end ? `L${f.line}–${end}` : `L${f.line}`;
}

function snippetAroundLine(code: string, line: number, context = 2): string {
  const lines = code.split(/\r?\n/);
  const i = line - 1;
  const from = Math.max(0, i - context);
  const to = Math.min(lines.length, i + context + 1);
  const slice = lines.slice(from, to);
  return slice
    .map((l, idx) => `${from + idx + 1}: ${l}`)
    .join("\n");
}

type Shell = {
  border: string;
  sideBarHeader: string;
  fg: string;
  fgMuted: string;
  fgDim: string;
  listHover: string;
};

export function IdeSecurityPanel({
  shell,
  code,
  openFile,
  fileScanFindings,
  setFileScanFindings,
  mergedFindings,
  repoScanChunks,
  onRepoScanComplete,
  onOpenRepoFile,
  onStripRepoVulnerability,
  onRepoFixAllComplete,
  onApplyFixedCode,
  repoFullName,
  reportsHref,
}: {
  shell: Shell;
  code: string;
  openFile: string | null;
  /** Findings from “Detect vulnerabilities” on the open buffer only. */
  fileScanFindings: SecurityFinding[];
  setFileScanFindings: Dispatch<SetStateAction<SecurityFinding[]>>;
  /** File-scan + repo-scan findings for the open file (editor + panel list). */
  mergedFindings: SecurityFinding[];
  /** Whole-repo scan chunks from the last successful scan (null = none yet). */
  repoScanChunks: RepoScanResultChunk[] | null;
  onRepoScanComplete?: (payload: { scanResults: unknown }) => void;
  onOpenRepoFile: (relativePath: string) => void;
  onStripRepoVulnerability: (
    filePath: string,
    startLine: number,
    title: string,
  ) => void;
  /** After a successful whole-repo fix, parent clears repo findings for fixed paths and reloads the open file if needed. */
  onRepoFixAllComplete?: (payload: { fixedPaths: string[] }) => void;
  onApplyFixedCode: (next: string) => void;
  /** `owner/repo` for whole-repo scan + reports. */
  repoFullName: string;
  /** e.g. `/ide/owner/repo/security` */
  reportsHref: string;
}) {
  const [scanning, setScanning] = useState(false);
  const [explainFor, setExplainFor] = useState<SecurityFinding | null>(null);
  const [explainText, setExplainText] = useState<string | null>(null);
  const [explainNote, setExplainNote] = useState<string | null>(null);
  const [explainLoading, setExplainLoading] = useState(false);
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [fixError, setFixError] = useState<string | null>(null);
  const [scanSource, setScanSource] = useState<string | null>(null);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [repoScanning, setRepoScanning] = useState(false);
  const [repoFixAllLoading, setRepoFixAllLoading] = useState(false);
  const [repoScanMessage, setRepoScanMessage] = useState<string | null>(null);
  const [repoScanError, setRepoScanError] = useState<string | null>(null);
  /** Per-file line diff from the last successful “Fix all repo issues”. */
  const [repoFixLastChanges, setRepoFixLastChanges] = useState<
    RepoFixFileChange[] | null
  >(null);
  const [pushGithubLoading, setPushGithubLoading] = useState(false);
  const [pushGithubMessage, setPushGithubMessage] = useState<string | null>(
    null,
  );
  const [pushGithubError, setPushGithubError] = useState<string | null>(null);
  const [pushCompareUrl, setPushCompareUrl] = useState<string | null>(null);

  const hasRepoVulnerabilities =
    repoScanChunks?.some((c) => c.vulnerabilities.length > 0) ?? false;

  const runScan = async () => {
    if (!openFile) return;
    setScanning(true);
    setFixError(null);
    setScanNote(null);
    setScanSource(null);
    try {
      const res = await fetch("/api/security/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setFileScanFindings(Array.isArray(data.findings) ? data.findings : []);
      setScanSource(
        typeof data.scanSource === "string" ? data.scanSource : null,
      );
      setScanNote(typeof data.scanNote === "string" ? data.scanNote : null);
    } catch (e) {
      setFileScanFindings([]);
      setFixError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const runRepoScan = async () => {
    if (!repoFullName) return;
    setRepoScanning(true);
    setRepoScanMessage(null);
    setRepoScanError(null);
    setRepoFixLastChanges(null);
    setPushGithubMessage(null);
    setPushGithubError(null);
    setPushCompareUrl(null);
    try {
      const res = await fetch("/api/security/scan-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: repoFullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      onRepoScanComplete?.({ scanResults: data.scanResults });
      const total =
        typeof data.totalVulnerabilities === "number"
          ? data.totalVulnerabilities
          : null;
      setRepoScanMessage(
        typeof data.scanId === "string"
          ? `Repository scan saved. Report id: ${data.scanId.slice(0, 8)}…${
              total != null ? ` · ${total} issue(s)` : ""
            }`
          : `Repository scan completed.${total != null ? ` · ${total} issue(s)` : ""}`,
      );
    } catch (e) {
      setRepoScanError(
        e instanceof Error ? e.message : "Repository scan failed",
      );
    } finally {
      setRepoScanning(false);
    }
  };

  const runFixWholeRepo = async () => {
    if (!repoFullName || !repoScanChunks || !hasRepoVulnerabilities) return;
    setRepoFixAllLoading(true);
    setFixError(null);
    setRepoFixLastChanges(null);
    try {
      const res = await fetch("/api/security/fix-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: repoFullName, chunks: repoScanChunks }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const fixedPathsRaw = Array.isArray(data.fixedPaths) ? data.fixedPaths : [];
      const fixedPaths = fixedPathsRaw.map((p: unknown) =>
        typeof p === "string" ? normRepoPath(p) : "",
      ).filter(Boolean);
      onRepoFixAllComplete?.({ fixedPaths });

      const n =
        typeof data.fixedFileCount === "number"
          ? data.fixedFileCount
          : fixedPaths.length;
      const failed =
        typeof data.failedFileCount === "number" ? data.failedFileCount : 0;
      const truncated = Boolean(data.truncated);
      let msg = `Repo fix: wrote ${n} file(s) in the local clone.`;
      if (failed > 0) {
        const files = Array.isArray(data.files) ? data.files : [];
        const lines = files
          .filter(
            (f: unknown) =>
              f &&
              typeof f === "object" &&
              (f as { ok?: boolean }).ok === false,
          )
          .slice(0, 4)
          .map((f: unknown) => {
            const o = f as { path?: string; error?: string };
            return `${o.path ?? "?"}: ${o.error ?? "failed"}`;
          });
        msg += ` ${failed} failed.${lines.length ? ` ${lines.join("; ")}` : ""}`;
      }
      if (truncated) {
        const rem =
          typeof data.truncatedRemaining === "number"
            ? data.truncatedRemaining
            : 0;
        msg += ` Only the first batch was processed${rem > 0 ? ` (${rem} files left)` : ""}; run again to continue.`;
      }
      setRepoScanMessage(msg);

      const rawFiles = Array.isArray(data.files) ? data.files : [];
      const changeRows: RepoFixFileChange[] = [];
      for (const item of rawFiles) {
        if (!item || typeof item !== "object") continue;
        const row = item as {
          ok?: boolean;
          path?: string;
          changedLines?: unknown;
        };
        if (row.ok !== true || typeof row.path !== "string") continue;
        const path = normRepoPath(row.path);
        const changedLines = Array.isArray(row.changedLines)
          ? row.changedLines.filter(
              (n): n is number =>
                typeof n === "number" && Number.isFinite(n) && n >= 1,
            )
          : [];
        changeRows.push({ path, changedLines });
      }
      setRepoFixLastChanges(changeRows.length > 0 ? changeRows : null);
    } catch (e) {
      setRepoFixLastChanges(null);
      setFixError(
        e instanceof Error ? e.message : "Whole-repository fix failed",
      );
    } finally {
      setRepoFixAllLoading(false);
    }
  };

  const runPushToGithub = async () => {
    if (!repoFullName) return;
    setPushGithubLoading(true);
    setPushGithubError(null);
    setPushGithubMessage(null);
    setPushCompareUrl(null);
    try {
      const res = await fetch("/api/git/push-branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: repoFullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail =
          typeof data.detail === "string"
            ? ` ${data.detail.slice(0, 400)}`
            : "";
        throw new Error(
          `${typeof data.error === "string" ? data.error : `HTTP ${res.status}`}${detail}`,
        );
      }
      const branch =
        typeof data.branch === "string" ? data.branch : "new-branch";
      const compare =
        typeof data.compareUrl === "string" ? data.compareUrl : "";
      setPushGithubMessage(`Pushed branch “${branch}” to GitHub.`);
      setPushCompareUrl(compare || null);
    } catch (e) {
      setPushGithubError(
        e instanceof Error ? e.message : "Push to GitHub failed",
      );
    } finally {
      setPushGithubLoading(false);
    }
  };

  const openExplain = async (f: SecurityFinding) => {
    setExplainFor(f);
    setExplainText(null);
    setExplainNote(null);
    setExplainLoading(true);
    try {
      const res = await fetch("/api/security/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          finding: f,
          snippet: snippetAroundLine(code, f.line),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = typeof data.error === "string" ? data.error : null;
        const fallback =
          typeof data.explanation === "string" ? data.explanation : "";
        if (fallback) {
          setExplainText(fallback);
          setExplainNote(
            err
              ? `${err}${typeof data.note === "string" ? ` — ${data.note}` : ""}`
              : typeof data.note === "string"
                ? data.note
                : null,
          );
          return;
        }
        throw new Error(err ?? `HTTP ${res.status}`);
      }
      setExplainText(
        typeof data.explanation === "string" ? data.explanation : "",
      );
      setExplainNote(
        typeof data.note === "string"
          ? data.note
          : data.usedLlm
            ? "Generated with OpenAI."
            : null,
      );
    } catch (e) {
      setExplainText(e instanceof Error ? e.message : "Explain failed");
    } finally {
      setExplainLoading(false);
    }
  };

  const runLlmFix = async (f: SecurityFinding) => {
    setFixingId(f.id);
    setFixError(null);
    try {
      const res = await fetch("/api/security/fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, finding: f }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      if (typeof data.fixedCode !== "string") {
        throw new Error("Invalid fix response");
      }
      onApplyFixedCode(data.fixedCode);
      if (f.repoFilePath) {
        onStripRepoVulnerability(f.repoFilePath, f.line, f.title);
      } else {
        setFileScanFindings((prev) => prev.filter((x) => x.id !== f.id));
      }
    } catch (e) {
      setFixError(e instanceof Error ? e.message : "Fix failed");
    } finally {
      setFixingId(null);
    }
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col bg-transparent text-white/90"
      style={{ color: shell.fg }}
    >
      <div
        className="flex shrink-0 items-center gap-2 border-b border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-fuchsia-200/80"
      >
        <ShieldAlert className="size-3.5" strokeWidth={2} />
        Security
      </div>

      <div className="shrink-0 border-b p-2" style={{ borderColor: shell.border }}>
        <button
          type="button"
          disabled={!openFile || scanning}
          onClick={() => void runScan()}
          className="flex w-full items-center justify-center gap-2 rounded border-0 px-2 py-1.5 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-45"
          style={{ backgroundColor: "#0e639c" }}
        >
          {scanning ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Sparkles className="size-3.5" />
          )}
          Detect vulnerabilities
        </button>
        <p className="mt-1.5 text-[10px] leading-snug" style={{ color: shell.fgDim }}>
          With <code className="text-[9px]">OPENAI_API_KEY</code> set, detection uses
          OpenAI on the server; otherwise heuristic rules. Explain and LLM fix use
          OpenAI when the key is set. Hover highlights for a short summary. Green
          gutter dots mark lines that differ from the last loaded repo snapshot
          (local only — not on GitHub).
        </p>
        {scanSource ? (
          <p className="mt-1 text-[10px]" style={{ color: shell.fgMuted }}>
            Last scan:{" "}
            <span className="font-medium text-[#89d185]">
              {scanSource === "openai" ? "OpenAI" : "Heuristic"}
            </span>
          </p>
        ) : null}
        {scanNote ? (
          <p className="mt-0.5 text-[10px] leading-snug text-amber-200/90">
            {scanNote}
          </p>
        ) : null}
        {fixError ? (
          <p className="mt-1.5 text-[10px] text-red-300">{fixError}</p>
        ) : null}

        <div className="mt-2 border-t pt-2" style={{ borderColor: shell.border }}>
          <button
            type="button"
            disabled={!repoFullName || repoScanning}
            onClick={() => void runRepoScan()}
            className="flex w-full items-center justify-center gap-2 rounded border-0 px-2 py-1.5 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-45"
            style={{ backgroundColor: "#16825d" }}
            title="Scans up to ~35 text files in the local clone; persists a full report."
          >
            {repoScanning ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <FolderGit2 className="size-3.5" />
            )}
            Scan whole repository
          </button>
          <button
            type="button"
            disabled={
              !repoFullName ||
              !hasRepoVulnerabilities ||
              repoScanning ||
              repoFixAllLoading ||
              fixingId !== null
            }
            onClick={() => void runFixWholeRepo()}
            className="mt-1.5 flex w-full items-center justify-center gap-2 rounded border-0 px-2 py-1.5 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-45"
            style={{ backgroundColor: "#5a2d82" }}
            title="Uses OpenAI: one pass per affected file, writes into the local workspace clone (not GitHub). Up to 40 files per run."
          >
            {repoFixAllLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Wand2 className="size-3.5" />
            )}
            Fix all repo issues (LLM)
          </button>
          <p className="mt-1 text-[9px] leading-snug" style={{ color: shell.fgDim }}>
            Requires <code className="text-[9px]">OPENAI_API_KEY</code>. Patches the
            on-disk clone; reloads the open tab if that file was updated.
          </p>
          <Link
            href={reportsHref}
            className="mt-1.5 block w-full rounded py-1 text-center text-[11px] no-underline hover:bg-white/10"
            style={{ color: "#6cb6ff" }}
          >
            View saved reports →
          </Link>

          <div
            className="mt-2 border-t pt-2"
            style={{ borderColor: shell.border }}
          >
            <div
              className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide"
              style={{ color: shell.fgMuted }}
            >
              <UploadCloud className="size-3 shrink-0" strokeWidth={2} />
              Push to GitHub
            </div>
            <button
              type="button"
              disabled={!repoFullName || pushGithubLoading}
              onClick={() => void runPushToGithub()}
              className="mt-1.5 flex w-full items-center justify-center gap-2 rounded border-0 px-2 py-1.5 text-[12px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-45"
              style={{ backgroundColor: "#2da44e" }}
              title="Creates a new branch from your current clone, commits all local changes, and pushes to origin."
            >
              {pushGithubLoading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UploadCloud className="size-3.5" strokeWidth={2} />
              )}
              Push changes (new branch)
            </button>
            <p className="mt-1 text-[9px] leading-snug" style={{ color: shell.fgDim }}>
              Uses your GitHub sign-in (<code className="text-[9px]">repo</code> scope).
              Branch and commit message are chosen automatically from the repo name and
              time (e.g. <code className="text-[9px]">codeshield/owner-repo-llm-…</code>).
              Commits all uncommitted edits in the clone.
            </p>
            {pushGithubError ? (
              <p className="mt-1.5 text-[10px] leading-snug text-red-300">
                {pushGithubError}
              </p>
            ) : null}
            {pushGithubMessage ? (
              <p className="mt-1.5 text-[10px] leading-snug text-[#89d185]">
                {pushGithubMessage}
              </p>
            ) : null}
            {pushCompareUrl ? (
              <a
                href={pushCompareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 block w-full rounded py-1 text-center text-[11px] no-underline hover:bg-white/10"
                style={{ color: "#6cb6ff" }}
              >
                Open compare on GitHub (start PR) →
              </a>
            ) : null}
          </div>

          {repoScanMessage ? (
            <p className="mt-1 text-[10px] leading-snug text-[#89d185]">
              {repoScanMessage}
            </p>
          ) : null}
          {repoFixLastChanges && repoFixLastChanges.length > 0 ? (
            <div
              className="mt-2 max-h-[min(220px,32vh)] overflow-y-auto rounded border px-1.5 py-1.5"
              style={{
                borderColor: shell.border,
                backgroundColor: "rgba(90,45,130,0.12)",
              }}
            >
              <div
                className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: shell.fgMuted }}
              >
                Lines changed (last fix)
              </div>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {repoFixLastChanges.map((row) => (
                  <li
                    key={row.path}
                    className="rounded px-1 py-1 text-[10px]"
                    style={{ backgroundColor: "rgba(0,0,0,0.2)" }}
                  >
                    <div className="flex items-start gap-1.5">
                      <span
                        className="min-w-0 flex-1 break-all font-mono leading-snug"
                        style={{ color: shell.fg }}
                        title={row.path}
                      >
                        {row.path}
                      </span>
                      <button
                        type="button"
                        className="shrink-0 rounded border-0 px-1 py-0.5 text-[9px] hover:bg-white/10"
                        style={{
                          backgroundColor: shell.listHover,
                          color: "#6cb6ff",
                        }}
                        onClick={() => onOpenRepoFile(row.path)}
                      >
                        Open
                      </button>
                    </div>
                    <div
                      className="mt-0.5 pl-0.5 text-[10px] leading-snug"
                      style={{ color: shell.fgDim }}
                    >
                      {row.changedLines.length > 0 ? (
                        <span style={{ color: "#e1bee7" }}>
                          {formatLineRanges(row.changedLines)}
                        </span>
                      ) : (
                        <span className="italic opacity-80">
                          No line-level diff (file identical after model output)
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {repoScanError ? (
            <p className="mt-1 text-[10px] text-red-300">{repoScanError}</p>
          ) : null}
          {repoScanChunks !== null ? (
            <div
              className="mt-2 max-h-[min(200px,28vh)] overflow-y-auto rounded border px-1.5 py-1.5"
              style={{
                borderColor: shell.border,
                backgroundColor: "rgba(0,0,0,0.18)",
              }}
            >
              <div
                className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: shell.fgMuted }}
              >
                Repository findings
              </div>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {repoScanChunks
                  .filter((c) => c.vulnerabilities.length > 0)
                  .map((chunk) => (
                    <li
                      key={`${chunk.chunk_id}-${normRepoPath(chunk.file_path)}`}
                      className="rounded px-1 py-1 text-[11px]"
                      style={{ backgroundColor: "rgba(0,0,0,0.15)" }}
                    >
                      <div className="flex items-start gap-1.5">
                        <span
                          className="min-w-0 flex-1 truncate font-mono text-[10px]"
                          title={chunk.file_path}
                          style={{ color: shell.fg }}
                        >
                          {normRepoPath(chunk.file_path)}
                        </span>
                        <span
                          className="shrink-0 rounded px-1 py-0.5 text-[9px] font-medium"
                          style={{
                            backgroundColor: "rgba(180,140,30,0.35)",
                            color: shell.fg,
                          }}
                        >
                          {chunk.vulnerabilities.length}
                        </span>
                        <button
                          type="button"
                          className="shrink-0 rounded border-0 px-1 py-0.5 text-[10px] hover:bg-white/10"
                          style={{
                            backgroundColor: shell.listHover,
                            color: "#6cb6ff",
                          }}
                          onClick={() =>
                            onOpenRepoFile(normRepoPath(chunk.file_path))
                          }
                        >
                          Open
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
              {repoScanChunks.length === 0 ? (
                <p className="px-1 py-1 text-[10px]" style={{ color: shell.fgDim }}>
                  Scan returned no per-file results.
                </p>
              ) : repoScanChunks.some((c) => c.vulnerabilities.length > 0) ? null : (
                <p className="px-1 py-1 text-[10px]" style={{ color: shell.fgDim }}>
                  No issues reported in scanned files.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-1 py-1">
        {!openFile ? (
          <p className="px-2 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            Open a file to scan or open a file from repository findings above.
          </p>
        ) : mergedFindings.length === 0 ? (
          <p className="px-2 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            No findings for this file. Run detect or scan the whole repository.
          </p>
        ) : (
          <ul className="flex flex-col gap-1 p-0">
            {mergedFindings.map((f) => (
              <li
                key={f.id}
                className="rounded-sm border px-2 py-1.5 text-[12px]"
                style={{
                  borderColor: shell.border,
                  backgroundColor: "rgba(0,0,0,0.2)",
                }}
              >
                <div className="flex items-start gap-2">
                  <span
                    className="shrink-0 rounded px-1 py-0.5 text-[10px] font-medium uppercase"
                    style={{
                      backgroundColor:
                        f.severity === "critical"
                          ? "rgba(127, 29, 29, 0.75)"
                          : f.severity === "high"
                            ? "rgba(185, 28, 28, 0.65)"
                            : f.severity === "medium"
                              ? "rgba(180, 130, 0, 0.55)"
                              : f.severity === "info"
                                ? "rgba(0, 105, 92, 0.5)"
                                : "rgba(25, 118, 210, 0.5)",
                    }}
                  >
                    {f.severity}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-tight">{f.title}</div>
                    <div className="text-[11px]" style={{ color: shell.fgMuted }}>
                      {lineRangeLabel(f)} · {f.ruleId}
                      {f.repoFilePath ? " · repo" : ""}
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <button
                    type="button"
                    className="rounded border-0 px-1.5 py-0.5 text-[11px] hover:bg-white/10"
                    style={{
                      backgroundColor: shell.listHover,
                      color: shell.fg,
                    }}
                    onClick={() => void openExplain(f)}
                  >
                    Explain
                  </button>
                  <button
                    type="button"
                    disabled={fixingId !== null}
                    className="flex items-center gap-1 rounded border-0 px-1.5 py-0.5 text-[11px] hover:bg-white/10 disabled:opacity-50"
                    style={{
                      backgroundColor: "rgba(40,120,60,0.45)",
                      color: "#c8e6c9",
                    }}
                    title="Uses your configured OpenAI key; updates the editor buffer only."
                    onClick={() => void runLlmFix(f)}
                  >
                    {fixingId === f.id ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Wand2 className="size-3" />
                    )}
                    Fix (LLM, local)
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {explainFor ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center"
          style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
          role="dialog"
          aria-modal
          aria-labelledby="cs-explain-title"
          onClick={() => {
            setExplainFor(null);
            setExplainText(null);
            setExplainNote(null);
          }}
        >
          <div
            className="max-h-[min(420px,70vh)] w-full max-w-lg overflow-hidden rounded border shadow-lg"
            style={{
              backgroundColor: "#252526",
              borderColor: shell.border,
              color: shell.fg,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between border-b px-3 py-2"
              style={{ borderColor: shell.border }}
            >
              <h2 id="cs-explain-title" className="text-[13px] font-semibold">
                {explainFor.title}
              </h2>
              <button
                type="button"
                className="rounded border-0 px-2 py-0.5 text-[18px] leading-none hover:bg-white/10"
                onClick={() => {
                  setExplainFor(null);
                  setExplainText(null);
                  setExplainNote(null);
                }}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <div className="max-h-[min(340px,55vh)] overflow-y-auto px-3 py-2 text-[12px] leading-relaxed">
              {explainLoading ? (
                <div className="flex items-center gap-2 text-[12px]" style={{ color: shell.fgMuted }}>
                  <Loader2 className="size-4 animate-spin" />
                  Generating explanation…
                </div>
              ) : (
                <>
                  <div className="whitespace-pre-wrap">{explainText}</div>
                  {explainNote ? (
                    <p className="mt-2 text-[11px]" style={{ color: shell.fgDim }}>
                      {explainNote}
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
