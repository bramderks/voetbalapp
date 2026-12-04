CREATE TABLE "TeamAccessLock" (
  "teamId" INTEGER NOT NULL,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TeamAccessLock_pkey" PRIMARY KEY ("teamId"),
  CONSTRAINT "TeamAccessLock_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE
);