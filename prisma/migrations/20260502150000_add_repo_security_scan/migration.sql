-- CreateTable
CREATE TABLE "RepoSecurityScan" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "githubUserId" TEXT,
    "repoGithubId" TEXT,
    "repoName" TEXT NOT NULL,
    "totalVulnerabilities" INTEGER NOT NULL DEFAULT 0,
    "criticalCount" INTEGER NOT NULL DEFAULT 0,
    "highCount" INTEGER NOT NULL DEFAULT 0,
    "mediumCount" INTEGER NOT NULL DEFAULT 0,
    "lowCount" INTEGER NOT NULL DEFAULT 0,
    "infoCount" INTEGER NOT NULL DEFAULT 0,
    "scanResults" JSONB NOT NULL,
    "scanCompletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RepoSecurityScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RepoSecurityScan_userId_repoName_idx" ON "RepoSecurityScan"("userId", "repoName");

-- CreateIndex
CREATE INDEX "RepoSecurityScan_repoName_idx" ON "RepoSecurityScan"("repoName");

-- AddForeignKey
ALTER TABLE "RepoSecurityScan" ADD CONSTRAINT "RepoSecurityScan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
