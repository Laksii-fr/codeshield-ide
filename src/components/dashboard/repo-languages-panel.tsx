"use client";

import { languageColor } from "@/lib/github-lang-colors";

type Props = {
  languages: Record<string, number> | null;
  loading: boolean;
};

function sortedEntries(languages: Record<string, number>) {
  const entries = Object.entries(languages).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, b]) => s + b, 0);
  return { entries, total };
}

export function RepoLanguagesPanel({ languages, loading }: Props) {
  if (loading) {
    return (
      <div className="mt-6 rounded-sm border border-primary/10 bg-primary-container/20 px-4 py-6">
        <div className="label-caps mb-2 text-primary">Languages</div>
        <p className="text-sm text-neutral-500 font-medium">Loading from GitHub…</p>
      </div>
    );
  }

  if (!languages || Object.keys(languages).length === 0) {
    return (
      <div className="mt-6 rounded-sm border border-primary/10 bg-primary-container/20 px-4 py-6">
        <div className="label-caps mb-2 text-primary">Languages</div>
        <p className="text-sm text-neutral-500 font-medium">
          No language data for this repository.
        </p>
      </div>
    );
  }

  const { entries, total } = sortedEntries(languages);

  return (
    <div className="mt-6 space-y-4">
      <div className="label-caps text-primary">Languages</div>
      {/* GitHub-style stacked bar (flex-grow ∝ bytes) */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-primary/10">
        {entries.map(([lang, bytes]) => {
          const pct = total > 0 ? (bytes / total) * 100 : 0;
          if (pct <= 0) return null;
          return (
            <div
              key={lang}
              title={`${lang}: ${pct.toFixed(1)}%`}
              className="h-full min-w-[3px] shrink-0"
              style={{
                flexGrow: bytes,
                flexBasis: 0,
                backgroundColor: languageColor(lang),
              }}
            />
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {entries.map(([lang, bytes]) => {
          const pct = total > 0 ? (bytes / total) * 100 : 0;
          return (
            <li key={lang} className="flex items-center gap-2 font-medium text-primary">
              <span
                className="inline-block size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: languageColor(lang) }}
                aria-hidden
              />
              <span className="font-semibold">{lang}</span>
              <span className="text-neutral-500 tabular-nums">
                {pct.toFixed(1)}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
