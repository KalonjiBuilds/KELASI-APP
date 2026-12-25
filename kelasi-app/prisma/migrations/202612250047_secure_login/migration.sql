CREATE OR REPLACE FUNCTION app.authenticate_user(p_email text)
RETURNS TABLE (
  id text,
  school_id text,
  email text,
  password_hash text,
  full_name text,
  active boolean,
  role_name text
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
    r."name"::text
  FROM "User" u
  JOIN "Role" r ON r."id" = u."roleId"
  WHERE lower(u."email") = lower(p_email)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION app.authenticate_user(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.authenticate_user(text) TO kelasi_app;
