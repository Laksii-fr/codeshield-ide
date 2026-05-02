import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { openaiChatJson } from "@/lib/openai-json";
import { VIBE_CODER_SYSTEM_GUIDANCE } from "@/lib/security-prompts";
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

  let body: { finding?: SecurityFinding; snippet?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const finding = body.finding;
  const snippet = typeof body.snippet === "string" ? body.snippet : "";
  if (!finding?.title) {
    return NextResponse.json({ error: "Missing finding" }, { status: 400 });
  }

  const staticExplain = [
    `**${finding.title}** (${finding.severity})`,
    "",
    finding.description,
    "",
    finding.recommendation
      ? `**Mitigation:** ${finding.recommendation}`
      : "**Mitigation:** Apply secure coding patterns for this rule and re-scan.",
  ].join("\n");

  const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);

  if (!hasOpenAi) {
    return NextResponse.json({
      explanation: staticExplain,
      note: "Set OPENAI_API_KEY in .env for AI-written explanations.",
    });
  }

  try {
    const text = await openaiChatJson({
      system: `You are an application security engineer. Explain the vulnerability clearly and concisely in Markdown (max ~200 words). Reference the code snippet when relevant. Do not wrap the entire answer in a single outer code fence.

${VIBE_CODER_SYSTEM_GUIDANCE}`,
      user: [
        `Finding: ${finding.title} (${finding.ruleId}, ${finding.severity})`,
        `Description from scanner: ${finding.description}`,
        snippet ? `Relevant code:\n\`\`\`\n${snippet.slice(0, 4000)}\n\`\`\`` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      maxTokens: 800,
    });
    return NextResponse.json({ explanation: text, usedLlm: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "OpenAI request failed";
    return NextResponse.json(
      {
        error: message,
        explanation: staticExplain,
        note: "OpenAI failed; showing built-in summary above.",
      },
      { status: 502 },
    );
  }
}
