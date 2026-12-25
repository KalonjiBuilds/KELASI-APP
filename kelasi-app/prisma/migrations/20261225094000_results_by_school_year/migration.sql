-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_studentId_fkey";

-- DropForeignKey
ALTER TABLE "Grade" DROP CONSTRAINT "Grade_subjectId_fkey";

-- DropForeignKey
ALTER TABLE "GradeHistory" DROP CONSTRAINT "GradeHistory_gradeId_fkey";

-- DropIndex
DROP INDEX "Grade_schoolId_studentId_period_idx";

-- DropIndex
DROP INDEX "Grade_schoolId_studentId_subjectId_period_key";

-- DropIndex
DROP INDEX "GradeHistory_gradeId_changedAt_idx";

-- AlterTable
ALTER TABLE "Grade"
  ADD COLUMN "appreciation" TEXT,
  ADD COLUMN "schoolYearId" TEXT,
  ALTER COLUMN "value" DROP NOT NULL,
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(7,2);

-- Keep existing grades attached to their school's active year when possible.
UPDATE "Grade" AS grade
SET "schoolYearId" = (
  SELECT year.id
  FROM "SchoolYear" AS year
  WHERE year."schoolId" = grade."schoolId"
  ORDER BY year.active DESC, year."startDate" DESC
  LIMIT 1
);
ALTER TABLE "Grade" ALTER COLUMN "schoolYearId" SET NOT NULL;
ALTER TABLE "Grade"
  ADD CONSTRAINT "Grade_value_or_appreciation_check"
  CHECK (("value" IS NOT NULL AND "appreciation" IS NULL) OR ("value" IS NULL AND "appreciation" IS NOT NULL));

-- AlterTable
ALTER TABLE "GradeHistory"
  ADD COLUMN "newAppreciation" TEXT,
  ADD COLUMN "oldAppreciation" TEXT,
  ADD COLUMN "schoolId" TEXT,
  ALTER COLUMN "oldValue" SET DATA TYPE DECIMAL(7,2),
  ALTER COLUMN "newValue" DROP NOT NULL,
  ALTER COLUMN "newValue" SET DATA TYPE DECIMAL(7,2);

UPDATE "GradeHistory" AS history
SET "schoolId" = grade."schoolId"
FROM "Grade" AS grade
WHERE history."gradeId" = grade.id;
ALTER TABLE "GradeHistory" ALTER COLUMN "schoolId" SET NOT NULL;
ALTER TABLE "GradeHistory"
  ADD CONSTRAINT "GradeHistory_new_value_check"
  CHECK (("newValue" IS NOT NULL) <> ("newAppreciation" IS NOT NULL)),
  ADD CONSTRAINT "GradeHistory_old_value_check"
  CHECK ("oldValue" IS NULL OR "oldAppreciation" IS NULL);

-- AlterTable
ALTER TABLE "Subject" ADD COLUMN "maxPoints" DECIMAL(7,2) NOT NULL DEFAULT 100.00;
ALTER TABLE "Subject"
  ADD CONSTRAINT "Subject_maxPoints_positive_check"
  CHECK ("maxPoints" > 0);

-- CreateIndex
CREATE INDEX "Grade_schoolId_schoolYearId_studentId_period_idx" ON "Grade"("schoolId", "schoolYearId", "studentId", "period");
CREATE INDEX "Grade_schoolId_schoolYearId_subjectId_period_idx" ON "Grade"("schoolId", "schoolYearId", "subjectId", "period");
CREATE UNIQUE INDEX "Grade_schoolId_studentId_subjectId_schoolYearId_period_key" ON "Grade"("schoolId", "studentId", "subjectId", "schoolYearId", "period");
CREATE UNIQUE INDEX "Grade_id_schoolId_key" ON "Grade"("id", "schoolId");
CREATE INDEX "GradeHistory_schoolId_gradeId_changedAt_idx" ON "GradeHistory"("schoolId", "gradeId", "changedAt");
CREATE UNIQUE INDEX "Subject_id_schoolId_key" ON "Subject"("id", "schoolId");

-- AddForeignKey
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_schoolYearId_schoolId_fkey" FOREIGN KEY ("schoolYearId", "schoolId") REFERENCES "SchoolYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grade" ADD CONSTRAINT "Grade_subjectId_schoolId_fkey" FOREIGN KEY ("subjectId", "schoolId") REFERENCES "Subject"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GradeHistory" ADD CONSTRAINT "GradeHistory_gradeId_schoolId_fkey" FOREIGN KEY ("gradeId", "schoolId") REFERENCES "Grade"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- Secure change history with the same tenant boundary as grades.
GRANT SELECT, INSERT, UPDATE, DELETE ON "GradeHistory" TO kelasi_app;
ALTER TABLE "GradeHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GradeHistory" FORCE ROW LEVEL SECURITY;
CREATE POLICY grade_history_school_isolation ON "GradeHistory"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());
