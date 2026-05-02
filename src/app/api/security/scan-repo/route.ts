import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import {
  fetchGithubMeta,
  runRepoSecurityScanAndPersist,
} from "@/lib/repo-security-scan";
import { assertValidFullName } from "@/lib/workspace";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { repo?: string; maxFiles?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const maxFiles =
    typeof body.maxFiles === "number" && body.maxFiles > 0
      ? Math.min(60, Math.floor(body.maxFiles))
      : undefined;

  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const accessToken = token.accessToken as string | undefined;
  let githubUserId: string | null = null;
  let repoGithubId: string | null = null;
  if (accessToken) {
    const meta = await fetchGithubMeta(accessToken, repo);
    githubUserId = meta.githubUserId;
    repoGithubId = meta.repoGithubId;
  }

  try {
    const row = await runRepoSecurityScanAndPersist({
      userId: token.sub,
      repoFullName: repo,
      githubUserId,
      repoGithubId,
      maxFiles,
    });

    return NextResponse.json({
      ok: true,
      scanId: row.id,
      repoName: row.repoName,
      totalVulnerabilities: row.totalVulnerabilities,
      criticalCount: row.criticalCount,
      highCount: row.highCount,
      mediumCount: row.mediumCount,
      lowCount: row.lowCount,
      infoCount: row.infoCount,
      scanResults: row.scanResults,
      scanCompletedAt: row.scanCompletedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Repo scan failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
