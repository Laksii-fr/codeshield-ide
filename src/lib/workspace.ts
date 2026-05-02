import path from "path";

export const WORKSPACE_ROOT = path.join(process.cwd(), ".workspace");

/** Map GitHub `owner/repo` to a single filesystem directory name. */
export function repoSlug(fullName: string) {
  return fullName.replace(/[^a-zA-Z0-9._-]/g, "__");
}

export function repoPath(fullName: string) {
  return path.join(WORKSPACE_ROOT, repoSlug(fullName));
}

const FULL_NAME_RE = /^[\w.-]+\/[\w.-]+$/;

export function assertValidFullName(fullName: string) {
  if (!FULL_NAME_RE.test(fullName)) {
    throw new Error("Invalid repo name");
  }
}

/** Derive `owner/repo` from a typical GitHub clone URL. */
export function fullNameFromCloneUrl(url: string): string | null {
  try {
    const normalized = url.trim().replace(/\.git$/i, "");
    const u = new URL(normalized.includes("://") ? normalized : `https://${normalized}`);
    const segments = u.pathname.replace(/^\//, "").split("/").filter(Boolean);
    if (segments.length < 2) return null;
    return `${segments[0]}/${segments[1]}`;
  } catch {
    return null;
  }
}

export function githubAuthedCloneUrl(httpsCloneUrl: string, token: string) {
  const u = new URL(httpsCloneUrl);
  if (u.hostname !== "github.com") return httpsCloneUrl;
  u.username = "x-access-token";
  u.password = token;
  return u.toString();
}
