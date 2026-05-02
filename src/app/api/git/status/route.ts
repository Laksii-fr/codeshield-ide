import fs from "fs/promises";
import { execFile } from "child_process";
import { promisify } from "util";
import path from "path";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { assertValidFullName, repoPath } from "@/lib/workspace";

export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

export type GitStatusRow = {
  /** First two chars from `git status --porcelain` (e.g. `M `, `??`). */
  status: string;
  /** Repo-relative path suitable for opening in the IDE. */
  path: string;
};

function parsePorcelainPath(rest: string): string {
  const t = rest.trim();
  if (t.includes(" -> ")) {
    const parts = t.split(" -> ");
    return (parts[parts.length - 1] ?? t).trim();
  }
  return t;
}

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repo = (searchParams.get("repo") ?? "").trim();
  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const root = repoPath(repo);
  const gitDir = path.join(root, ".git");
  try {
    const st = await fs.stat(gitDir);
    if (!st.isDirectory()) {
      return NextResponse.json(
        { error: "Not a git repository", files: [] as GitStatusRow[] },
        { status: 404 },
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: "Repository not cloned in workspace",
        files: [] as GitStatusRow[],
      },
      { status: 404 },
    );
  }

  let stdout: string;
  try {
    const r = await execFileAsync("git", ["status", "--porcelain"], {
      cwd: root,
      timeout: 30_000,
      maxBuffer: 5 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LANG: "C.UTF-8" },
    });
    stdout = r.stdout?.toString() ?? "";
  } catch (e) {
    const err = e as { stderr?: string; message?: string };
    return NextResponse.json(
      {
        error: "git status failed",
        detail: err.stderr ?? err.message ?? String(e),
        files: [] as GitStatusRow[],
      },
      { status: 500 },
    );
  }

  const files: GitStatusRow[] = [];
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue;
    if (line.length < 4) continue;
    const status = line.slice(0, 2);
    const rest = line.slice(3);
    const posixPath = parsePorcelainPath(rest).replace(/\\/g, "/");
    if (posixPath) {
      files.push({ status, path: posixPath });
    }
  }

  return NextResponse.json({ files });
}
