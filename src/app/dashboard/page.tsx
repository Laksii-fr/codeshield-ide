"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession, signIn, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { idePathFromFullName } from "@/lib/ide-routes";
import { RepoLanguagesPanel } from "@/components/dashboard/repo-languages-panel";

type GhRepo = {
  id: number;
  name: string;
  full_name: string;
  clone_url: string;
  private: boolean;
};

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [repos, setRepos] = useState<GhRepo[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [selectedFullName, setSelectedFullName] = useState("");
  const [languages, setLanguages] = useState<Record<string, number> | null>(null);
  const [languagesLoading, setLanguagesLoading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      void signIn("github", { callbackUrl: "/dashboard" });
    }
  }, [status]);

  const loadRepos = useCallback(async () => {
    setReposLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/repos");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      setRepos(data.repos ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load repos");
      setRepos([]);
    } finally {
      setReposLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    const id = window.setTimeout(() => {
      void loadRepos();
    }, 0);
    return () => window.clearTimeout(id);
  }, [status, loadRepos]);

  const selectedRepo = useMemo(
    () => repos.find((r) => r.full_name === selectedFullName) ?? null,
    [repos, selectedFullName],
  );

  const fetchLanguages = useCallback(async (fullName: string) => {
    if (!fullName) {
      setLanguages(null);
      return;
    }
    setLanguagesLoading(true);
    setLanguages(null);
    setError(null);
    try {
      const res = await fetch(
        `/api/repo-languages?repo=${encodeURIComponent(fullName)}`,
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? data.detail ?? `HTTP ${res.status}`);
      }
      setLanguages(
        data.languages && typeof data.languages === "object"
          ? (data.languages as Record<string, number>)
          : {},
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load languages");
      setLanguages({});
    } finally {
      setLanguagesLoading(false);
    }
  }, []);

  const handleSelectChange = (fullName: string) => {
    setSelectedFullName(fullName);
    if (!fullName) {
      setLanguages(null);
      return;
    }
    void fetchLanguages(fullName);
  };

  const handleOpenInEditor = async () => {
    if (!selectedRepo) return;
    setError(null);
    setOpening(true);
    try {
      const res = await fetch("/api/git/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: selectedRepo.clone_url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail ?? data.error ?? `HTTP ${res.status}`);
      }
      const fullName = (data.repo as string) ?? selectedRepo.full_name;
      router.push(idePathFromFullName(fullName));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Clone failed");
    } finally {
      setOpening(false);
    }
  };

  const canConfirm =
    Boolean(selectedRepo) && !languagesLoading && !reposLoading;

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary font-medium">
        Loading session…
      </div>
    );
  }

  if (status === "authenticated" && !session?.user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-primary">
        <p className="max-w-md text-sm font-medium">
          Your session is active but user profile data is missing. Try signing out
          and signing in again.
        </p>
        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: "/" })}
          className="bg-primary text-on-primary px-6 py-2 text-[10px] font-black uppercase tracking-widest"
        >
          Sign out
        </button>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-primary text-sm font-medium">
        Redirecting to sign in…
      </div>
    );
  }

  const displayName = session.user.name ?? session.user.email ?? "there";

  return (
    <div className="min-h-screen bg-background text-on-background selection:bg-primary/10">
      <header className="fixed top-0 left-0 right-0 z-[100] bg-background/80 backdrop-blur-md border-b border-primary/10">
        <div className="max-w-7xl mx-auto px-6 h-20 flex justify-between items-baseline pt-8">
          <Link href="/" className="text-left hover:opacity-80 transition-opacity">
            <div className="label-caps">Workspace</div>
            <div className="text-lg font-black uppercase text-primary">
              CodeShield IDE
            </div>
          </Link>
          <div className="flex items-baseline gap-8">
            <span className="label-caps text-primary/50 max-w-[200px] truncate hidden sm:inline">
              {displayName}
            </span>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              className="bg-primary text-on-primary px-6 py-2 text-[10px] font-black uppercase tracking-widest hover:opacity-90 cursor-pointer transition-all"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="grid-pattern pt-28 pb-16 px-6 min-h-[calc(100vh-5rem)] flex flex-col items-center justify-start">
        <div className="w-full max-w-lg">
          <div className="label-caps mb-2 text-center sm:text-left">
            Volume 012 / Repository
          </div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-primary text-center sm:text-left mb-2">
            Open workspace
          </h1>
          <p className="text-neutral-600 text-sm leading-relaxed font-medium text-center sm:text-left mb-8">
            Pick a repository, review languages, then confirm to clone and open
            the editor.
          </p>

          {error ? (
            <div className="mb-6 border-2 border-error/30 bg-error/5 px-4 py-3 text-sm text-error font-medium">
              {error}
            </div>
          ) : null}

          <article className="editorial-card p-6 sm:p-8">
            <div className="label-caps mb-3 text-primary">Repository</div>
            <label htmlFor="repo-select" className="sr-only">
              Select repository
            </label>
            <select
              id="repo-select"
              value={selectedFullName}
              disabled={reposLoading || opening}
              onChange={(e) => handleSelectChange(e.target.value)}
              className="w-full cursor-pointer appearance-none rounded-sm border-2 border-primary bg-white px-4 py-3.5 pr-10 text-sm font-semibold text-primary shadow-sm outline-none transition-colors hover:bg-primary-container/30 focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%231a1a1a'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`,
                backgroundRepeat: "no-repeat",
                backgroundPosition: "right 0.75rem center",
                backgroundSize: "1.25rem",
              }}
            >
              <option value="">
                {reposLoading ? "Loading repositories…" : "Choose a repository…"}
              </option>
              {repos.map((r) => (
                <option key={r.id} value={r.full_name}>
                  {r.full_name}
                  {r.private ? " (private)" : ""}
                </option>
              ))}
            </select>

            {selectedFullName ? (
              <RepoLanguagesPanel
                languages={languages}
                loading={languagesLoading}
              />
            ) : null}

            <div className="mt-8 border-t border-primary/10 pt-6">
              <button
                type="button"
                disabled={!canConfirm || opening || !selectedRepo}
                onClick={() => void handleOpenInEditor()}
                className="w-full bg-primary text-on-primary py-4 text-[10px] font-black uppercase tracking-[0.2em] hover:opacity-90 transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
              >
                {opening
                  ? "Cloning & opening…"
                  : "Open in editor — confirm"}
              </button>
              <p className="mt-3 text-center text-[11px] text-neutral-500 font-medium leading-snug">
                Clones a shallow copy locally, then opens the IDE.{" "}
                {selectedRepo?.private ? "Private repo." : ""}
              </p>
            </div>
          </article>

          {!reposLoading && repos.length === 0 && !error ? (
            <p className="mt-6 text-center text-sm text-neutral-500 font-medium">
              No repositories returned. Try signing out and signing in again.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
