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
export const maxDuration = 120;

const execFileAsync = promisify(execFile);

/** Stable, unique branch name derived from `owner/repo` + UTC time (no client input). */
function autoBranchName(repoFullName: string): string {
  const slug = repoFullName
    .toLowerCase()
    .replace(/\//g, "-")
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "repo";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  return `codeshield/${slug}-llm-${stamp}`;
}

function autoCommitMessage(repoFullName: string): string {
  const stamp = new Date().toISOString();
  return `fix(security): CodeShield automated changes for ${repoFullName} @ ${stamp}`;
}

async function git(
  cwd: string,
  args: string[],
  timeout = 90_000,
): Promise<{ stdout: string; stderr: string }> {
  const r = await execFileAsync("git", args, {
    cwd,
    timeout,
    maxBuffer: 20 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LANG: "C.UTF-8" },
  });
  return {
    stdout: r.stdout?.toString() ?? "",
    stderr: r.stderr?.toString() ?? "",
  };
}

async function branchExistsLocal(cwd: string, branch: string): Promise<boolean> {
  try {
    await execFileAsync(
      "git",
      ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`],
      { cwd },
    );
    return true;
  } catch {
    return false;
  }
}

/** Default branch on origin (e.g. `main`). */
async function detectDefaultBranchName(cwd: string): Promise<string> {
  try {
    const { stdout } = await git(cwd, ["symbolic-ref", "refs/remotes/origin/HEAD"]);
    const m = stdout.trim().match(/refs\/remotes\/origin\/(.+)$/);
    if (m?.[1]) return m[1];
  } catch {
    /* fall through */
  }
  for (const candidate of ["main", "master"]) {
    try {
      await execFileAsync(
        "git",
        ["show-ref", "--verify", "--quiet", `refs/remotes/origin/${candidate}`],
        { cwd },
      );
      return candidate;
    } catch {
      /* try next */
    }
  }
  return "main";
}

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return NextResponse.json(
      {
        error:
          "Missing GitHub access token. Sign out and sign in again with GitHub (repo scope).",
      },
      { status: 401 },
    );
  }

  let body: { repo?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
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
        { error: "Not a git repository in workspace." },
        { status: 404 },
      );
    }
  } catch {
    return NextResponse.json(
      {
        error:
          "Repository is not cloned in this workspace. Clone it from the dashboard first.",
      },
      { status: 404 },
    );
  }

  const baseBranch = autoBranchName(repo);
  let branch = baseBranch;
  let n = 0;
  while (await branchExistsLocal(root, branch)) {
    n += 1;
    branch = `${baseBranch}-${n}`;
    if (n > 50) {
      return NextResponse.json(
        { error: "Could not pick a free local branch name." },
        { status: 500 },
      );
    }
  }

  const commitMessage = autoCommitMessage(repo);

  const { stdout: statusOut } = await git(root, ["status", "--porcelain"]);
  if (!statusOut.trim()) {
    return NextResponse.json(
      { error: "No local changes to commit (working tree matches last commit)." },
      { status: 400 },
    );
  }

  const remoteUrl = `https://x-access-token:${encodeURIComponent(accessToken)}@github.com/${repo}.git`;

  try {
    await git(root, ["checkout", "-b", branch]);
  } catch (e) {
    const err = e as { stderr?: string; message?: string };
    return NextResponse.json(
      {
        error: "Could not create branch",
        detail: err.stderr ?? err.message ?? String(e),
      },
      { status: 500 },
    );
  }

  try {
    await git(root, ["add", "-A"]);
    await git(
      root,
      [
        "-c",
        "user.name=CodeShield IDE",
        "-c",
        "user.email=codeshield-ide@users.noreply.github.com",
        "commit",
        "--no-verify",
        "-m",
        commitMessage,
      ],
    );
  } catch (e) {
    const err = e as { stderr?: string; message?: string };
    try {
      await git(root, ["checkout", "-"]);
    } catch {
      /* best effort: return to previous branch */
    }
    try {
      await git(root, ["branch", "-D", branch]);
    } catch {
      /* branch may still be checked out */
    }
    return NextResponse.json(
      {
        error: "Commit failed (nothing to commit after staging, or git error)",
        detail: err.stderr ?? err.message ?? String(e),
      },
      { status: 500 },
    );
  }

  try {
    /* Push without `-u` so the authed URL is not saved as the branch upstream (avoids token in .git/config). */
    await git(
      root,
      ["push", remoteUrl, `HEAD:refs/heads/${branch}`],
      120_000,
    );
  } catch (e) {
    const err = e as { stderr?: string; message?: string };
    return NextResponse.json(
      {
        error: "Push failed — check you have write access to this repo and branch name is allowed.",
        detail: err.stderr ?? err.message ?? String(e),
        branch,
        localCommitCreated: true,
      },
      { status: 502 },
    );
  }

  const defaultBranch = await detectDefaultBranchName(root);
  const compareUrl = `https://github.com/${repo}/compare/${encodeURIComponent(defaultBranch)}...${encodeURIComponent(branch)}`;

  return NextResponse.json({
    ok: true,
    branch,
    defaultBranch,
    compareUrl,
    message: commitMessage,
  });
}
