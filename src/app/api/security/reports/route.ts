import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { getRepoSecurityScanDelegate } from "@/lib/prisma-repo-security-scan";
import { assertValidFullName } from "@/lib/workspace";

export const dynamic = "force-dynamic";

type ReportListRow = {
  id: string;
  repoName: string;
  githubUserId: string | null;
  repoGithubId: string | null;
  totalVulnerabilities: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  infoCount: number;
  scanCompletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo")?.trim() ?? "";
  if (!repo) {
    return NextResponse.json({ error: "Missing repo query" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  let rows: ReportListRow[];
  try {
    rows = (await getRepoSecurityScanDelegate().findMany({
      where: { userId: token.sub, repoName: repo },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        repoName: true,
        githubUserId: true,
        repoGithubId: true,
        totalVulnerabilities: true,
        criticalCount: true,
        highCount: true,
        mediumCount: true,
        lowCount: true,
        infoCount: true,
        scanCompletedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    })) as ReportListRow[];
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json(
      { error: message, reports: [] },
      { status: 503 },
    );
  }

  return NextResponse.json({
    reports: rows.map((r) => ({
      id: r.id,
      user_id: token.sub,
      github_id: r.githubUserId,
      repo_id: r.repoGithubId,
      repo_name: r.repoName,
      total_vulnerabilities: r.totalVulnerabilities,
      critical_count: r.criticalCount,
      high_count: r.highCount,
      medium_count: r.mediumCount,
      low_count: r.lowCount,
      info_count: r.infoCount,
      scan_completed_at: r.scanCompletedAt?.toISOString() ?? null,
      created_at: r.createdAt.toISOString(),
      updated_at: r.updatedAt.toISOString(),
    })),
  });
}
