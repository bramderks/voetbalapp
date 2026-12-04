CREATE TABLE "ParentAccount" (
  "id" SERIAL NOT NULL,
  "phone" TEXT NOT NULL,
  "name" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParentAccount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParentAccount_phone_key" ON "ParentAccount"("phone");
CREATE TABLE "ParentPlayer" (
  "parentId" INTEGER NOT NULL,
  "playerId" INTEGER NOT NULL,
  CONSTRAINT "ParentPlayer_pkey" PRIMARY KEY ("parentId","playerId")
);
CREATE INDEX "ParentPlayer_playerId_idx" ON "ParentPlayer"("playerId");
CREATE TABLE "ParentOtp" (
  "id" SERIAL NOT NULL,
  "phone" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParentOtp_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ParentOtp_phone_createdAt_idx" ON "ParentOtp"("phone","createdAt");
CREATE TABLE "ParentPoll" (
  "id" SERIAL NOT NULL,
  "teamId" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "type" TEXT NOT NULL DEFAULT 'CUSTOM',
  "activityId" INTEGER,
  "options" TEXT[],
  "closesAt" TIMESTAMP(3),
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ParentPoll_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ParentPoll_teamId_active_idx" ON "ParentPoll"("teamId","active");
CREATE TABLE "ParentPollResponse" (
  "id" SERIAL NOT NULL,
  "pollId" INTEGER NOT NULL,
  "parentId" INTEGER NOT NULL,
  "playerId" INTEGER NOT NULL,
  "answer" TEXT NOT NULL,
  "note" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ParentPollResponse_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ParentPollResponse_pollId_parentId_playerId_key" ON "ParentPollResponse"("pollId","parentId","playerId");
CREATE INDEX "ParentPollResponse_pollId_idx" ON "ParentPollResponse"("pollId");
CREATE INDEX "ParentPollResponse_playerId_idx" ON "ParentPollResponse"("playerId");
ALTER TABLE "ParentPlayer" ADD CONSTRAINT "ParentPlayer_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentPlayer" ADD CONSTRAINT "ParentPlayer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentPoll" ADD CONSTRAINT "ParentPoll_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentPollResponse" ADD CONSTRAINT "ParentPollResponse_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "ParentPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentPollResponse" ADD CONSTRAINT "ParentPollResponse_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ParentPollResponse" ADD CONSTRAINT "ParentPollResponse_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
