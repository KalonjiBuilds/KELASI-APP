-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_classId_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_schoolYearId_fkey";

-- DropForeignKey
ALTER TABLE "Enrollment" DROP CONSTRAINT "Enrollment_studentId_fkey";

-- DropIndex
DROP INDEX "ActivationCode_schoolId_expiresAt_idx";

-- DropIndex
DROP INDEX "ActivationCode_studentId_idx";

-- AlterTable
ALTER TABLE "ActivationCode" ADD COLUMN     "revokedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "SchoolClass" ADD COLUMN     "optionId" TEXT,
ADD COLUMN     "promotionId" TEXT,
ADD COLUMN     "subdivision" TEXT;

-- CreateTable
CREATE TABLE "Cycle" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "Cycle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Promotion" (
    "id" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "Promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Option" (
    "id" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Option_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchoolCycle" (
    "schoolId" TEXT NOT NULL,
    "cycleId" TEXT NOT NULL,

    CONSTRAINT "SchoolCycle_pkey" PRIMARY KEY ("schoolId","cycleId")
);

-- CreateTable
CREATE TABLE "SchoolPromotion" (
    "schoolId" TEXT NOT NULL,
    "promotionId" TEXT NOT NULL,

    CONSTRAINT "SchoolPromotion_pkey" PRIMARY KEY ("schoolId","promotionId")
);

-- CreateTable
CREATE TABLE "SchoolSection" (
    "schoolId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,

    CONSTRAINT "SchoolSection_pkey" PRIMARY KEY ("schoolId","sectionId")
);

-- CreateTable
CREATE TABLE "SchoolOption" (
    "schoolId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,

    CONSTRAINT "SchoolOption_pkey" PRIMARY KEY ("schoolId","optionId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Cycle_code_key" ON "Cycle"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Cycle_name_key" ON "Cycle"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Cycle_sortOrder_key" ON "Cycle"("sortOrder");

-- CreateIndex
CREATE INDEX "Promotion_cycleId_sortOrder_idx" ON "Promotion"("cycleId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Promotion_cycleId_code_key" ON "Promotion"("cycleId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Promotion_cycleId_sortOrder_key" ON "Promotion"("cycleId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Section_code_key" ON "Section"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Section_name_key" ON "Section"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Section_sortOrder_key" ON "Section"("sortOrder");

-- CreateIndex
CREATE INDEX "Option_sectionId_sortOrder_idx" ON "Option"("sectionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "Option_sectionId_code_key" ON "Option"("sectionId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Option_sectionId_name_key" ON "Option"("sectionId", "name");

-- CreateIndex
CREATE INDEX "SchoolCycle_cycleId_idx" ON "SchoolCycle"("cycleId");

-- CreateIndex
CREATE INDEX "SchoolPromotion_promotionId_idx" ON "SchoolPromotion"("promotionId");

-- CreateIndex
CREATE INDEX "SchoolSection_sectionId_idx" ON "SchoolSection"("sectionId");

-- CreateIndex
CREATE INDEX "SchoolOption_optionId_idx" ON "SchoolOption"("optionId");

-- CreateIndex
CREATE INDEX "ActivationCode_schoolId_expiresAt_usedAt_revokedAt_idx" ON "ActivationCode"("schoolId", "expiresAt", "usedAt", "revokedAt");

-- CreateIndex
CREATE INDEX "ActivationCode_studentId_createdAt_idx" ON "ActivationCode"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "SchoolClass_schoolId_schoolYearId_promotionId_optionId_idx" ON "SchoolClass"("schoolId", "schoolYearId", "promotionId", "optionId");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolClass_id_schoolId_schoolYearId_key" ON "SchoolClass"("id", "schoolId", "schoolYearId");

-- CreateIndex
CREATE UNIQUE INDEX "SchoolYear_id_schoolId_key" ON "SchoolYear"("id", "schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "Student_id_schoolId_key" ON "Student"("id", "schoolId");

-- AddForeignKey
ALTER TABLE "ActivationCode" ADD CONSTRAINT "ActivationCode_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "Cycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Option" ADD CONSTRAINT "Option_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCycle" ADD CONSTRAINT "SchoolCycle_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolCycle" ADD CONSTRAINT "SchoolCycle_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "Cycle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolPromotion" ADD CONSTRAINT "SchoolPromotion_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolPromotion" ADD CONSTRAINT "SchoolPromotion_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolSection" ADD CONSTRAINT "SchoolSection_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolSection" ADD CONSTRAINT "SchoolSection_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolOption" ADD CONSTRAINT "SchoolOption_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolOption" ADD CONSTRAINT "SchoolOption_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "Option"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolClass" ADD CONSTRAINT "SchoolClass_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SchoolClass" ADD CONSTRAINT "SchoolClass_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_studentId_schoolId_fkey" FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_classId_schoolId_schoolYearId_fkey" FOREIGN KEY ("classId", "schoolId", "schoolYearId") REFERENCES "SchoolClass"("id", "schoolId", "schoolYearId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_schoolYearId_schoolId_fkey" FOREIGN KEY ("schoolYearId", "schoolId") REFERENCES "SchoolYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "Cycle",
  "Promotion",
  "Section",
  "Option",
  "SchoolCycle",
  "SchoolPromotion",
  "SchoolSection",
  "SchoolOption"
TO kelasi_app;

ALTER TABLE "SchoolCycle" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolCycle" FORCE ROW LEVEL SECURITY;
CREATE POLICY school_cycle_isolation ON "SchoolCycle"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "SchoolPromotion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolPromotion" FORCE ROW LEVEL SECURITY;
CREATE POLICY school_promotion_isolation ON "SchoolPromotion"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "SchoolSection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolSection" FORCE ROW LEVEL SECURITY;
CREATE POLICY school_section_isolation ON "SchoolSection"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "SchoolOption" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolOption" FORCE ROW LEVEL SECURITY;
CREATE POLICY school_option_isolation ON "SchoolOption"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Cycle" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Promotion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Section" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Option" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Cycle" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Promotion" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Section" FORCE ROW LEVEL SECURITY;
ALTER TABLE "Option" FORCE ROW LEVEL SECURITY;

CREATE POLICY cycle_catalog_read ON "Cycle" FOR SELECT USING (true);
CREATE POLICY cycle_catalog_superadmin ON "Cycle" FOR ALL
  USING (app.current_user_role() = 'SUPERADMIN')
  WITH CHECK (app.current_user_role() = 'SUPERADMIN');
CREATE POLICY promotion_catalog_read ON "Promotion" FOR SELECT USING (true);
CREATE POLICY promotion_catalog_superadmin ON "Promotion" FOR ALL
  USING (app.current_user_role() = 'SUPERADMIN')
  WITH CHECK (app.current_user_role() = 'SUPERADMIN');
CREATE POLICY section_catalog_read ON "Section" FOR SELECT USING (true);
CREATE POLICY section_catalog_superadmin ON "Section" FOR ALL
  USING (app.current_user_role() = 'SUPERADMIN')
  WITH CHECK (app.current_user_role() = 'SUPERADMIN');
CREATE POLICY option_catalog_read ON "Option" FOR SELECT USING (true);
CREATE POLICY option_catalog_superadmin ON "Option" FOR ALL
  USING (app.current_user_role() = 'SUPERADMIN')
  WITH CHECK (app.current_user_role() = 'SUPERADMIN');
