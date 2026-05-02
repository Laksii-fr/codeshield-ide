import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    secret: authOptions.secret ?? process.env.NEXTAUTH_SECRET,
  });
  const accessToken = token?.accessToken as string | undefined;
  if (!accessToken) {
    return NextResponse.json(
      {
        error:
          "Missing GitHub token. Sign out and sign in again so repo access is granted.",
      },
      { status: 401 },
    );
  }

  const upstream = await fetch(
    "https://api.github.com/user/repos?per_page=100&sort=updated",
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
      { error: "GitHub API error", detail: text.slice(0, 500) },
      { status: upstream.status },
    );
  }

  const data = (await upstream.json()) as Array<{
    id: number;
    name: string;
    full_name: string;
    clone_url: string;
    private: boolean;
  }>;

  const repos = data.map((r) => ({
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    clone_url: r.clone_url,
    private: r.private,
  }));

  return NextResponse.json({ repos });
}
