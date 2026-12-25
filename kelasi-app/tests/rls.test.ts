import assert from "node:assert/strict";
import test from "node:test";
import pg from "pg";

const connectionString = process.env.DATABASE_URL ?? "postgresql://kelasi:kelasi@localhost:5432/kelasi";

async function withRestrictedRole<T>(schoolId: string, operation: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE kelasi_app");
    await client.query("SELECT set_config('app.school_id', $1, true)", [schoolId]);
    return await operation(client);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
}

test("RLS Student: school A cannot read school B", async () => {
  const admin = new pg.Client({ connectionString });
  await admin.connect();
  const schools = (await admin.query(`SELECT id, code FROM "School" ORDER BY code LIMIT 2`)).rows as Array<{ id: string; code: string }>;
  await admin.end();
  assert.equal(schools.length >= 2, true);

  const schoolA = schools[0];
  const schoolB = schools[1];
  const rowsA = await withRestrictedRole(schoolA.id, (client) =>
    client.query(`SELECT id, "schoolId" FROM "Student"`).then((result) => result.rows),
  );
  const rowsB = await withRestrictedRole(schoolB.id, (client) =>
    client.query(`SELECT id, "schoolId" FROM "Student"`).then((result) => result.rows),
  );

  assert.ok(rowsA.every((row) => row.schoolId === schoolA.id));
  assert.ok(rowsB.every((row) => row.schoolId === schoolB.id));
  assert.notDeepEqual(rowsA.map((row) => row.id), rowsB.map((row) => row.id));
});

test("RLS Announcement: announcements stay isolated by school", async () => {
  const admin = new pg.Client({ connectionString });
  await admin.connect();
  const schools = (await admin.query(`SELECT id FROM "School" ORDER BY code LIMIT 2`)).rows as Array<{ id: string }>;
  await admin.end();
  assert.equal(schools.length >= 2, true);

  const announcementId = `rls-announcement-${Date.now()}`;
  const visibleInSchoolA = await withRestrictedRole(schools[0].id, async (client) => {
    await client.query(
      `INSERT INTO "Announcement" ("id", "schoolId", "title", "body", "authorId", "updatedAt")
       VALUES ($1, $2, 'Isolation check', 'Temporary transactional test row', 'test-author', NOW())`,
      [announcementId, schools[0].id],
    );
    const result = await client.query(`SELECT "schoolId" FROM "Announcement" WHERE "id" = $1`, [announcementId]);
    return result.rows;
  });
  const visibleInSchoolB = await withRestrictedRole(schools[1].id, (client) =>
    client.query(`SELECT "schoolId" FROM "Announcement" WHERE "id" = $1`, [announcementId]).then((result) => result.rows),
  );

  assert.deepEqual(visibleInSchoolA, [{ schoolId: schools[0].id }]);
  assert.deepEqual(visibleInSchoolB, []);
});

test("superadmin sees global aggregates without student records", async () => {
  const result = await withRestrictedRole("", async (client) => {
    await client.query("SELECT set_config('app.role', $1, true)", ["SUPERADMIN"]);
    const [students, statistics] = await Promise.all([
      client.query(`SELECT id FROM "Student"`),
      client.query(`SELECT * FROM app.global_statistics()`),
    ]);
    return { studentRows: students.rows, statistics: statistics.rows[0] };
  });

  assert.equal(result.studentRows.length, 0);
  assert.ok(Number(result.statistics.school_count) >= 2);
  assert.ok(Number(result.statistics.student_count) >= 0);
});
