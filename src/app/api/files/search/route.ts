import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { assertValidFullName } from "@/lib/workspace";
import { searchInRepo } from "@/lib/search-in-repo";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { repo?: string; query?: string; caseSensitive?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const query = typeof body.query === "string" ? body.query : "";
  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  if (query.trim().length < 2) {
    return NextResponse.json(
      { error: "Query must be at least 2 characters", hits: [] },
      { status: 400 },
    );
  }

  try {
    const hits = await searchInRepo(repo, query, {
      caseSensitive: Boolean(body.caseSensitive),
    });
    return NextResponse.json({ hits, truncated: hits.length >= 200 });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Search failed",
        hits: [],
      },
      { status: 500 },
    );
  }
}
