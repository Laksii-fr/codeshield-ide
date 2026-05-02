import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { scanSourceWithOpenAI } from "@/lib/security-scan-llm";
import { scanSource } from "@/lib/security-scan";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { content?: string; language?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content : "";

  if (process.env.OPENAI_API_KEY) {
    try {
      const findings = await scanSourceWithOpenAI(content);
      return NextResponse.json({
        findings,
        scanSource: "openai" as const,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "OpenAI scan failed";
      const heuristic = scanSource(content);
      return NextResponse.json({
        findings: heuristic,
        scanSource: "heuristic" as const,
        scanNote: `OpenAI scan failed (${msg}). Showing heuristic rule matches instead.`,
      });
    }
  }

  const findings = scanSource(content);
  return NextResponse.json({
    findings,
    scanSource: "heuristic" as const,
    scanNote:
      "Set OPENAI_API_KEY in .env for AI-powered vulnerability detection.",
  });
}
