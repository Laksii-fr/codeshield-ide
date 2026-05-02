import fs from "fs/promises";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { assertValidFullName } from "@/lib/workspace";
import { safeResolveInsideRepo } from "@/lib/resolve-repo-path";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { repo?: string; path?: string; file?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const relPath =
    typeof body.path === "string" && body.path.trim()
      ? body.path.trim().replace(/\\/g, "/").replace(/^\/+/, "")
      : typeof body.file === "string" && body.file.trim()
        ? body.file.trim().replace(/\\/g, "/").replace(/^\/+/, "")
        : "";

  if (!repo || !relPath) {
    return NextResponse.json(
      { error: "Missing repo or path (use path: relative/to/file)" },
      { status: 400 },
    );
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  let target: string;
  try {
    target = safeResolveInsideRepo(repo, relPath).abs;
  } catch {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  let st;
  try {
    st = await fs.stat(target);
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  if (!st.isFile()) {
    return NextResponse.json({ error: "Not a file" }, { status: 400 });
  }

  let content: string;
  try {
    content = await fs.readFile(target, "utf-8");
  } catch {
    return NextResponse.json(
      { error: "Could not read file (may be binary)" },
      { status: 415 },
    );
  }

  return NextResponse.json({ content });
}
