import type { NextAuthOptions } from "next-auth";
import GithubProvider from "next-auth/providers/github";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { prisma } from "@/lib/prisma";

const githubId = process.env.GITHUB_ID ?? process.env.GITHUB_CLIENT_ID;
const githubSecret = process.env.GITHUB_SECRET ?? process.env.GITHUB_CLIENT_SECRET;

if (!githubId || !githubSecret) {
  console.warn(
    "[auth] Missing GITHUB_ID/GITHUB_SECRET (or GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET). GitHub sign-in will fail until they are set.",
  );
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  providers: [
    GithubProvider({
      clientId: githubId ?? "",
      clientSecret: githubSecret ?? "",
      authorization: {
        params: {
          scope: "read:user user:email repo",
        },
      },
    }),
  ],
  callbacks: {
    jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
      }
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      // GitHub access_token stays in JWT only — use getToken() in Route Handlers (never expose to browser).
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
