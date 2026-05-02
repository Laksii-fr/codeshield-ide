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

const SOURCE_EXT =
  /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|py|go|java|kt|kts|rb|php|rs|sql|json|ya?ml|toml|html|vue|svelte|css|scss|less|mdx?|env|sh|bash|zsh|ps1|bat|cmd|dockerfile|prisma)$/i;

const MAX_DEFAULT_FILES = 40;
const MAX_FILE_BYTES = 220_000;

function toPosix(rel: string) {
  return rel.split(path.sep).join("/");
}

export type ListRepoFilesOptions = {
  maxFiles?: number;
  maxFileBytes?: number;
};

/**
 * Lists repo-relative POSIX paths suitable for security scanning (text-ish sources, size-capped).
 */
export async function listRepoSourceFiles(
  repoFullName: string,
  options: ListRepoFilesOptions = {},
): Promise<string[]> {
  const root = repoPath(repoFullName);
  const maxFiles = options.maxFiles ?? MAX_DEFAULT_FILES;
  const maxFileBytes = options.maxFileBytes ?? MAX_FILE_BYTES;
  const out: string[] = [];

  async function walk(absDir: string, relPrefix: string) {
    if (out.length >= maxFiles) return;
    let dirents;
    try {
      dirents = await fs.readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    dirents.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

    for (const d of dirents) {
      if (out.length >= maxFiles) break;
      if (d.name.startsWith(".")) continue;
      const abs = path.join(absDir, d.name);
      const rel = relPrefix ? `${relPrefix}/${d.name}` : d.name;

      if (d.isDirectory()) {
        if (SKIP_DIR_NAMES.has(d.name)) continue;
        await walk(abs, rel);
        continue;
      }

      if (!d.isFile()) continue;
      const isSource =
        SOURCE_EXT.test(d.name) || /^dockerfile$/i.test(d.name);
      if (!isSource) continue;

      let st;
      try {
        st = await fs.stat(abs);
      } catch {
        continue;
      }
      if (st.size > maxFileBytes) continue;

      out.push(toPosix(rel));
    }
  }

  await walk(root, "");
  return out;
}
