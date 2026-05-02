import fs from "fs/promises";
import { execFile } from "child_process";
import { promisify } from "util";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import {
  WORKSPACE_ROOT,
  assertValidFullName,
  fullNameFromCloneUrl,
  githubAuthedCloneUrl,
  repoPath,
} from "@/lib/workspace";

export const dynamic = "force-dynamic";

const execFileAsync = promisify(execFile);

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (!url) {
    return NextResponse.json({ error: "Missing url" }, { status: 400 });
  }

  const fullName = fullNameFromCloneUrl(url);
  if (!fullName) {
    return NextResponse.json({ error: "Could not parse owner/repo from url" }, { status: 400 });
  }

  try {
    assertValidFullName(fullName);
  } catch {
    return NextResponse.json({ error: "Invalid repo identifier" }, { status: 400 });
  }

  const cloneUrl =
    url.startsWith("http://") || url.startsWith("https://")
      ? url
      : `https://github.com/${fullName}.git`;
  const authed = githubAuthedCloneUrl(cloneUrl, accessToken);
  const dest = repoPath(fullName);

  await fs.mkdir(WORKSPACE_ROOT, { recursive: true });
  await fs.rm(dest, { recursive: true, force: true }).catch(() => {});

  try {
    await execFileAsync(
      "git",
      ["clone", "--depth", "1", authed, dest],
      { timeout: 180_000, maxBuffer: 10 * 1024 * 1024 },
    );
  } catch (e: unknown) {
    const err = e as { stderr?: string; message?: string };
    return NextResponse.json(
      {
        error: "git clone failed",
        detail: err.stderr ?? err.message ?? String(e),
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, repo: fullName });
}
