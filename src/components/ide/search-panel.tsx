"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";

type Shell = {
  border: string;
  listHover: string;
  listActive: string;
  fg: string;
  fgDim: string;
};

type Hit = { path: string; line: number; preview: string };

export function IdeSearchPanel({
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
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setError(null);
      setNote(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNote(null);

    const t = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch("/api/files/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ repo: repoFullName, query: q }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data.error ?? `HTTP ${res.status}`);
          }
          const list = Array.isArray(data.hits) ? (data.hits as Hit[]) : [];
          setHits(list);
          if (data.truncated) {
            setNote("Showing first 200 matches (cap). Narrow your query.");
          }
        } catch (e) {
          setHits([]);
          setError(e instanceof Error ? e.message : "Search failed");
        } finally {
          setLoading(false);
        }
      })();
    }, 320);

    return () => window.clearTimeout(t);
  }, [query, repoFullName]);

  return (
    <>
      <div
        className="flex h-9 shrink-0 items-center gap-2 border-b px-2 text-[11px] font-bold uppercase tracking-wide"
        style={{
          color: shell.fg,
          opacity: 0.55,
          borderColor: shell.border,
        }}
      >
        <Search className="size-3.5 shrink-0 opacity-80" strokeWidth={2} />
        Search
      </div>
      <div className="flex shrink-0 flex-col gap-1 border-b p-2" style={{ borderColor: shell.border }}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in files (min 2 chars)…"
          className="w-full rounded border px-2 py-1 text-[12px] outline-none"
          style={{
            borderColor: shell.border,
            backgroundColor: "rgba(0,0,0,0.25)",
            color: shell.fg,
          }}
          autoComplete="off"
          spellCheck={false}
        />
        <p className="text-[10px] leading-snug" style={{ color: shell.fgDim }}>
          Scans text files in the workspace clone (skips{" "}
          <code className="text-[9px]">node_modules</code>,{" "}
          <code className="text-[9px]">.git</code>, etc.).
        </p>
        {loading ? (
          <div className="flex items-center gap-1.5 text-[11px]" style={{ color: shell.fgDim }}>
            <Loader2 className="size-3.5 animate-spin" />
            Searching…
          </div>
        ) : null}
        {error ? (
          <p className="text-[11px] text-red-300">{error}</p>
        ) : null}
        {note ? (
          <p className="text-[10px] text-amber-200/90">{note}</p>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        {query.trim().length < 2 ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            Type at least two characters to search.
          </p>
        ) : hits.length === 0 && !loading && !error ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            No matches.
          </p>
        ) : (
          <ul className="m-0 list-none p-0">
            {hits.map((h, idx) => {
              const active = openFilePath === h.path;
              return (
                <li key={`${h.path}:${h.line}:${idx}`} className="list-none">
                  <button
                    type="button"
                    onClick={() => onOpenFile(h.path)}
                    className="flex w-full flex-col items-start gap-0.5 border-0 px-2 py-1.5 text-left text-[12px]"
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
                    <span className="w-full truncate font-mono text-[11px] opacity-90">
                      {h.path}
                      <span style={{ color: shell.fgDim }}> :{h.line}</span>
                    </span>
                    <span
                      className="block w-full truncate text-[11px] opacity-80"
                      style={{ color: active ? "#e0e0e0" : shell.fgDim }}
                    >
                      {h.preview}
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
