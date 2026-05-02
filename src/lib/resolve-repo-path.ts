import path from "path";
import { repoPath } from "@/lib/workspace";

/**
 * Resolve a forward-slash repo-relative path inside the clone root.
 * `relativePath` empty string = repo root. Rejects `..` and escapes.
 */
export function safeResolveInsideRepo(
  repoFullName: string,
  relativePath: string,
): { root: string; abs: string } {
  const root = path.resolve(repoPath(repoFullName));
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.length > 0 ? normalized.split("/") : [];
  for (const s of segments) {
    if (s === "" || s === "." || s === "..") {
      throw new Error("Invalid path segment");
    }
  }
  const abs =
    segments.length === 0 ? root : path.resolve(path.join(root, ...segments));
  const rel = path.relative(root, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Path escapes repository root");
  }
  return { root, abs };
}
