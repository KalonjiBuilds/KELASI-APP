import assert from "node:assert/strict";
import test from "node:test";
import { loadEnvConfig } from "@next/env";
import { SignJWT } from "jose";
import { homePathForRole } from "../lib/roles";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const baseUrl = process.env.TEST_HTTP_BASE_URL;
const roles = [
  "SCHOOL_ADMIN",
  "DIRECTION",
  "ACCOUNTANT",
  "TEACHER",
  "SUPERVISOR",
  "PARENT",
  "STUDENT",
  "SUPERADMIN",
] as const;

const protectedRoutes = [
  {
    path: "/api/ecole/students",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/students/import",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/grades",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION", "TEACHER"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/subjects",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/report-cards",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/attendance",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION", "SUPERVISOR"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/announcements",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/subaccounts",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/decisions",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/school-status",
    allowedRoles: ["SUPERADMIN"],
    deniedStatus: 403,
  },
  {
    path: "/api/admin/schools",
    allowedRoles: ["SUPERADMIN"],
    deniedStatus: 403,
  },
  {
    path: "/api/ecole/profile",
    allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"],
    deniedStatus: 403,
  },
  {
    path: "/api/activation",
    allowedRoles: ["PARENT"],
    deniedStatus: 401,
  },
] as const;

const spaces = [
  { path: "/admin", allowedRoles: ["SUPERADMIN"] },
  { path: "/ecole", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION", "ACCOUNTANT", "TEACHER", "SUPERVISOR"] },
  { path: "/ecole/eleves", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"] },
  { path: "/ecole/notes", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION", "TEACHER"] },
  { path: "/ecole/bulletins", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"] },
  { path: "/ecole/presences", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION", "SUPERVISOR"] },
  { path: "/ecole/decisions", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"] },
  { path: "/ecole/annonces", allowedRoles: ["SCHOOL_ADMIN", "DIRECTION"] },
  { path: "/famille", allowedRoles: ["PARENT", "STUDENT"] },
  { path: "/annonces", allowedRoles: ["PARENT", "STUDENT"] },
  { path: "/presences", allowedRoles: ["PARENT", "STUDENT"] },
  { path: "/decisions", allowedRoles: ["PARENT"] },
] as const;

const parentOnlyRoutes = ["/frais", "/historique", "/recus"];

const demoLogins = [
  { email: "parent@kelasi.cd", destination: "/famille" },
  { email: "direction@kelasi.cd", destination: "/ecole" },
  { email: "enseignant1@kelasi.cd", destination: "/ecole" },
] as const;

async function sessionCookie(role: (typeof roles)[number]) {
  const secret = new TextEncoder().encode(
    process.env.APP_SESSION_SECRET ?? "kelasi-local-secret-change-before-production",
  );
  const token = await new SignJWT({
    id: "http-authorization-test-user",
    schoolId: role === "SUPERADMIN" ? null : "http-authorization-test-school",
    role,
    fullName: "HTTP authorization test",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(secret);
  return `kelasi_session=${token}`;
}

async function assertRedirectTo(response: Response, expectedPath: string) {
  if (response.status === 307 || response.status === 308) {
    assert.equal(new URL(response.headers.get("location")!, baseUrl).pathname, expectedPath);
    return;
  }

  assert.equal(response.status, 200);
  const html = await response.text();
  assert.ok(
    html.includes(`NEXT_REDIRECT;replace;${expectedPath};307;`)
      || html.includes(`NEXT_REDIRECT;push;${expectedPath};307;`),
    `Expected a streamed redirect to ${expectedPath}`,
  );
}

if (!baseUrl) {
  test("HTTP authorization (set TEST_HTTP_BASE_URL to enable)", { skip: true }, () => {});
} else {
  test("demo logins create secure sessions and return the correct space", async (t) => {
    for (const account of demoLogins) {
      await t.test(account.email, async () => {
        const response = await fetch(new URL("/api/auth/login", baseUrl), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: account.email, password: "demo2026" }),
        });
        const body = await response.json();
        const cookie = response.headers.get("set-cookie") ?? "";

        assert.equal(response.status, 200);
        assert.equal(body.destination, account.destination);
        assert.match(cookie, /HttpOnly/i);
        assert.match(cookie, /SameSite=Lax/i);
        assert.match(cookie, /Path=\//i);
      });
    }
  });

  test("attendance, decision, and announcement APIs validate school input", async () => {
    const login = await fetch(new URL("/api/auth/login", baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "direction@kelasi.cd", password: "demo2026" }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
    assert.ok(cookie);

    const classResponse = await fetch(new URL("/api/ecole/decisions", baseUrl), { headers: { cookie } });
    assert.equal(classResponse.status, 200);
    const schoolData = await classResponse.json();
    assert.ok(schoolData.selectedClassId);
    assert.ok(schoolData.students[0]?.id);

    const today = new Date().toISOString().slice(0, 10);
    const attendanceGrid = await fetch(
      new URL(`/api/ecole/attendance?classId=${encodeURIComponent(schoolData.selectedClassId)}&date=${today}`, baseUrl),
      { headers: { cookie } },
    );
    assert.equal(attendanceGrid.status, 200);
    assert.ok((await attendanceGrid.json()).students.length > 0);

    const attendance = await fetch(new URL("/api/ecole/attendance", baseUrl), {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        classId: schoolData.selectedClassId,
        date: today,
        entries: [{ studentId: schoolData.students[0].id, status: "LATE" }],
      }),
    });
    assert.equal(attendance.status, 400);
    assert.match((await attendance.json()).error, /heure d’arrivée est obligatoire/i);

    const decision = await fetch(new URL("/api/ecole/decisions", baseUrl), {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({
        studentId: "not-enrolled-in-this-school",
        type: "ADMITTED",
        reason: "Test de validation",
        decidedAt: new Date().toISOString(),
      }),
    });
    assert.equal(decision.status, 404);

    const announcement = await fetch(new URL("/api/ecole/announcements", baseUrl), {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ action: "CREATE", title: "", body: "" }),
    });
    assert.equal(announcement.status, 400);
  });

  test("mutating API routes enforce their role allowlists over HTTP", async (t) => {
    for (const route of protectedRoutes) {
      for (const role of roles) {
        await t.test(`${route.path} ${role}`, async () => {
          const response = await fetch(new URL(route.path, baseUrl), {
            method: "POST",
            headers: {
              cookie: await sessionCookie(role),
              "content-type": "application/json",
            },
            body: "{}",
          });
          const allowed = (route.allowedRoles as readonly string[]).includes(role);

          assert.equal(response.status, allowed ? 400 : route.deniedStatus);
        });
      }
    }
  });

  test("space dashboards enforce role access over HTTP", async (t) => {
    for (const space of spaces) {
      for (const role of roles) {
        await t.test(`${space.path} ${role}`, async () => {
          const response = await fetch(new URL(space.path, baseUrl), {
            headers: { cookie: await sessionCookie(role) },
            redirect: "manual",
          });
          const allowed = (space.allowedRoles as readonly string[]).includes(role);

          if (allowed) {
            assert.equal(response.status, 200);
          } else {
            await assertRedirectTo(response, homePathForRole(role));
          }
        });
      }
    }
  });

  test("student accounts cannot access parent payment pages", async (t) => {
    for (const path of parentOnlyRoutes) {
      await t.test(path, async () => {
        const response = await fetch(new URL(path, baseUrl), {
          headers: { cookie: await sessionCookie("STUDENT") },
          redirect: "manual",
        });

        await assertRedirectTo(response, "/famille");
      });
    }
  });
}
