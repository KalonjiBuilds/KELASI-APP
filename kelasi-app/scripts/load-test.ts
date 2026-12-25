import pg from "pg";

const connectionString =
  process.env.TEST_DATABASE_URL ??
  "postgresql://kelasi:kelasi@localhost:5432/kelasi_test";

const pool = new pg.Pool({ connectionString });

function cuid(index: number) {
  return `load-${index.toString(36).padStart(12, "0")}`;
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query('TRUNCATE TABLE "Student", "School" CASCADE');

    for (let batch = 0; batch < 3; batch++) {
      const schools: string[] = [];
      const values: string[] = [];
      for (let schoolIndex = batch * 100; schoolIndex < (batch + 1) * 100; schoolIndex++) {
        const schoolId = cuid(schoolIndex + 1);
        schools.push(`('${schoolId}','École test ${schoolIndex + 1}','LOAD-${schoolIndex + 1}','ACTIVE')`);
        values.push(...[] as string[]);
      }
      await client.query(
        `INSERT INTO "School" ("id","name","code","status") VALUES ${schools.join(",")}`,
      );

      for (let schoolIndex = batch * 100; schoolIndex < (batch + 1) * 100; schoolIndex++) {
        const schoolId = cuid(schoolIndex + 1);
        const rows: string[] = [];
        const studentCount = 333 + (schoolIndex < 100 ? 1 : 0);
        for (let studentIndex = 0; studentIndex < studentCount; studentIndex++) {
          const rowIndex =
            (schoolIndex < 100
              ? schoolIndex * 334
              : 33400 + (schoolIndex - 100) * 333) +
            studentIndex;
          rows.push(`('${cuid(1000 + rowIndex)}','${schoolId}','LOAD-${rowIndex}','Élève','Test','true')`);
        }
        await client.query(
          `INSERT INTO "Student" ("id","schoolId","enrollment","firstName","lastName","active") VALUES ${rows.join(",")}`,
        );
      }
    }

    await client.query("COMMIT");
    const result = await client.query('SELECT (SELECT COUNT(*) FROM "School") AS schools, (SELECT COUNT(*) FROM "Student") AS students');
    console.log(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
