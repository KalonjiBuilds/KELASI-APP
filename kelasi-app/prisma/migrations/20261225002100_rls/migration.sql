CREATE SCHEMA IF NOT EXISTS app;

CREATE OR REPLACE FUNCTION app.current_school_id()
RETURNS text LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.school_id', true), '')
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kelasi_app') THEN
    CREATE ROLE kelasi_app NOLOGIN;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO kelasi_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kelasi_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kelasi_app;

ALTER TABLE "Student" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Student" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS student_school_isolation ON "Student";
CREATE POLICY student_school_isolation ON "Student"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "SchoolClass" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolClass" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS class_school_isolation ON "SchoolClass";
CREATE POLICY class_school_isolation ON "SchoolClass"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Enrollment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Enrollment" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS enrollment_school_isolation ON "Enrollment"
;
CREATE POLICY enrollment_school_isolation ON "Enrollment"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Subject" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Subject" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subject_school_isolation ON "Subject";
CREATE POLICY subject_school_isolation ON "Subject"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Grade" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Grade" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_school_isolation ON "Grade";
CREATE POLICY grade_school_isolation ON "Grade"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "ReportCard" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReportCard" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS report_school_isolation ON "ReportCard";
CREATE POLICY report_school_isolation ON "ReportCard"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Attendance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Attendance" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS attendance_school_isolation ON "Attendance";
CREATE POLICY attendance_school_isolation ON "Attendance"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Decision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Decision" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS decision_school_isolation ON "Decision";
CREATE POLICY decision_school_isolation ON "Decision"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Fee" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Fee" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fee_school_isolation ON "Fee";
CREATE POLICY fee_school_isolation ON "Fee"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payment_school_isolation ON "Payment";
CREATE POLICY payment_school_isolation ON "Payment"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());
