/** One vulnerability row — mirrors external Mongo / API reports (snake_case in JSON). */
export type RepoReportVulnerability = {
  vulnerability_type: string;
  severity: "Critical" | "High" | "Medium" | "Low" | "Info" | string;
  file_path: string;
  start_line: number;
  end_line: number;
  description: string;
  code_snippet: string;
  recommendation: string;
  cwe_id: string;
  owasp_category: string;
  vibe_coder_explanation: string;
};

/** Per-file chunk in `scan_results` (snake_case in stored JSON). */
export type RepoScanResultChunk = {
  chunk_id: number;
  file_path: string;
  vulnerabilities: RepoReportVulnerability[];
  scan_status: "completed" | "failed";
  error_message: string | null;
};

export type RepoSecurityScanCounts = {
  total_vulnerabilities: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  info_count: number;
};
