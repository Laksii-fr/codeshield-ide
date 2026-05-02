import { prisma } from "@/lib/prisma";

export const STALE_PRISMA_CLIENT_MESSAGE =
  "Prisma client is missing RepoSecurityScan. Stop `npm run dev` (and any other Node process using this repo), run `npx prisma generate`, then start the dev server again. On Windows, EPERM while renaming query_engine usually means the dev server still holds the file.";

/**
 * Access the generated `repoSecurityScan` delegate. It is absent until `npx prisma generate`
 * succeeds after `RepoSecurityScan` was added to the schema.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- delegate exists only after `prisma generate`
export function getRepoSecurityScanDelegate(): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const d = (prisma as any).repoSecurityScan;
  if (!d) {
    throw new Error(STALE_PRISMA_CLIENT_MESSAGE);
  }
  return d;
}
