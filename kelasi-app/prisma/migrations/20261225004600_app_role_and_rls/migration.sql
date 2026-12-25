DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kelasi_app') THEN
    ALTER ROLE kelasi_app LOGIN PASSWORD 'kelasi_app' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  ELSE
    CREATE ROLE kelasi_app LOGIN PASSWORD 'kelasi_app' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public, app TO kelasi_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO kelasi_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO kelasi_app;

ALTER TABLE "GuardianStudent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GuardianStudent" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS guardian_school_isolation ON "GuardianStudent";
CREATE POLICY guardian_school_isolation ON "GuardianStudent"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "SchoolYear" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SchoolYear" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS school_year_isolation ON "SchoolYear";
CREATE POLICY school_year_isolation ON "SchoolYear"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "Enrollment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Enrollment" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS enrollment_school_isolation ON "Enrollment";
CREATE POLICY enrollment_school_isolation ON "Enrollment"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_school_isolation ON "User";
CREATE POLICY user_school_isolation ON "User"
  USING (
    "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  )
  WITH CHECK (
    "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  );

ALTER TABLE "ActivationCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ActivationCode" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS activation_school_isolation ON "ActivationCode";
CREATE POLICY activation_school_isolation ON "ActivationCode"
  USING ("schoolId" = app.current_school_id())
  WITH CHECK ("schoolId" = app.current_school_id());

ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditLog" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_school_isolation ON "AuditLog";
CREATE POLICY audit_school_isolation ON "AuditLog"
  USING (
    "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  )
  WITH CHECK (
    "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  );
