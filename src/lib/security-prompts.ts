/**
 * Shared security-audit guidance (aligned with CS-ide `vulnerability_detector` prompts).
 * @see CS-ide/app/helpers/vulnerability_detector.py
 */

/** User-message checklist: categories the model should actively look for. */
export const VULNERABILITY_FOCUS_CHECKLIST = `Please identify security vulnerabilities in the code. Focus on:
1. Injection vulnerabilities (SQL, NoSQL, Command, LDAP, etc.)
2. Authentication and authorization flaws
3. Sensitive data exposure
4. XML External Entities (XXE)
5. Broken access control
6. Security misconfiguration
7. Cross-Site Scripting (XSS)
8. Insecure deserialization
9. Using components with known vulnerabilities
10. Insufficient logging and monitoring
11. Cryptographic failures
12. Server-Side Request Forgery (SSRF)
13. Race conditions
14. Path traversal
15. Insecure random number generation
16. Hardcoded secrets/credentials
17. Insecure direct object references`;

/** System-level instruction for plain-language remediation text (CS-ide “vibe coder”). */
export const VIBE_CODER_SYSTEM_GUIDANCE = `For any plain-language / “vibe coder” style explanation fields: write so a developer can understand and fix the issue quickly—short steps, minimal jargon, and tiny code examples only when they clarify the fix.`;

export const SENIOR_EXPERT_ROLE =
  "You are a senior security expert specializing in code vulnerability analysis. Provide accurate, evidence-based findings tied to specific lines in the supplied source. Avoid hypothetical issues with no basis in the code shown.";
