import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { assertValidFullName } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repo = searchParams.get("repo");
  if (!repo) {
    return NextResponse.json({ error: "Missing repo" }, { status: 400 });
  }

  try {
    assertValidFullName(repo);
  } catch {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  const [owner, name] = repo.split("/");
  const upstream = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/languages`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate: 0 },
    },
  );

  if (!upstream.ok) {
    const text = await upstream.text();
    return NextResponse.json(
      { error: "GitHub API error", detail: text.slice(0, 400) },
      { status: upstream.status },
    );
  }

  const languages = (await upstream.json()) as Record<string, number>;
  return NextResponse.json({ languages });
}
