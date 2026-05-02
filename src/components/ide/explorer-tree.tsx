"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  File as FileIcon,
  Folder,
} from "lucide-react";

type Entry = { name: string; type: "file" | "dir" };

type Shell = {
  border: string;
  listHover: string;
  listActive: string;
  fg: string;
  fgDim: string;
};

function joinRel(parent: string, name: string) {
  return parent ? `${parent}/${name}` : name;
}

type Props = {
  repoFullName: string;
  repoLabel: string;
  shell: Shell;
  openFilePath: string | null;
  fileLoading: boolean;
  onOpenFile: (relativePath: string) => void;
};

export function IdeExplorerTree({
  repoFullName,
  repoLabel,
  shell,
  openFilePath,
  fileLoading,
  onOpenFile,
}: Props) {
  const [cache, setCache] = useState<Map<string, Entry[]>>(new Map());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [loadingDirs, setLoadingDirs] = useState<Set<string>>(new Set());
  const [rootError, setRootError] = useState<string | null>(null);

  const fetchDir = useCallback(
    async (rel: string) => {
      const qs = new URLSearchParams({ repo: repoFullName });
      if (rel) qs.set("path", rel);
      const res = await fetch(`/api/files?${qs.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      const entries = Array.isArray(data.entries)
        ? (data.entries as Entry[])
        : [];
      setCache((prev) => new Map(prev).set(rel, entries));
    },
    [repoFullName],
  );

  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      setCache(new Map());
      setExpanded(new Set());
      setRootError(null);
      void (async () => {
        try {
          await fetchDir("");
        } catch (e) {
          if (!cancelled) {
            setRootError(
              e instanceof Error ? e.message : "Failed to load explorer",
            );
          }
        }
      })();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [repoFullName, fetchDir]);

  const toggleDir = async (dirRel: string) => {
    if (expanded.has(dirRel)) {
      setExpanded((prev) => {
        const n = new Set(prev);
        n.delete(dirRel);
        return n;
      });
      return;
    }
    if (!cache.has(dirRel)) {
      setLoadingDirs((d) => new Set(d).add(dirRel));
      try {
        await fetchDir(dirRel);
      } catch {
        setLoadingDirs((d) => {
          const n = new Set(d);
          n.delete(dirRel);
          return n;
        });
        return;
      }
      setLoadingDirs((d) => {
        const n = new Set(d);
        n.delete(dirRel);
        return n;
      });
    }
    setExpanded((prev) => new Set(prev).add(dirRel));
  };

  const renderDir = (parentRel: string, depth: number) => {
    const entries = cache.get(parentRel);
    if (!entries) return null;

    return (
      <ul className="list-none p-0 m-0">
        {entries.map((entry) => {
          const rel = joinRel(parentRel, entry.name);
          const pad = 8 + depth * 12;
          const isDir = entry.type === "dir";
          const isOpen = expanded.has(rel);
          const loading = loadingDirs.has(rel);

          if (isDir) {
            return (
              <li key={rel} className="list-none">
                <button
                  type="button"
                  onClick={() => void toggleDir(rel)}
                  className="flex w-full cursor-pointer items-center gap-0.5 border-0 py-[3px] pr-2 text-left text-[13px]"
                  style={{
                    paddingLeft: pad,
                    backgroundColor: "transparent",
                    color: shell.fg,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = shell.listHover;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }}
                >
                  {loading ? (
                    <ChevronRight
                      className="size-4 shrink-0 opacity-40"
                      aria-hidden
                    />
                  ) : isOpen ? (
                    <ChevronDown
                      className="size-4 shrink-0 opacity-80"
                      aria-hidden
                    />
                  ) : (
                    <ChevronRight
                      className="size-4 shrink-0 opacity-80"
                      aria-hidden
                    />
                  )}
                  <Folder
                    className="size-4 shrink-0 opacity-85"
                    strokeWidth={1.5}
                  />
                  <span className="truncate">{entry.name}</span>
                </button>
                {isOpen ? renderDir(rel, depth + 1) : null}
              </li>
            );
          }

          const active = openFilePath === rel;
          return (
            <li key={rel} className="list-none">
              <button
                type="button"
                disabled={fileLoading}
                onClick={() => onOpenFile(rel)}
                className="flex w-full items-center gap-1.5 border-0 py-[3px] pr-2 text-left text-[13px]"
                style={{
                  paddingLeft: pad + 4,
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
                <FileIcon
                  className="size-4 shrink-0 opacity-70"
                  strokeWidth={1.5}
                />
                <span className="truncate">{entry.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const rootEntries = cache.get("");
  const rootLoading = rootEntries === undefined && !rootError;

  return (
    <>
      <div
        className="flex h-9 shrink-0 items-center px-3 text-[11px] font-bold uppercase tracking-wide"
        style={{
          color: shell.fg,
          opacity: 0.55,
          borderBottom: `1px solid ${shell.border}`,
        }}
      >
        Explorer
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1">
        <div
          className="flex w-full items-center gap-0.5 px-2 py-1 text-left text-[13px]"
          style={{ color: shell.fg }}
        >
          <ChevronDown className="size-4 shrink-0 opacity-80" aria-hidden />
          <span className="truncate font-semibold">{repoLabel}</span>
        </div>
        {rootError ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            {rootError}{" "}
            <Link
              href="/dashboard"
              className="text-[#3794ff] underline-offset-2 hover:underline"
            >
              Dashboard
            </Link>
          </p>
        ) : rootLoading ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            Loading…
          </p>
        ) : rootEntries?.length === 0 ? (
          <p className="px-3 py-2 text-[12px]" style={{ color: shell.fgDim }}>
            Empty repository.
          </p>
        ) : (
          renderDir("", 0)
        )}
      </div>
    </>
  );
}
