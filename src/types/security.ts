export type SecuritySeverity =
  | "critical"
  | "high"
  | "medium"
  | "low"
  | "info";

export type SecurityFinding = {
  id: string;
  ruleId: string;
  line: number;
  /** When set and greater than `line`, the highlight spans through this line (inclusive). */
  endLine?: number;
  startColumn: number;
  endColumn: number;
  title: string;
  description: string;
  /** When true, highlight entire line (column range still used for hover anchor). */
  wholeLine?: boolean;
  severity: SecuritySeverity;
  recommendation?: string;
  /** Present when this finding came from a whole-repo scan (used for removal / fix bookkeeping). */
  repoFilePath?: string;
};
