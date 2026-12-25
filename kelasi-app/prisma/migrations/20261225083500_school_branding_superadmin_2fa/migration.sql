ALTER TABLE "School"
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "motto" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "contactEmail" TEXT,
  ADD COLUMN "contactPhone" TEXT,
  ADD COLUMN "primaryColor" TEXT NOT NULL DEFAULT '#12307e',
  ADD COLUMN "secondaryColor" TEXT NOT NULL DEFAULT '#2563eb';

ALTER TABLE "User"
  ADD COLUMN "twoFactorSecret" TEXT,
  ADD COLUMN "twoFactorLastCounter" BIGINT;

DROP FUNCTION IF EXISTS app.authenticate_user(text);
CREATE FUNCTION app.authenticate_user(p_email text)
RETURNS TABLE (
  id text,
  school_id text,
  email text,
  password_hash text,
  full_name text,
  active boolean,
  role_name text,
  two_factor_enabled boolean,
  two_factor_secret text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, app
AS $$
  SELECT
    u."id",
    u."schoolId",
    u."email",
    u."passwordHash",
    u."fullName",
    u."active",
    r."name"::text,
    u."twoFactorEnabled",
    u."twoFactorSecret"
  FROM "User" u
  JOIN "Role" r ON r."id" = u."roleId"
  WHERE lower(u."email") = lower(p_email)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION app.authenticate_user(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_user(text) TO kelasi_app;

CREATE OR REPLACE FUNCTION app.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.role', true), '');
$$;

DROP POLICY IF EXISTS audit_school_isolation ON "AuditLog";
CREATE POLICY audit_school_isolation ON "AuditLog"
  USING (
    app.current_user_role() = 'SUPERADMIN'
    OR "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  )
  WITH CHECK (
    "schoolId" IS NULL
    OR "schoolId" = app.current_school_id()
  );

CREATE OR REPLACE FUNCTION app.global_statistics()
RETURNS TABLE (
  school_count bigint,
  active_school_count bigint,
  suspended_school_count bigint,
  student_count bigint
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, app
SET row_security = off
AS $$
  SELECT
    (SELECT count(*) FROM "School"),
    (SELECT count(*) FROM "School" WHERE "status" = 'ACTIVE'),
    (SELECT count(*) FROM "School" WHERE "status" = 'SUSPENDED'),
    (SELECT count(*) FROM "Student");
$$;

REVOKE ALL ON FUNCTION app.global_statistics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.global_statistics() TO kelasi_app;
