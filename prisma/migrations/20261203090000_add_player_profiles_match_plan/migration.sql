ALTER TABLE "Player"
ADD COLUMN "strengths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "developmentPoints" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "MatchPlan" (
  "id" SERIAL NOT NULL,
  "activityId" INTEGER NOT NULL,
  "settings" JSONB NOT NULL,
  "schedule" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MatchPlan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MatchPlan_activityId_key" ON "MatchPlan"("activityId");
ALTER TABLE "MatchPlan"
ADD CONSTRAINT "MatchPlan_activityId_fkey"
FOREIGN KEY ("activityId") REFERENCES "Activity"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
