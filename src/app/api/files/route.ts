import fs from "fs/promises";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { assertValidFullName } from "@/lib/workspace";
import { safeResolveInsideRepo } from "@/lib/resolve-repo-path";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  if (!token?.sub) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");
  const pathParam = searchParams.get("path") ?? "";

  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  let abs: string;
  try {
    abs = safeResolveInsideRepo(repo, pathParam).abs;
  } catch {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }

  let dirents;
  try {
    dirents = await fs.readdir(abs, { withFileTypes: true });
  } catch {
    return NextResponse.json(
      { error: "Directory not found. Clone the repo or check the path." },
      { status: 404 },
    );
  }

  const entries = dirents
    .filter((d) => !d.name.startsWith("."))
    .map((d) => ({
      name: d.name,
      type: d.isDirectory() ? ("dir" as const) : ("file" as const),
    }))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });

  // Back-compat: flat file names only (root files)
  const files = entries
    .filter((e) => e.type === "file")
    .map((e) => e.name);

  return NextResponse.json({ entries, files });
}
