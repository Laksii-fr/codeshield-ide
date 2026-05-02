import fs from "fs/promises";
import path from "path";
import { repoPath } from "@/lib/workspace";

const SKIP_DIR_NAMES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
  "vendor",
  ".turbo",
  "target",
]);

/** Text-ish files we attempt to search (same spirit as security scan list). */
const TEXT_EXT =
  /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|py|go|java|kt|kts|rb|php|rs|sql|json|ya?ml|toml|html|vue|svelte|css|scss|less|mdx?|txt|md|env|sh|bash|zsh|ps1|bat|cmd|dockerfile|prisma)$/i;

const DEFAULT_MAX_FILES = 400;
const DEFAULT_MAX_HITS = 200;
const MAX_READ_BYTES = 400_000;

export type RepoSearchHit = {
  path: string;
  line: number;
  preview: string;
};

function toPosix(rel: string) {
  return rel.split(path.sep).join("/");
}

function lineIncludes(
  line: string,
  needle: string,
  caseSensitive: boolean,
): boolean {
  if (caseSensitive) return line.includes(needle);
  return line.toLowerCase().includes(needle.toLowerCase());
}

/**
 * Best-effort text search under the workspace clone (skips large / binary dirs).
 */
export async function searchInRepo(
  repoFullName: string,
  rawQuery: string,
  opts: {
    maxFiles?: number;
    maxHits?: number;
    caseSensitive?: boolean;
  } = {},
): Promise<RepoSearchHit[]> {
  const query = rawQuery.trim();
  if (query.length < 2) return [];

  const maxFiles = opts.maxFiles ?? DEFAULT_MAX_FILES;
  const maxHits = opts.maxHits ?? DEFAULT_MAX_HITS;
  const caseSensitive = opts.caseSensitive ?? false;

  const root = repoPath(repoFullName);
  const hits: RepoSearchHit[] = [];
  let filesScanned = 0;

  async function walk(absDir: string, relPrefix: string): Promise<void> {
    if (hits.length >= maxHits || filesScanned >= maxFiles) return;

    let dirents;
    try {
      dirents = await fs.readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    dirents.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );

    for (const d of dirents) {
      if (hits.length >= maxHits || filesScanned >= maxFiles) return;
      if (d.name.startsWith(".")) continue;
      const abs = path.join(absDir, d.name);
      const rel = relPrefix ? `${relPrefix}/${d.name}` : d.name;

      if (d.isDirectory()) {
        if (SKIP_DIR_NAMES.has(d.name)) continue;
        await walk(abs, rel);
        continue;
      }

      if (!d.isFile()) continue;
      if (!TEXT_EXT.test(d.name) && !/^dockerfile$/i.test(d.name)) continue;

      let st;
      try {
        st = await fs.stat(abs);
      } catch {
        continue;
      }
      if (st.size > MAX_READ_BYTES) continue;

      filesScanned += 1;
      let content: string;
      try {
        content = await fs.readFile(abs, "utf-8");
      } catch {
        continue;
      }

      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (hits.length >= maxHits) return;
        const line = lines[i] ?? "";
        if (!lineIncludes(line, query, caseSensitive)) continue;
        hits.push({
          path: toPosix(rel),
          line: i + 1,
          preview: line.length > 200 ? `${line.slice(0, 197)}…` : line,
        });
      }
    }
  }

  await walk(root, "");
  return hits;
}
