import type { RepoReportVulnerability } from "@/types/repo-security-report";
import type { SecurityFinding, SecuritySeverity } from "@/types/security";

function mapSeverity(raw: string): SecuritySeverity {
  const s = raw.trim().toLowerCase();
  if (s === "critical") return "critical";
  if (s === "high") return "high";
  if (s === "medium") return "medium";
  if (s === "low") return "low";
  if (s === "info" || s === "informational") return "info";
  return "medium";
}

/**
 * Maps a repository-scan vulnerability to a Monaco-friendly finding.
 * `chunkIndex` + `vulnIndex` encode into `id` as `repo:{chunkIndex}:{vulnIndex}` for removal after fix.
 */
export function repoVulnerabilityToFinding(
  v: RepoReportVulnerability,
  filePath: string,
  chunkIndex: number,
  vulnIndex: number,
): SecurityFinding {
  const start = Math.max(1, Math.floor(v.start_line));
  const end = Math.max(start, Math.floor(v.end_line));
  const ruleId = v.vulnerability_type
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .slice(0, 80);

  return {
    id: `repo:${chunkIndex}:${vulnIndex}`,
    ruleId,
    line: start,
    endLine: end > start ? end : undefined,
    startColumn: 1,
    endColumn: 1,
    title: v.vulnerability_type,
    description: v.description,
    wholeLine: true,
    severity: mapSeverity(String(v.severity)),
    recommendation: [v.recommendation, v.vibe_coder_explanation]
      .filter(Boolean)
      .join("\n\n"),
    repoFilePath: filePath.replace(/\\/g, "/"),
  };
}
