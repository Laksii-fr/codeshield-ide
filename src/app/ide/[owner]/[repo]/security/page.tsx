"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  FileCode,
  FolderGit2,
  Loader2,
  Shield,
  Sparkles,
  XCircle,
} from "lucide-react";
import { fullNameFromIdeParams, idePathFromFullName } from "@/lib/ide-routes";
import type {
  RepoReportVulnerability,
  RepoScanResultChunk,
} from "@/types/repo-security-report";

const theme = {
  bg: "#1a1a1a",
  surface: "#252526",
  surfaceElevated: "#2d2d30",
  border: "#3e3e42",
  borderSubtle: "#2d2d2d",
  fg: "#e8e8e8",
  fgMuted: "#9d9d9d",
  fgDim: "#6e6e6e",
  accent: "#0078d4",
  accentHover: "#1c8ae6",
  success: "#3fb950",
  danger: "#f85149",
  warning: "#d7ba7d",
  codeBg: "#1e1e1e",
} as const;

function severityBadgeStyle(severity: string) {
  const s = severity.toLowerCase();
  if (s === "critical")
    return { bg: "rgba(248,81,73,0.22)", fg: "#ff8b84", ring: "rgba(248,81,73,0.45)" };
  if (s === "high")
    return { bg: "rgba(229,83,75,0.2)", fg: "#ffa198", ring: "rgba(229,83,75,0.35)" };
  if (s === "medium")
    return { bg: "rgba(215,186,125,0.18)", fg: "#f5e6a6", ring: "rgba(215,186,125,0.35)" };
  if (s === "low")
    return { bg: "rgba(55,148,255,0.18)", fg: "#8dc5ff", ring: "rgba(55,148,255,0.35)" };
  if (s === "info" || s === "informational")
    return { bg: "rgba(63,185,80,0.15)", fg: "#8ae599", ring: "rgba(63,185,80,0.3)" };
  return { bg: "rgba(142,142,142,0.2)", fg: "#ccc", ring: "rgba(142,142,142,0.3)" };
}

function statAccentForLabel(label: string): string {
  switch (label) {
    case "Critical":
      return theme.danger;
    case "High":
      return "#e5534b";
    case "Medium":
      return theme.warning;
    case "Low":
      return "#3794ff";
    case "Info":
      return theme.success;
    default:
      return theme.accent;
  }
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: number;
  sub?: string;
}) {
  const accent = statAccentForLabel(label);
  return (
    <div
      className="relative overflow-hidden rounded-lg border px-3 py-3 shadow-sm"
      style={{
        backgroundColor: theme.surfaceElevated,
        borderColor: theme.border,
      }}
    >
      <div
        className="absolute left-0 top-0 h-full w-[3px]"
        style={{ backgroundColor: accent }}
        aria-hidden
      />
      <div className="pl-2">
        <div
          className="text-[10px] font-semibold uppercase tracking-wider"
          style={{ color: theme.fgDim }}
        >
          {label}
        </div>
        <div
          className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight"
          style={{ color: theme.fg }}
        >
          {value}
        </div>
        {sub ? (
          <div className="mt-0.5 text-[10px]" style={{ color: theme.fgMuted }}>
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function VulnerabilityCard({ v }: { v: RepoReportVulnerability }) {
  const sev = severityBadgeStyle(v.severity);
  const lineLabel =
    v.end_line !== v.start_line
      ? `L${v.start_line}–${v.end_line}`
      : `L${v.start_line}`;

  return (
    <article
      className="rounded-lg border p-4 shadow-sm"
      style={{
        backgroundColor: "rgba(0,0,0,0.25)",
        borderColor: theme.border,
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h4
          className="min-w-0 flex-1 text-[14px] font-semibold leading-snug tracking-tight"
          style={{ color: theme.fg }}
        >
          {v.vulnerability_type}
        </h4>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span
            className="rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
            style={{
              backgroundColor: sev.bg,
              color: sev.fg,
              boxShadow: `0 0 0 1px ${sev.ring}`,
            }}
          >
            {v.severity}
          </span>
          <span
            className="rounded bg-black/35 px-2 py-0.5 font-mono text-[11px]"
            style={{ color: theme.fgMuted }}
          >
            {lineLabel}
          </span>
        </div>
      </div>

      {(v.cwe_id || v.owasp_category) ? (
        <div
          className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]"
          style={{ color: theme.fgMuted }}
        >
          {v.cwe_id ? (
            <span
              className="rounded border px-2 py-0.5"
              style={{ borderColor: theme.border, backgroundColor: theme.surface }}
            >
              {v.cwe_id}
            </span>
          ) : null}
          {v.owasp_category ? (
            <span
              className="rounded border px-2 py-0.5"
              style={{ borderColor: theme.border, backgroundColor: theme.surface }}
            >
              {v.owasp_category}
            </span>
          ) : null}
        </div>
      ) : null}

      <p
        className="mt-3 text-[13px] leading-relaxed"
        style={{ color: theme.fgMuted }}
      >
        {v.description}
      </p>

      {v.code_snippet ? (
        <div className="mt-4">
          <div
            className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: theme.fgDim }}
          >
            Affected code
          </div>
          <pre
            className="max-h-52 overflow-auto rounded-md border p-3 font-mono text-[12px] leading-relaxed"
            style={{
              backgroundColor: theme.codeBg,
              borderColor: theme.border,
              color: "#d4d4d4",
            }}
          >
            {v.code_snippet}
          </pre>
        </div>
      ) : null}

      {v.recommendation ? (
        <div
          className="mt-4 rounded-md border-l-[3px] py-3 pl-4 pr-3"
          style={{
            borderLeftColor: theme.success,
            backgroundColor: "rgba(63,185,80,0.06)",
            borderColor: theme.border,
            borderTopWidth: 1,
            borderRightWidth: 1,
            borderBottomWidth: 1,
            borderTopStyle: "solid",
            borderRightStyle: "solid",
            borderBottomStyle: "solid",
            borderTopColor: theme.borderSubtle,
            borderRightColor: theme.borderSubtle,
            borderBottomColor: theme.borderSubtle,
          }}
        >
          <div
            className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: theme.success }}
          >
            <Sparkles className="size-3" />
            Recommendation
          </div>
          <p className="whitespace-pre-wrap text-[12px] leading-relaxed" style={{ color: theme.fg }}>
            {v.recommendation}
          </p>
        </div>
      ) : null}

      {v.vibe_coder_explanation ? (
        <div
          className="mt-4 rounded-md border px-3 py-3"
          style={{
            borderColor: "rgba(100,181,246,0.25)",
            backgroundColor: "rgba(100,181,246,0.06)",
          }}
        >
          <div
            className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "#7eb6ff" }}
          >
            <BookOpen className="size-3" />
            Plain-language summary
          </div>
          <p className="whitespace-pre-wrap text-[12px] leading-relaxed" style={{ color: "#b8d4ff" }}>
            {v.vibe_coder_explanation}
          </p>
        </div>
      ) : null}
    </article>
  );
}

function FileAccordion({
  chunk,
  open,
  onToggle,
}: {
  chunk: RepoScanResultChunk;
  open: boolean;
  onToggle: () => void;
}) {
  const issueCount = chunk.vulnerabilities.length;
  const failed = chunk.scan_status === "failed";

  return (
    <div
      className="overflow-hidden rounded-lg border transition-shadow"
      style={{
        borderColor: open ? theme.accent : theme.border,
        boxShadow: open ? "0 0 0 1px rgba(0,120,212,0.25)" : "none",
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 border-0 px-3 py-3 text-left transition-colors hover:bg-white/[0.04]"
        style={{
          backgroundColor: open ? "rgba(0,120,212,0.08)" : theme.surfaceElevated,
          color: theme.fg,
        }}
      >
        <span className="shrink-0" style={{ color: theme.fgMuted }}>
          {open ? (
            <ChevronDown className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          )}
        </span>
        <FileCode className="size-4 shrink-0 opacity-70" style={{ color: theme.accent }} />
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] font-medium">
          {chunk.file_path}
        </span>
        <span
          className="hidden shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide sm:inline-flex"
          style={{
            backgroundColor: failed ? "rgba(248,81,73,0.15)" : "rgba(63,185,80,0.12)",
            color: failed ? theme.danger : theme.success,
          }}
        >
          {failed ? (
            <>
              <XCircle className="size-3" />
              Failed
            </>
          ) : (
            <>
              <CheckCircle2 className="size-3" />
              Completed
            </>
          )}
        </span>
        <span
          className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums"
          style={{
            backgroundColor:
              issueCount > 0 ? "rgba(248,81,73,0.18)" : "rgba(142,142,142,0.15)",
            color: issueCount > 0 ? "#ffb4ae" : theme.fgMuted,
          }}
        >
          {issueCount} {issueCount === 1 ? "issue" : "issues"}
        </span>
      </button>
      {open ? (
        <div
          className="border-t px-3 py-4"
          style={{
            borderColor: theme.border,
            backgroundColor: "rgba(0,0,0,0.15)",
          }}
        >
          {chunk.error_message ? (
            <div
              className="mb-4 flex gap-2 rounded-md border border-red-900/40 bg-red-950/30 px-3 py-2 text-[12px] text-red-200"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {chunk.error_message}
            </div>
          ) : null}
          {issueCount === 0 && !chunk.error_message ? (
            <p className="text-center text-[12px]" style={{ color: theme.fgDim }}>
              No vulnerabilities reported for this file.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-4 p-0">
              {chunk.vulnerabilities.map((v, vi) => (
                <li key={`${chunk.file_path}-${v.start_line}-${vi}-${v.vulnerability_type}`}>
                  <VulnerabilityCard v={v} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

type ReportSummary = {
  id: string;
  repo_name: string;
  total_vulnerabilities: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  scan_completed_at: string | null;
  created_at: string;
};

type ReportDetail = {
  _id: { $oid: string };
  repo_name: string;
  total_vulnerabilities: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
  scan_results: unknown;
  scan_completed_at: { $date: string } | null;
  created_at: { $date: string };
};

function isChunkArray(x: unknown): x is RepoScanResultChunk[] {
  return Array.isArray(x);
}

export default function RepoSecurityReportsPage() {
  const params = useParams<{ owner: string; repo: string }>();
  const router = useRouter();
  const { status } = useSession();

  const owner = params?.owner ?? "";
  const repoSeg = params?.repo ?? "";
  const fullName = useMemo(
    () => (owner && repoSeg ? fullNameFromIdeParams(owner, repoSeg) : ""),
    [owner, repoSeg],
  );
  const ideHref = useMemo(() => idePathFromFullName(fullName), [fullName]);

  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  /** Open accordions keyed by file path */
  const [openFiles, setOpenFiles] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/");
    }
  }, [status, router]);

  const loadList = useCallback(async () => {
    if (!fullName) return;
    setListLoading(true);
    setListError(null);
    try {
      const res = await fetch(
        `/api/security/reports?repo=${encodeURIComponent(fullName)}`,
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setReports(Array.isArray(data.reports) ? data.reports : []);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Failed to load reports");
      setReports([]);
    } finally {
      setListLoading(false);
    }
  }, [fullName]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadList();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadList]);

  const loadDetail = async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setDetail(null);
    setDetailError(null);
    try {
      const res = await fetch(`/api/security/reports/${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setDetail(data as ReportDetail);
    } catch (e) {
      setDetail(null);
      setDetailError(e instanceof Error ? e.message : "Failed to load report");
    } finally {
      setDetailLoading(false);
    }
  };

  const chunkList: RepoScanResultChunk[] = useMemo(() => {
    const chunks = detail?.scan_results;
    return isChunkArray(chunks) ? chunks : [];
  }, [detail]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!detail || chunkList.length === 0) {
        setOpenFiles({});
        return;
      }
      const firstWithIssues = chunkList.find((c) => c.vulnerabilities.length > 0);
      const first = firstWithIssues ?? chunkList[0];
      if (first) {
        setOpenFiles({ [first.file_path]: true });
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [detail, chunkList]);

  const runFullRepoScan = async () => {
    if (!fullName) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch("/api/security/scan-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: fullName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      await loadList();
      if (typeof data.scanId === "string") {
        void loadDetail(data.scanId);
      }
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const toggleFile = (path: string) => {
    setOpenFiles((o) => ({ ...o, [path]: !o[path] }));
  };

  if (status === "loading" || !fullName) {
    return (
      <div
        className="flex min-h-screen items-center justify-center text-[13px]"
        style={{ backgroundColor: theme.bg, color: theme.fg }}
      >
        <Loader2 className="size-6 animate-spin opacity-60" />
      </div>
    );
  }

  if (status === "unauthenticated") {
    return null;
  }

  return (
    <div
      className="min-h-screen text-[13px] antialiased"
      style={{
        backgroundColor: theme.bg,
        color: theme.fg,
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
      }}
    >
      <header
        className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b px-4 py-3 backdrop-blur-md"
        style={{
          borderColor: theme.border,
          backgroundColor: "rgba(26,26,26,0.92)",
        }}
      >
        <Link
          href={ideHref}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium no-underline transition-colors hover:bg-white/[0.08]"
          style={{ color: theme.fgMuted }}
        >
          <ArrowLeft className="size-4" />
          Back to editor
        </Link>
        <div className="hidden h-6 w-px sm:block" style={{ backgroundColor: theme.border }} />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div
            className="flex size-10 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: "rgba(63,185,80,0.12)",
              color: theme.success,
            }}
          >
            <Shield className="size-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[16px] font-semibold tracking-tight text-white">
              Security reports
            </h1>
            <p className="truncate font-mono text-[11px]" style={{ color: theme.fgMuted }}>
              {fullName}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={scanning}
          onClick={() => void runFullRepoScan()}
          className="inline-flex items-center gap-2 rounded-md border-0 px-4 py-2 text-[12px] font-semibold text-white shadow-md transition-opacity disabled:opacity-50"
          style={{ backgroundColor: theme.accent }}
          onMouseEnter={(e) => {
            if (!scanning) e.currentTarget.style.backgroundColor = theme.accentHover;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = theme.accent;
          }}
        >
          {scanning ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <FolderGit2 className="size-4" />
          )}
          Scan whole repository
        </button>
      </header>

      {scanError ? (
        <div
          className="mx-4 mt-3 rounded-md border border-red-900/50 bg-red-950/40 px-4 py-2 text-[12px] text-red-200"
        >
          {scanError}
        </div>
      ) : null}

      <div className="mx-auto flex max-w-[1400px] min-h-[calc(100vh-64px)] flex-col gap-5 p-4 lg:flex-row lg:gap-6 lg:p-6">
        {/* History */}
        <aside
          className="flex w-full shrink-0 flex-col overflow-hidden rounded-xl border shadow-lg lg:w-[min(100%,320px)] lg:max-w-[360px]"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            maxHeight: "min(75vh, 720px)",
          }}
        >
          <div
            className="flex items-center gap-2 border-b px-4 py-3"
            style={{ borderColor: theme.border }}
          >
            <Code2 className="size-4 opacity-60" />
            <span
              className="text-[11px] font-bold uppercase tracking-[0.12em]"
              style={{ color: theme.fgDim }}
            >
              History
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {listLoading ? (
              <div
                className="flex items-center justify-center gap-2 py-12 text-[12px]"
                style={{ color: theme.fgMuted }}
              >
                <Loader2 className="size-5 animate-spin" />
                Loading scans…
              </div>
            ) : listError ? (
              <p className="p-3 text-[12px] text-red-300">{listError}</p>
            ) : reports.length === 0 ? (
              <div className="px-3 py-10 text-center">
                <Shield className="mx-auto mb-3 size-10 opacity-25" />
                <p className="text-[13px] font-medium" style={{ color: theme.fgMuted }}>
                  No scans yet
                </p>
                <p className="mt-1 text-[12px] leading-relaxed" style={{ color: theme.fgDim }}>
                  Run <span className="text-white/80">Scan whole repository</span> to generate a
                  report.
                </p>
              </div>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                {reports.map((r) => {
                  const selected = selectedId === r.id;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => void loadDetail(r.id)}
                        className="w-full rounded-lg border px-3 py-3 text-left transition-all"
                        style={{
                          borderColor: selected ? theme.accent : theme.borderSubtle,
                          backgroundColor: selected
                            ? "rgba(0,120,212,0.12)"
                            : theme.surfaceElevated,
                          boxShadow: selected ? "inset 3px 0 0 #0078d4" : "none",
                        }}
                      >
                        <div className="text-[13px] font-semibold text-white">
                          {new Date(r.created_at).toLocaleString()}
                        </div>
                        <div
                          className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-medium"
                          style={{ color: theme.fgMuted }}
                        >
                          <span className="tabular-nums">Total {r.total_vulnerabilities}</span>
                          {r.critical_count > 0 ? (
                            <span style={{ color: theme.danger }}>C{r.critical_count}</span>
                          ) : null}
                          <span style={{ color: r.high_count ? "#ffa198" : undefined }}>
                            H{r.high_count}
                          </span>
                          <span>M{r.medium_count}</span>
                          <span>L{r.low_count}</span>
                          {r.info_count > 0 ? <span>I{r.info_count}</span> : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Detail */}
        <main
          className="min-h-[400px] flex-1 overflow-hidden rounded-xl border shadow-lg"
          style={{ backgroundColor: theme.surface, borderColor: theme.border }}
        >
          {!selectedId ? (
            <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
              <Shield className="mb-4 size-14 opacity-20" />
              <p className="text-[15px] font-semibold text-white/90">Select a report</p>
              <p className="mt-2 max-w-sm text-[13px] leading-relaxed" style={{ color: theme.fgMuted }}>
                Choose a scan from the history list, or run a new repository scan to see
                vulnerabilities by file.
              </p>
            </div>
          ) : detailLoading ? (
            <div
              className="flex flex-col items-center justify-center gap-3 py-24"
              style={{ color: theme.fgMuted }}
            >
              <Loader2 className="size-8 animate-spin" />
              <span className="text-[13px]">Loading report…</span>
            </div>
          ) : !detail ? (
            <div className="p-8 text-[13px] text-red-300">
              {detailError ?? "Could not load report."}
            </div>
          ) : (
            <div className="max-h-[min(85vh,900px)] overflow-y-auto">
              <div
                className="sticky top-0 z-10 border-b px-5 py-4 backdrop-blur-sm"
                style={{
                  borderColor: theme.border,
                  backgroundColor: "rgba(37,37,38,0.95)",
                }}
              >
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Report summary
                </h2>
                <p className="mt-1 text-[12px]" style={{ color: theme.fgMuted }}>
                  Completed{" "}
                  {detail.scan_completed_at?.$date
                    ? new Date(detail.scan_completed_at.$date).toLocaleString()
                    : "—"}
                </p>
              </div>

              <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <StatCard label="Total" value={detail.total_vulnerabilities} sub="Findings" />
                <StatCard label="Critical" value={detail.critical_count} />
                <StatCard label="High" value={detail.high_count} />
                <StatCard label="Medium" value={detail.medium_count} />
                <StatCard label="Low" value={detail.low_count} />
                <StatCard label="Info" value={detail.info_count} />
              </div>

              <div className="border-t px-5 pb-8 pt-2" style={{ borderColor: theme.border }}>
                <div className="mb-4 flex items-center gap-2 pt-4">
                  <AlertTriangle className="size-4" style={{ color: theme.warning }} />
                  <h3 className="text-[15px] font-semibold text-white">Findings by file</h3>
                </div>
                <div className="flex flex-col gap-3">
                  {chunkList.map((ch) => (
                    <FileAccordion
                      key={`${ch.chunk_id}-${ch.file_path}`}
                      chunk={ch}
                      open={Boolean(openFiles[ch.file_path])}
                      onToggle={() => toggleFile(ch.file_path)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
