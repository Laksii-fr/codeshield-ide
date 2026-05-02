import fs from "fs/promises";
import path from "path";
import type { Prisma } from "@prisma/client";
import { getRepoSecurityScanDelegate } from "@/lib/prisma-repo-security-scan";
import { assertValidFullName, repoPath } from "@/lib/workspace";
import { listRepoSourceFiles } from "@/lib/list-repo-source-files";
import {
  aggregateSeverityCounts,
  auditFileForRepoReport,
} from "@/lib/security-scan-repo-llm";
import type {
  RepoReportVulnerability,
  RepoScanResultChunk,
} from "@/types/repo-security-report";

export async function fetchGithubMeta(
  accessToken: string,
  repoFullName: string,
): Promise<{ githubUserId: string | null; repoGithubId: string | null }> {
  const [owner, repo] = repoFullName.split("/");
  let githubUserId: string | null = null;
  let repoGithubId: string | null = null;
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  try {
    const u = await fetch("https://api.github.com/user", { headers });
    if (u.ok) {
      const j = (await u.json()) as { id?: number };
      if (j.id != null) githubUserId = String(j.id);
    }
  } catch {
    /* ignore */
  }
  try {
    const r = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
    });
    if (r.ok) {
      const j = (await r.json()) as { id?: number };
      if (j.id != null) repoGithubId = String(j.id);
    }
  } catch {
    /* ignore */
  }
  return { githubUserId, repoGithubId };
}

export async function runRepoSecurityScanAndPersist(params: {
  userId: string;
  repoFullName: string;
  githubUserId?: string | null;
  repoGithubId?: string | null;
  maxFiles?: number;
}) {
  assertValidFullName(params.repoFullName);
  const root = repoPath(params.repoFullName);
  try {
    await fs.access(root);
  } catch {
    throw new Error(
      "Repository is not cloned locally. Clone it from the dashboard, then open the IDE again.",
    );
  }

  const useOpenAI = Boolean(process.env.OPENAI_API_KEY);
  const files = await listRepoSourceFiles(params.repoFullName, {
    maxFiles: params.maxFiles ?? 35,
  });

  const scanResults: RepoScanResultChunk[] = [];
  const collected: RepoReportVulnerability[] = [];

  let chunk = 0;
  for (const rel of files) {
    chunk++;
    const abs = path.join(root, ...rel.split("/"));
    try {
      const content = await fs.readFile(abs, "utf-8");
      const vulns = await auditFileForRepoReport({
        content,
        filePath: rel,
        useOpenAI,
      });
      collected.push(...vulns);
      scanResults.push({
        chunk_id: chunk,
        file_path: rel,
        vulnerabilities: vulns,
        scan_status: "completed",
        error_message: null,
      });
    } catch (e) {
      scanResults.push({
        chunk_id: chunk,
        file_path: rel,
        vulnerabilities: [],
        scan_status: "failed",
        error_message: e instanceof Error ? e.message : String(e),
      });
    }
  }

  const agg = aggregateSeverityCounts(collected);
  const now = new Date();

  return getRepoSecurityScanDelegate().create({
    data: {
      userId: params.userId,
      githubUserId: params.githubUserId ?? null,
      repoGithubId: params.repoGithubId ?? null,
      repoName: params.repoFullName,
      totalVulnerabilities: agg.total_vulnerabilities,
      criticalCount: agg.critical_count,
      highCount: agg.high_count,
      mediumCount: agg.medium_count,
      lowCount: agg.low_count,
      infoCount: agg.info_count,
      scanResults: scanResults as Prisma.InputJsonValue,
      scanCompletedAt: now,
    },
  });
}
