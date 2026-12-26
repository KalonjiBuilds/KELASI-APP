-- Bulletin CTEB templates and school-specific bulletin data

CREATE TABLE "BulletinTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "promotionId" TEXT NOT NULL,
    "optionId" TEXT,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "layoutKey" TEXT NOT NULL,
    "layout" JSONB NOT NULL DEFAULT '{}',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BulletinTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BulletinBranch" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "maxPoints" DECIMAL(7,2) NOT NULL,

    CONSTRAINT "BulletinBranch_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BulletinAssessment" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "semester" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "maxMultiplier" INTEGER NOT NULL DEFAULT 1,
    "countsTowardTotal" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "BulletinAssessment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BulletinMark" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "schoolYearId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "value" DECIMAL(7,2),
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BulletinMark_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BulletinMarkHistory" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "markId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "oldValue" DECIMAL(7,2),
    "newValue" DECIMAL(7,2),
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BulletinMarkHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BulletinRecord" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "schoolYearId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "application" TEXT,
    "conduct" TEXT,
    "decision" TEXT,
    "verificationCode" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BulletinRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BulletinTemplate_code_key" ON "BulletinTemplate"("code");
CREATE INDEX "BulletinTemplate_promotionId_optionId_active_idx" ON "BulletinTemplate"("promotionId", "optionId", "active");
CREATE UNIQUE INDEX "BulletinBranch_templateId_code_key" ON "BulletinBranch"("templateId", "code");
CREATE UNIQUE INDEX "BulletinBranch_id_templateId_key" ON "BulletinBranch"("id", "templateId");
CREATE INDEX "BulletinBranch_templateId_sortOrder_idx" ON "BulletinBranch"("templateId", "sortOrder");
CREATE UNIQUE INDEX "BulletinAssessment_templateId_code_key" ON "BulletinAssessment"("templateId", "code");
CREATE UNIQUE INDEX "BulletinAssessment_id_templateId_key" ON "BulletinAssessment"("id", "templateId");
CREATE INDEX "BulletinAssessment_templateId_sortOrder_idx" ON "BulletinAssessment"("templateId", "sortOrder");
CREATE UNIQUE INDEX "BulletinMark_schoolId_studentId_schoolYearId_branchId_assessmentId_key" ON "BulletinMark"("schoolId", "studentId", "schoolYearId", "branchId", "assessmentId");
CREATE UNIQUE INDEX "BulletinMark_id_schoolId_key" ON "BulletinMark"("id", "schoolId");
CREATE INDEX "BulletinMark_schoolId_schoolYearId_studentId_idx" ON "BulletinMark"("schoolId", "schoolYearId", "studentId");
CREATE INDEX "BulletinMark_schoolId_schoolYearId_branchId_assessmentId_idx" ON "BulletinMark"("schoolId", "schoolYearId", "branchId", "assessmentId");
CREATE INDEX "BulletinMarkHistory_schoolId_markId_changedAt_idx" ON "BulletinMarkHistory"("schoolId", "markId", "changedAt");
CREATE UNIQUE INDEX "BulletinRecord_verificationCode_key" ON "BulletinRecord"("verificationCode");
CREATE UNIQUE INDEX "BulletinRecord_schoolId_studentId_schoolYearId_templateId_key" ON "BulletinRecord"("schoolId", "studentId", "schoolYearId", "templateId");
CREATE UNIQUE INDEX "BulletinRecord_id_schoolId_key" ON "BulletinRecord"("id", "schoolId");
CREATE INDEX "BulletinRecord_schoolId_classId_schoolYearId_publishedAt_idx" ON "BulletinRecord"("schoolId", "classId", "schoolYearId", "publishedAt");
CREATE INDEX "BulletinRecord_schoolId_studentId_schoolYearId_publishedAt_idx" ON "BulletinRecord"("schoolId", "studentId", "schoolYearId", "publishedAt");

ALTER TABLE "BulletinTemplate"
    ADD CONSTRAINT "BulletinTemplate_promotionId_fkey"
    FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinTemplate_optionId_fkey"
    FOREIGN KEY ("optionId") REFERENCES "Option"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "BulletinBranch"
    ADD CONSTRAINT "BulletinBranch_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "BulletinTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BulletinAssessment"
    ADD CONSTRAINT "BulletinAssessment_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "BulletinTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BulletinMark"
    ADD CONSTRAINT "BulletinMark_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinMark_schoolYearId_schoolId_fkey"
    FOREIGN KEY ("schoolYearId", "schoolId") REFERENCES "SchoolYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinMark_studentId_schoolId_fkey"
    FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinMark_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "BulletinTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinMark_branchId_templateId_fkey"
    FOREIGN KEY ("branchId", "templateId") REFERENCES "BulletinBranch"("id", "templateId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinMark_assessmentId_templateId_fkey"
    FOREIGN KEY ("assessmentId", "templateId") REFERENCES "BulletinAssessment"("id", "templateId") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "BulletinMarkHistory"
    ADD CONSTRAINT "BulletinMarkHistory_markId_schoolId_fkey"
    FOREIGN KEY ("markId", "schoolId") REFERENCES "BulletinMark"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BulletinRecord"
    ADD CONSTRAINT "BulletinRecord_schoolId_fkey"
    FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinRecord_studentId_schoolId_fkey"
    FOREIGN KEY ("studentId", "schoolId") REFERENCES "Student"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinRecord_schoolYearId_schoolId_fkey"
    FOREIGN KEY ("schoolYearId", "schoolId") REFERENCES "SchoolYear"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinRecord_classId_schoolId_schoolYearId_fkey"
    FOREIGN KEY ("classId", "schoolId", "schoolYearId") REFERENCES "SchoolClass"("id", "schoolId", "schoolYearId") ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BulletinRecord_templateId_fkey"
    FOREIGN KEY ("templateId") REFERENCES "BulletinTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    "BulletinTemplate",
    "BulletinBranch",
    "BulletinAssessment"
TO kelasi_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    "BulletinMark",
    "BulletinMarkHistory",
    "BulletinRecord"
TO kelasi_app;

ALTER TABLE "BulletinMark" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BulletinMark" FORCE ROW LEVEL SECURITY;
CREATE POLICY bulletin_mark_school_isolation ON "BulletinMark"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "BulletinMarkHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BulletinMarkHistory" FORCE ROW LEVEL SECURITY;
CREATE POLICY bulletin_mark_history_school_isolation ON "BulletinMarkHistory"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "BulletinRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BulletinRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY bulletin_record_school_isolation ON "BulletinRecord"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());
