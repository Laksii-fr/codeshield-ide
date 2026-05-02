import type { SecurityFinding } from "@/types/security";

type Rule = {
  ruleId: string;
  title: string;
  description: string;
  severity: SecurityFinding["severity"];
  /** If true, match applies to whole line after strip. */
  wholeLine?: boolean;
  /** Test line; return [startCol, endCol] 1-based inclusive, or null. Columns are 1-based for Monaco. */
  matchLine: (line: string, lineNumber: number) => [number, number] | null;
};

function colRangeFromRegex(
  line: string,
  re: RegExp,
): [number, number] | null {
  const m = re.exec(line);
  if (!m || m.index === undefined) return null;
  const start = m.index + 1;
  const end = m.index + m[0].length;
  return [start, end];
}

const rules: Rule[] = [
  {
    ruleId: "sql-template-interpolation",
    title: "Potential SQL injection",
    description:
      "User-controlled values appear inside a SQL string. Use parameterized queries (e.g. placeholders) instead of string concatenation or template literals.",
    severity: "high",
    matchLine: (line) => {
      if (!/SELECT|INSERT|UPDATE|DELETE|FROM|WHERE/i.test(line)) return null;
      if (/\$\{[^}]+\}/.test(line) && /(`|'|").*(`|'|")/.test(line))
        return colRangeFromRegex(line, /\$\{[^}]+\}/);
      if (/(\+|\s)\s*(req\.|request\.|params|query|body)/i.test(line))
        return colRangeFromRegex(
          line,
          /(query|execute|exec)\s*\([^)]*\+[^)]*\)/i,
        ) ?? colRangeFromRegex(line, /`[^`]*\$\{/);
      return null;
    },
  },
  {
    ruleId: "eval-usage",
    title: "Dangerous eval",
    description:
      "`eval` executes arbitrary code and is a common source of remote code execution. Refactor to structured parsing or safe APIs.",
    severity: "high",
    wholeLine: true,
    matchLine: (line) => {
      if (!/\beval\s*\(/i.test(line)) return null;
      return [1, Math.max(1, line.length)];
    },
  },
  {
    ruleId: "dangerously-set-inner-html",
    title: "Cross-site scripting (XSS) risk",
    description:
      "`dangerouslySetInnerHTML` can introduce XSS if the HTML is derived from user input. Sanitize with a trusted allowlist or avoid raw HTML.",
    severity: "high",
    matchLine: (line) => {
      if (!/dangerouslySetInnerHTML/i.test(line)) return null;
      return colRangeFromRegex(line, /dangerouslySetInnerHTML\s*=\s*\{[^}]+\}/) ??
        colRangeFromRegex(line, /dangerouslySetInnerHTML/) ?? [1, line.length];
    },
  },
  {
    ruleId: "inner-html-assignment",
    title: "DOM XSS via innerHTML",
    description:
      "Assigning to `innerHTML` with dynamic content can lead to XSS. Prefer `textContent`, DOMPurify, or framework-safe bindings.",
    severity: "medium",
    matchLine: (line) => {
      if (!/\.innerHTML\s*=/i.test(line)) return null;
      return colRangeFromRegex(line, /\.innerHTML\s*=\s*[^;]+/i);
    },
  },
  {
    ruleId: "hardcoded-secret",
    title: "Possible hardcoded secret",
    description:
      "API keys, tokens, or passwords in source code can leak via version control. Move secrets to environment variables or a secret manager.",
    severity: "medium",
    matchLine: (line) => {
      if (
        !/(api[_-]?key|apikey|secret|password|token|auth)\s*[:=]\s*['"][^'"]{8,}['"]/i.test(
          line,
        )
      )
        return null;
      return colRangeFromRegex(
        line,
        /(api[_-]?key|apikey|secret|password|token|auth)\s*[:=]\s*['"][^'"]+['"]/i,
      );
    },
  },
  {
    ruleId: "child-process-shell",
    title: "Command injection risk",
    description:
      "Spawning shells with interpolated user input can lead to command injection. Use `execFile` with an argument array and no shell.",
    severity: "high",
    matchLine: (line) => {
      if (!/(exec|spawn)\s*\(/i.test(line)) return null;
      if (/(\$\{|`|\+.*req\.|shell:\s*true)/i.test(line))
        return colRangeFromRegex(line, /(exec|spawn)\s*\([^)]*\)/i);
      return null;
    },
  },
  {
    ruleId: "insecure-random",
    title: "Weak randomness for security context",
    description:
      "`Math.random` is not cryptographically secure. Use `crypto.getRandomValues` or `crypto.randomUUID` for tokens or secrets.",
    severity: "low",
    matchLine: (line) => {
      if (!/Math\.random\s*\(\)/.test(line)) return null;
      if (/token|secret|password|session|csrf|nonce/i.test(line))
        return colRangeFromRegex(line, /Math\.random\s*\(\)/);
      return null;
    },
  },
];

export function scanSource(content: string): SecurityFinding[] {
  const lines = content.split(/\r?\n/);
  const out: SecurityFinding[] = [];
  const seen = new Set<string>();

  lines.forEach((line, i) => {
    const lineNumber = i + 1;
    for (const rule of rules) {
      const range = rule.matchLine(line, lineNumber);
      if (!range) continue;
      const [startColumn, endColumn] = range;
      const id = `${rule.ruleId}:${lineNumber}:${startColumn}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        ruleId: rule.ruleId,
        line: lineNumber,
        startColumn,
        endColumn: Math.max(startColumn, endColumn),
        title: rule.title,
        description: rule.description,
        wholeLine: rule.wholeLine,
        severity: rule.severity,
      });
    }
  });

  return out.sort((a, b) => a.line - b.line || a.startColumn - b.startColumn);
}
