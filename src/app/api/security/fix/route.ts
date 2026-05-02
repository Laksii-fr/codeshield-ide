import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { openaiChatJson } from "@/lib/openai-json";
import type { SecurityFinding } from "@/types/security";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { code?: string; finding?: SecurityFinding };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = typeof body.code === "string" ? body.code : "";
  const finding = body.finding;
  if (!code || !finding?.title) {
    return NextResponse.json(
      { error: "Missing code or finding" },
      { status: 400 },
    );
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json(
      {
        error:
          "OPENAI_API_KEY is not set. Configure it in .env to enable LLM fixes (still local-only in the editor).",
      },
      { status: 503 },
    );
  }

  try {
    const fixed = await openaiChatJson({
      system: `You are a senior security engineer. The user will send a full source file and one vulnerability finding.
Return ONLY the complete corrected file contents as plain text — no markdown fences, no commentary before or after.
Preserve formatting, imports, and unrelated code. Fix only what is needed to remediate the described issue.`,
      user: [
        `Finding: ${finding.title} (rule: ${finding.ruleId}, line ${finding.line})`,
        `Scanner description: ${finding.description}`,
        "",
        "Full file:",
        code.slice(0, 120_000),
      ].join("\n"),
      maxTokens: 8192,
    });

    const cleaned = fixed
      .replace(/^```[\w]*\n?/i, "")
      .replace(/\n?```$/i, "")
      .trim();

    return NextResponse.json({ fixedCode: cleaned });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error ? e.message : "LLM fix failed",
      },
      { status: 500 },
    );
  }
}
