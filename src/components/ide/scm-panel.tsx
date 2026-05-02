"use client";

import { useCallback, useEffect, useState } from "react";
import { GitBranch, Loader2, RefreshCw } from "lucide-react";

type Shell = {
  border: string;
  listHover: string;
  listActive: string;
  fg: string;
  fgDim: string;
};

type Row = { status: string; path: string };

export function IdeScmPanel({
  repoFullName,
  shell,
  openFilePath,
  onOpenFile,
}: {
  repoFullName: string;
  shell: Shell;
  openFilePath: string | null;
  onOpenFile: (relativePath: string) => void;
}) {
  const [files, setFiles] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ repo: repoFullName });
      const res = await fetch(`/api/git/status?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const list = Array.isArray(data.files) ? (data.files as Row[]) : [];
      setFiles(list);
    } catch (e) {
      setFiles([]);
      setError(e instanceof Error ? e.message : "Could not load git status");
    } finally {
      setLoading(false);
    }
  }, [repoFullName]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div
        className="flex h-9 shrink-0 items-center justify-between border-b px-2 text-[11px] font-bold uppercase tracking-wide"
        style={{
          color: shell.fg,
          opacity: 0.55,
          borderColor: shell.border,
        }}
      >
        <span className="flex items-center gap-2">
          <GitBranch className="size-3.5 shrink-0 opacity-80" strokeWidth={2} />
          Source control
        </span>
        <button
          type="button"
          title="Refresh"
          disabled={loading}
          onClick={() => void load()}
          className="flex size-7 items-center justify-center rounded border-0 p-0 hover:bg-white/10 disabled:opacity-40"
          style={{ color: shell.fg }}
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw className="size-3.5" strokeWidth={2} />
          )}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {error ? (
          <p className="px-3 py-2 text-[12px] text-red-300">{error}</p>
        ) : files.length === 0 && !loading ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            No changes — working tree clean.
          </p>
        ) : loading && files.length === 0 ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            Loading…
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {files.map((row) => {
              const active = openFilePath === row.path;
              return (
                <li key={`${row.status}:${row.path}`} className="list-none">
                  <button
                    type="button"
                    onClick={() => onOpenFile(row.path)}
                    className="flex w-full items-start gap-2 border-0 px-2 py-1.5 text-left text-[12px]"
                    style={{
                      backgroundColor: active ? shell.listActive : "transparent",
                      color: active ? "#ffffff" : shell.fg,
                    }}
                    onMouseEnter={(e) => {
                      if (!active) {
                        e.currentTarget.style.backgroundColor = shell.listHover;
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!active) {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }
                    }}
                  >
                    <span
                      className="shrink-0 font-mono text-[10px] leading-5 opacity-80"
                      title="git status (first two columns)"
                    >
                      {row.status}
                    </span>
                    <span className="min-w-0 flex-1 break-all font-mono text-[11px] leading-snug">
                      {row.path}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
