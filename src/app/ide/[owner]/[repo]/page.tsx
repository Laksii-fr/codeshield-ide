"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  ChevronRight,
  Code2,
  Files,
  GitBranch,
  LayoutGrid,
  Search,
  Shield,
} from "lucide-react";
import { fullNameFromIdeParams } from "@/lib/ide-routes";
import { monacoLanguageFromFileName } from "@/lib/language-from-filename";
import { Editor } from "@/components/Editor";
import { IdeExplorerTree } from "@/components/ide/explorer-tree";
import { IdeScmPanel } from "@/components/ide/scm-panel";
import { IdeSearchPanel } from "@/components/ide/search-panel";
import { IdeSecurityPanel } from "@/components/ide/security-panel";
import { repoVulnerabilityToFinding } from "@/lib/repo-vuln-to-finding";
import type { RepoScanResultChunk } from "@/types/repo-security-report";
import type { SecurityFinding } from "@/types/security";

function normIdePath(p: string) {
  return p.replace(/\\/g, "/");
}

/** Studio shell — dark glass, violet / fuchsia accents (pairs with Editor chrome). */
const shell = {
  border: "rgba(255,255,255,0.07)",
  activityBar: "rgba(6,7,11,0.92)",
  activityActive: "rgba(109,40,217,0.38)",
  sideBar: "rgba(12,14,22,0.96)",
  sideBarHeader: "rgba(18,20,30,0.98)",
  listHover: "rgba(255,255,255,0.06)",
  listActive: "rgba(168,85,247,0.22)",
  tabBar: "rgba(8,9,14,0.98)",
  tabInactive: "rgba(12,14,20,1)",
  tabActive: "rgba(10,11,18,0.98)",
  editorBg: "#08090e",
  fg: "#eceef3",
  fgMuted: "#9ca3af",
  fgDim: "#6b7280",
} as const;

export default function IdePage() {
  const params = useParams<{ owner: string; repo: string }>();
  const router = useRouter();
  const { data: session, status } = useSession();

  const owner = params?.owner ?? "";
  const repoName = params?.repo ?? "";
  const fullName =
    owner && repoName ? fullNameFromIdeParams(owner, repoName) : "";

  const [code, setCode] = useState("");
  const [openFile, setOpenFile] = useState<string | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Left activity sidebar: which view is selected. */
  const [leftSidebarView, setLeftSidebarView] = useState<
    "explorer" | "search" | "scm"
  >("explorer");
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [securityOpen, setSecurityOpen] = useState(true);
  const [findings, setFindings] = useState<SecurityFinding[]>([]);
  /** Latest whole-repo scan chunks (null = not run this session). */
  const [repoScanChunks, setRepoScanChunks] = useState<
    RepoScanResultChunk[] | null
  >(null);
  /** Last content loaded from the repo for the open file — used for green “local edit” gutter dots. */
  const [baselineContent, setBaselineContent] = useState<string | null>(null);
  /** Buffer before last LLM apply; used to diff-highlight changed lines in the editor. */
  const [llmChangeBaseline, setLlmChangeBaseline] = useState<string | null>(
    null,
  );

  const displayLang = useMemo(
    () => monacoLanguageFromFileName(openFile),
    [openFile],
  );

  const mergedEditorFindings = useMemo(() => {
    const fromRepo: SecurityFinding[] = [];
    if (openFile && repoScanChunks) {
      const openN = normIdePath(openFile);
      repoScanChunks.forEach((chunk, ci) => {
        if (normIdePath(chunk.file_path) !== openN) return;
        chunk.vulnerabilities.forEach((v, vi) => {
          fromRepo.push(
            repoVulnerabilityToFinding(v, chunk.file_path, ci, vi),
          );
        });
      });
    }
    const merged = [...fromRepo, ...findings];
    merged.sort((a, b) => {
      if (a.line !== b.line) return a.line - b.line;
      return a.startColumn - b.startColumn;
    });
    return merged;
  }, [openFile, repoScanChunks, findings]);

  const stripRepoVulnerability = useCallback(
    (filePath: string, startLine: number, title: string) => {
      const fp = normIdePath(filePath);
      setRepoScanChunks((prev) => {
        if (!prev) return prev;
        return prev.map((chunk) => {
          if (normIdePath(chunk.file_path) !== fp) return chunk;
          return {
            ...chunk,
            vulnerabilities: chunk.vulnerabilities.filter(
              (v) =>
                !(
                  Math.max(1, Math.floor(v.start_line)) === startLine &&
                  v.vulnerability_type === title
                ),
            ),
          };
        });
      });
    },
    [],
  );

  const handleRepoScanComplete = useCallback(
    (payload: { scanResults: unknown }) => {
      const raw = payload.scanResults;
      const arr = Array.isArray(raw)
        ? (raw as RepoScanResultChunk[])
        : [];
      setRepoScanChunks(arr);
    },
    [],
  );

  const handleRepoFixAllComplete = useCallback(
    (payload: { fixedPaths: string[] }) => {
      const norms = new Set(payload.fixedPaths.map(normIdePath));
      setRepoScanChunks((prev) => {
        if (!prev) return prev;
        return prev.map((chunk) =>
          norms.has(normIdePath(chunk.file_path))
            ? { ...chunk, vulnerabilities: [] }
            : chunk,
        );
      });
      if (!fullName || !openFile || !norms.has(normIdePath(openFile))) {
        return;
      }
      const beforeBuffer = code;
      void (async () => {
        setFileLoading(true);
        setError(null);
        try {
          const res = await fetch("/api/file-content", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ repo: fullName, path: openFile }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error ?? `HTTP ${res.status}`);
          }
          const next =
            typeof data.content === "string" ? data.content : "";
          setLlmChangeBaseline(beforeBuffer);
          setCode(next);
          setBaselineContent(next);
          setFindings([]);
        } catch (e) {
          setError(
            e instanceof Error ? e.message : "Failed to reload file after fix",
          );
        } finally {
          setFileLoading(false);
        }
      })();
    },
    [fullName, openFile, code],
  );

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/");
    }
  }, [status, router]);

  const handleOpenFile = async (relativePath: string) => {
    if (!fullName) return;
    setFileLoading(true);
    setError(null);
    setLlmChangeBaseline(null);
    try {
      const res = await fetch("/api/file-content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: fullName, path: relativePath }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const next =
        typeof data.content === "string" ? data.content : "";
      setCode(next);
      setBaselineContent(next);
      setFindings([]);
      setOpenFile(relativePath);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to open file");
    } finally {
      setFileLoading(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#0c0e14] via-[#08090d] to-[#050508] px-6 text-[13px] text-white/70">
        <div className="size-12 animate-pulse rounded-2xl bg-gradient-to-tr from-fuchsia-500/40 via-violet-600/35 to-cyan-400/30 blur-[1px]" />
        <p className="bg-gradient-to-r from-fuchsia-200/80 via-white/90 to-cyan-200/80 bg-clip-text font-medium tracking-wide text-transparent">
          Loading session…
        </p>
      </div>
    );
  }

  if (!session?.user || !fullName) {
    return null;
  }

  return (
    <div
      className="flex h-screen min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#0b0c12] via-[#08090f] to-[#050508] text-[13px] antialiased text-white/90"
      style={{
        fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
      }}
    >
      <header className="relative z-20 flex h-11 shrink-0 select-none items-center gap-3 border-b border-white/[0.06] bg-black/30 px-3 backdrop-blur-md sm:px-4">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-400/35 to-transparent" />
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600/50 to-fuchsia-500/35 ring-1 ring-white/10">
            <Code2 className="size-4 text-white/95" aria-hidden strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
              Workspace
            </div>
            <span className="truncate text-[12px] font-medium tracking-tight text-white/90" title={fullName}>
              {fullName}
            </span>
          </div>
        </div>
        <nav className="flex shrink-0 flex-wrap items-center justify-end gap-1 sm:gap-1.5">
          <Link
            href="/dashboard"
            className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/55 no-underline transition-colors hover:bg-white/[0.07] hover:text-white/90"
          >
            Repos
          </Link>
          <Link
            href={`/ide/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/security`}
            className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/55 no-underline transition-colors hover:bg-white/[0.07] hover:text-white/90"
          >
            Reports
          </Link>
          <Link
            href="/"
            className="hidden rounded-lg px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/55 no-underline transition-colors hover:bg-white/[0.07] hover:text-white/90 sm:inline"
          >
            Home
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/70 transition-colors hover:border-fuchsia-400/30 hover:bg-fuchsia-500/10 hover:text-white"
          >
            Out
          </button>
        </nav>
        <div className="hidden shrink-0 items-center gap-1.5 pl-1 sm:flex" aria-hidden>
          <span className="size-2.5 rounded-full bg-[#ff5f57]/90 shadow-sm" />
          <span className="size-2.5 rounded-full bg-[#febc2e]/90 shadow-sm" />
          <span className="size-2.5 rounded-full bg-[#34d399]/90 shadow-sm" />
        </div>
      </header>

      {error ? (
        <div className="shrink-0 border-b border-red-400/25 bg-red-950/50 px-4 py-2 text-[12px] text-red-100 backdrop-blur-sm">
          {error}
        </div>
      ) : null}

      <div className="relative flex min-h-0 flex-1">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-14 bg-gradient-to-b from-violet-600/[0.07] via-transparent to-cyan-500/[0.05]"
          aria-hidden
        />
        <aside
          className="relative z-10 flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-white/[0.06] py-3"
          style={{ backgroundColor: shell.activityBar }}
        >
          <button
            type="button"
            title="Explorer"
            onClick={() => {
              if (leftSidebarView === "explorer") {
                setLeftSidebarOpen((o) => !o);
              } else {
                setLeftSidebarView("explorer");
                setLeftSidebarOpen(true);
              }
            }}
            className={`flex size-[42px] items-center justify-center rounded-xl border-0 p-0 transition-all duration-200 ${
              leftSidebarView === "explorer" && leftSidebarOpen
                ? "bg-gradient-to-br from-violet-600/45 to-fuchsia-600/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-white/10"
                : "text-white/40 hover:bg-white/[0.06] hover:text-white/90"
            }`}
          >
            <Files className="size-[19px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            title="Search in files"
            onClick={() => {
              if (leftSidebarView === "search") {
                setLeftSidebarOpen((o) => !o);
              } else {
                setLeftSidebarView("search");
                setLeftSidebarOpen(true);
              }
            }}
            className={`flex size-[42px] items-center justify-center rounded-xl border-0 p-0 transition-all duration-200 ${
              leftSidebarView === "search" && leftSidebarOpen
                ? "bg-gradient-to-br from-violet-600/45 to-fuchsia-600/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-white/10"
                : "text-white/40 hover:bg-white/[0.06] hover:text-white/90"
            }`}
          >
            <Search className="size-[19px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            title="Source control"
            onClick={() => {
              if (leftSidebarView === "scm") {
                setLeftSidebarOpen((o) => !o);
              } else {
                setLeftSidebarView("scm");
                setLeftSidebarOpen(true);
              }
            }}
            className={`flex size-[42px] items-center justify-center rounded-xl border-0 p-0 transition-all duration-200 ${
              leftSidebarView === "scm" && leftSidebarOpen
                ? "bg-gradient-to-br from-violet-600/45 to-fuchsia-600/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-white/10"
                : "text-white/40 hover:bg-white/[0.06] hover:text-white/90"
            }`}
          >
            <GitBranch className="size-[19px]" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            title="Security panel"
            onClick={() => setSecurityOpen((o) => !o)}
            className={`flex size-[42px] items-center justify-center rounded-xl border-0 p-0 transition-all duration-200 ${
              securityOpen
                ? "bg-gradient-to-br from-emerald-600/35 to-cyan-600/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ring-1 ring-emerald-400/20"
                : "text-white/40 hover:bg-white/[0.06] hover:text-white/90"
            }`}
          >
            <Shield className="size-[19px]" strokeWidth={1.75} />
          </button>
          <div className="flex-1" />
          <button
            type="button"
            title="Extensions (coming soon)"
            disabled
            className="flex size-[42px] cursor-not-allowed items-center justify-center rounded-xl border-0 p-0 text-white/20"
          >
            <LayoutGrid className="size-[19px]" strokeWidth={1.75} />
          </button>
        </aside>

        {leftSidebarOpen ? (
          <aside
            className="flex w-[min(280px,38vw)] min-w-[200px] max-w-[320px] shrink-0 flex-col border-r border-white/[0.06] bg-gradient-to-b from-[#12141c]/98 to-[#0a0b10]/98 shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)] backdrop-blur-sm"
            style={{ color: shell.fg }}
          >
            {leftSidebarView === "explorer" ? (
              <IdeExplorerTree
                key={fullName}
                repoFullName={fullName}
                repoLabel={repoName}
                shell={{
                  border: shell.border,
                  listHover: shell.listHover,
                  listActive: shell.listActive,
                  fg: shell.fg,
                  fgDim: shell.fgDim,
                }}
                openFilePath={openFile}
                fileLoading={fileLoading}
                onOpenFile={(rel) => void handleOpenFile(rel)}
              />
            ) : null}
            {leftSidebarView === "search" ? (
              <IdeSearchPanel
                key={`search-${fullName}`}
                repoFullName={fullName}
                shell={{
                  border: shell.border,
                  listHover: shell.listHover,
                  listActive: shell.listActive,
                  fg: shell.fg,
                  fgDim: shell.fgDim,
                }}
                openFilePath={openFile}
                onOpenFile={(rel) => void handleOpenFile(rel)}
              />
            ) : null}
            {leftSidebarView === "scm" ? (
              <IdeScmPanel
                key={`scm-${fullName}`}
                repoFullName={fullName}
                shell={{
                  border: shell.border,
                  listHover: shell.listHover,
                  listActive: shell.listActive,
                  fg: shell.fg,
                  fgDim: shell.fgDim,
                }}
                openFilePath={openFile}
                onOpenFile={(rel) => void handleOpenFile(rel)}
              />
            ) : null}
          </aside>
        ) : null}

        <main className="flex min-h-0 min-w-0 flex-1 flex-row bg-[#06070b]">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-10 shrink-0 items-stretch gap-0 overflow-x-auto border-b border-white/[0.06] bg-[#0a0b10]/90 px-2 pt-1 backdrop-blur-sm">
            <div
              className={`flex h-9 min-w-0 max-w-[min(320px,55vw)] shrink-0 items-center gap-2 rounded-t-lg border border-b-0 px-3 text-[12px] font-medium ${
                openFile
                  ? "border-white/[0.08] border-t-fuchsia-400/90 bg-[#0c0e14]/95 text-white/90 shadow-[inset_0_1px_0_rgba(244,114,182,0.12)]"
                  : "border-transparent border-t-transparent bg-transparent text-white/35"
              }`}
            >
              <span className="truncate font-mono text-[11px]">
                {openFile ?? "No file open"}
              </span>
              {openFile ? (
                <button
                  type="button"
                  className="ml-auto flex size-6 shrink-0 items-center justify-center rounded-md border-0 p-0 text-white/45 transition-colors hover:bg-white/10 hover:text-white"
                  title="Close"
                  onClick={() => {
                    setOpenFile(null);
                    setCode("");
                    setBaselineContent(null);
                    setFindings([]);
                    setLlmChangeBaseline(null);
                  }}
                >
                  <span className="text-[15px] leading-none">×</span>
                </button>
              ) : null}
            </div>
            <div className="min-w-[80px] flex-1 rounded-t-lg bg-transparent" />
          </div>

          <div className="flex h-7 shrink-0 items-center gap-1.5 border-b border-white/[0.05] bg-black/25 px-3 text-[10px] font-medium uppercase tracking-wider text-white/40">
            <span className="max-w-[40%] truncate opacity-80">{fullName}</span>
            {openFile ? (
              <>
                <ChevronRight className="size-3 shrink-0 text-fuchsia-400/50" />
                <span className="min-w-0 flex-1 truncate font-mono normal-case tracking-normal text-violet-200/90">
                  {openFile}
                </span>
              </>
            ) : null}
            {fileLoading ? (
              <span className="ml-auto shrink-0 text-[9px] text-cyan-300/80">Loading…</span>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 bg-[#06070b] p-1.5 sm:p-2">
            <Editor
              code={code}
              setCode={setCode}
              language={displayLang}
              findings={mergedEditorFindings}
              baselineContent={baselineContent}
              llmChangeBaseline={llmChangeBaseline}
            />
          </div>
          </div>

          {securityOpen ? (
            <aside className="relative flex w-[min(300px,36vw)] min-w-[220px] max-w-[360px] shrink-0 flex-col border-l border-white/[0.07] bg-gradient-to-b from-[#10121a]/98 to-[#08090e]/98 shadow-[inset_1px_0_0_rgba(255,255,255,0.03)] backdrop-blur-sm">
              <div
                className="pointer-events-none absolute inset-y-0 left-0 w-px bg-gradient-to-b from-fuchsia-500/40 via-violet-500/25 to-cyan-400/30"
                aria-hidden
              />
              <div className="relative z-[1] flex min-h-0 min-w-0 flex-1 flex-col">
                <IdeSecurityPanel
                  shell={{
                    border: shell.border,
                    sideBarHeader: shell.sideBarHeader,
                    fg: shell.fg,
                    fgMuted: shell.fgMuted,
                    fgDim: shell.fgDim,
                    listHover: shell.listHover,
                  }}
                  code={code}
                  openFile={openFile}
                  fileScanFindings={findings}
                  setFileScanFindings={setFindings}
                  mergedFindings={mergedEditorFindings}
                  repoScanChunks={repoScanChunks}
                  onRepoScanComplete={handleRepoScanComplete}
                  onOpenRepoFile={(rel) => void handleOpenFile(rel)}
                  onStripRepoVulnerability={stripRepoVulnerability}
                  onRepoFixAllComplete={handleRepoFixAllComplete}
                  onApplyFixedCode={(next) => {
                    setLlmChangeBaseline(code);
                    setCode(next);
                  }}
                  repoFullName={fullName}
                  reportsHref={`/ide/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/security`}
                />
              </div>
            </aside>
          ) : null}
        </main>
      </div>

      <footer className="relative z-20 flex h-8 shrink-0 items-center gap-4 border-t border-white/[0.08] bg-gradient-to-r from-[#1a0f24] via-[#0f1428] to-[#0a1a1f] px-3 text-[11px] font-medium text-white/85 shadow-[0_-8px_32px_-8px_rgba(109,40,217,0.25)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-400/40 to-transparent" />
        <span className="flex items-center gap-1.5 rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/70">
          <span className="text-emerald-400/90">⎇</span> main
        </span>
        <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-violet-200/90">
          {openFile ? displayLang : "—"}
        </span>
        <span className="hidden text-white/45 sm:inline">UTF-8</span>
        <span className="hidden text-white/45 sm:inline">LF</span>
        <span className="ml-auto bg-gradient-to-r from-fuchsia-200/90 to-cyan-200/90 bg-clip-text text-[10px] font-bold uppercase tracking-[0.2em] text-transparent">
          CodeShield
        </span>
      </footer>
    </div>
  );
}
