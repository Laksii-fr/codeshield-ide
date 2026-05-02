import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { getRepoSecurityScanDelegate } from "@/lib/prisma-repo-security-scan";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  let row;
  try {
    row = await getRepoSecurityScanDelegate().findFirst({
      where: { id, userId: token.sub },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  /** Mongo-style envelope for clients that expect the external report shape. */
  return NextResponse.json({
    _id: { $oid: row.id },
    user_id: row.userId,
    github_id: row.githubUserId,
    repo_id: row.repoGithubId,
    repo_name: row.repoName,
    total_vulnerabilities: row.totalVulnerabilities,
    critical_count: row.criticalCount,
    high_count: row.highCount,
    medium_count: row.mediumCount,
    low_count: row.lowCount,
    info_count: row.infoCount,
    scan_results: row.scanResults,
    scan_completed_at: row.scanCompletedAt
      ? { $date: row.scanCompletedAt.toISOString() }
      : null,
    created_at: { $date: row.createdAt.toISOString() },
    updated_at: { $date: row.updatedAt.toISOString() },
  });
}
