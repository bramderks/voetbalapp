CREATE TABLE "PlayerEvaluation" (
"id" SERIAL NOT NULL,"playerId" INTEGER NOT NULL,"evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"technique" INTEGER NOT NULL DEFAULT 3,"tactics" INTEGER NOT NULL DEFAULT 3,"physical" INTEGER NOT NULL DEFAULT 3,
"mentality" INTEGER NOT NULL DEFAULT 3,"teamwork" INTEGER NOT NULL DEFAULT 3,"notes" TEXT,"goals" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
CONSTRAINT "PlayerEvaluation_pkey" PRIMARY KEY ("id"));
CREATE INDEX "PlayerEvaluation_playerId_evaluatedAt_idx" ON "PlayerEvaluation"("playerId","evaluatedAt");
CREATE TABLE "TrainingExercise" (
"id" SERIAL NOT NULL,"teamId" INTEGER,"title" TEXT NOT NULL,"category" TEXT NOT NULL,"ageGroup" TEXT,"duration" INTEGER NOT NULL DEFAULT 10,
"intensity" TEXT NOT NULL DEFAULT 'MEDIUM',"playersMin" INTEGER NOT NULL DEFAULT 4,"playersMax" INTEGER NOT NULL DEFAULT 16,
"equipment" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],"instructions" TEXT NOT NULL,"coachingTips" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
CONSTRAINT "TrainingExercise_pkey" PRIMARY KEY ("id"));
CREATE INDEX "TrainingExercise_teamId_category_idx" ON "TrainingExercise"("teamId","category");
CREATE TABLE "ActivityExercise" ("activityId" INTEGER NOT NULL,"exerciseId" INTEGER NOT NULL,"order" INTEGER NOT NULL DEFAULT 0,"notes" TEXT,
CONSTRAINT "ActivityExercise_pkey" PRIMARY KEY ("activityId","exerciseId"));
CREATE INDEX "ActivityExercise_exerciseId_idx" ON "ActivityExercise"("exerciseId");
CREATE TABLE "OpponentReport" ("id" SERIAL NOT NULL,"teamId" INTEGER NOT NULL,"activityId" INTEGER NOT NULL,
"strengths" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],"weaknesses" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
"formation" TEXT,"gamePlan" TEXT,"notes" TEXT,"updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "OpponentReport_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "OpponentReport_activityId_key" ON "OpponentReport"("activityId");
ALTER TABLE "PlayerEvaluation" ADD CONSTRAINT "PlayerEvaluation_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TrainingExercise" ADD CONSTRAINT "TrainingExercise_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityExercise" ADD CONSTRAINT "ActivityExercise_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityExercise" ADD CONSTRAINT "ActivityExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "TrainingExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OpponentReport" ADD CONSTRAINT "OpponentReport_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OpponentReport" ADD CONSTRAINT "OpponentReport_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;