CREATE TABLE "TeamDutyAssignment" (
"id" SERIAL NOT NULL,"teamId" INTEGER NOT NULL,"activityId" INTEGER NOT NULL,"parentId" INTEGER NOT NULL,
"dutyType" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
CONSTRAINT "TeamDutyAssignment_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "TeamDutyAssignment_activityId_dutyType_key" ON "TeamDutyAssignment"("activityId","dutyType");
CREATE INDEX "TeamDutyAssignment_teamId_dutyType_idx" ON "TeamDutyAssignment"("teamId","dutyType");
CREATE INDEX "TeamDutyAssignment_parentId_idx" ON "TeamDutyAssignment"("parentId");
ALTER TABLE "TeamDutyAssignment" ADD CONSTRAINT "TeamDutyAssignment_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamDutyAssignment" ADD CONSTRAINT "TeamDutyAssignment_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamDutyAssignment" ADD CONSTRAINT "TeamDutyAssignment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ParentAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;