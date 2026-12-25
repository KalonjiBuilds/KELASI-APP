import bcrypt from "bcryptjs";
import { createHmac } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, RoleName } from "@prisma/client";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.MIGRATION_DATABASE_URL ?? "postgresql://kelasi:kelasi@localhost:5432/kelasi",
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  for (const name of Object.values(RoleName)) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }

  const schoolOne = await prisma.school.upsert({
    where: { code: "KIN-001" },
    update: {},
    create: { name: "Institut Mwangaza", code: "KIN-001" },
  });
  await prisma.school.upsert({
    where: { code: "LUB-001" },
    update: {},
    create: { name: "École Horizon", code: "LUB-001" },
  });

  const password = await bcrypt.hash("demo2026", 12);
  const parentRole = await prisma.role.findUniqueOrThrow({ where: { name: "PARENT" } });
  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "SCHOOL_ADMIN" } });
  const superRole = await prisma.role.findUniqueOrThrow({ where: { name: "SUPERADMIN" } });
  const directionRole = await prisma.role.findUniqueOrThrow({ where: { name: "DIRECTION" } });
  const accountantRole = await prisma.role.findUniqueOrThrow({ where: { name: "ACCOUNTANT" } });
  const supervisorRole = await prisma.role.findUniqueOrThrow({ where: { name: "SUPERVISOR" } });
  const teacherRole = await prisma.role.findUniqueOrThrow({ where: { name: "TEACHER" } });

  await prisma.user.upsert({
    where: { email: "parent@kelasi.cd" },
    update: {},
    create: { email: "parent@kelasi.cd", fullName: "Jonas Musasa", passwordHash: password, schoolId: schoolOne.id, roleId: parentRole.id },
  });
  await prisma.user.upsert({
    where: { email: "direction@kelasi.cd" },
    update: {},
    create: { email: "direction@kelasi.cd", fullName: "Marie Nzuzi", passwordHash: password, schoolId: schoolOne.id, roleId: adminRole.id },
  });
  await prisma.user.upsert({
    where: { email: "super@kelasi.cd" },
    update: {},
    create: { email: "super@kelasi.cd", fullName: "Propriétaire Kelasi", passwordHash: password, roleId: superRole.id, twoFactorEnabled: true },
  });

  const parentAccounts = [
    ["parent2@kelasi.cd", "Marie Musasa"],
    ["parent3@kelasi.cd", "Joseph Tshimanga"],
  ];
  for (const [email, fullName] of parentAccounts) {
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { email, fullName, passwordHash: password, schoolId: schoolOne.id, roleId: parentRole.id },
    });
  }

  for (let index = 1; index <= 4; index++) {
    await prisma.user.upsert({
      where: { email: `enseignant${index}@kelasi.cd` },
      update: {},
      create: { email: `enseignant${index}@kelasi.cd`, fullName: `Enseignant fictif ${index}`, passwordHash: password, schoolId: schoolOne.id, roleId: teacherRole.id },
    });
  }

  await prisma.user.upsert({
    where: { email: "comptable@kelasi.cd" },
    update: {},
    create: { email: "comptable@kelasi.cd", fullName: "Comptable fictif", passwordHash: password, schoolId: schoolOne.id, roleId: accountantRole.id },
  });
  await prisma.user.upsert({
    where: { email: "surveillant@kelasi.cd" },
    update: {},
    create: { email: "surveillant@kelasi.cd", fullName: "Surveillant fictif", passwordHash: password, schoolId: schoolOne.id, roleId: supervisorRole.id },
  });
  await prisma.user.upsert({
    where: { email: "direction2@kelasi.cd" },
    update: {},
    create: { email: "direction2@kelasi.cd", fullName: "Direction fictive", passwordHash: password, schoolId: schoolOne.id, roleId: directionRole.id },
  });

  const year = await prisma.schoolYear.upsert({
    where: { schoolId_name: { schoolId: schoolOne.id, name: "2026-2027" } },
    update: {},
    create: { schoolId: schoolOne.id, name: "2026-2027", startDate: new Date("2026-09-01"), endDate: new Date("2027-07-31"), active: true },
  });
  const classes = [] as Awaited<ReturnType<typeof prisma.schoolClass.create>>[];
  for (const name of ["6e Scientifique A", "6e Littéraire A", "5e Scientifique A"]) {
    classes.push(await prisma.schoolClass.upsert({
      where: { schoolId_schoolYearId_name: { schoolId: schoolOne.id, schoolYearId: year.id, name } },
      update: {},
      create: { schoolId: schoolOne.id, schoolYearId: year.id, name },
    }));
  }

  const parent = await prisma.user.findUniqueOrThrow({ where: { email: "parent@kelasi.cd" } });
  const direction = await prisma.user.findUniqueOrThrow({ where: { email: "direction@kelasi.cd" } });
  for (let index = 1; index <= 20; index++) {
    const student = await prisma.student.upsert({
      where: { schoolId_enrollment: { schoolId: schoolOne.id, enrollment: `KLS-2026-${String(index).padStart(4, "0")}` } },
      update: {},
      create: {
        schoolId: schoolOne.id,
        enrollment: `KLS-2026-${String(index).padStart(4, "0")}`,
        firstName: index === 1 ? "Alain" : `Élève${index}`,
        lastName: index === 1 ? "Mukendi" : `Test${index}`,
      },
    });
    await prisma.guardianStudent.upsert({
      where: { guardianId_studentId: { guardianId: parent.id, studentId: student.id } },
      update: {},
      create: { schoolId: schoolOne.id, guardianId: parent.id, studentId: student.id },
    });
    await prisma.enrollment.upsert({
      where: { schoolId_studentId_schoolYearId: { schoolId: schoolOne.id, studentId: student.id, schoolYearId: year.id } },
      update: {},
      create: { schoolId: schoolOne.id, studentId: student.id, classId: classes[index % classes.length].id, schoolYearId: year.id },
    });
  }

  const firstStudent = await prisma.student.findFirstOrThrow({ where: { schoolId: schoolOne.id, firstName: "Alain" } });
  const subjects = [
    "Mathématiques",
    "Français",
    "Physique",
    "Anglais",
  ];
  const periodValues = [
    [84, 76, 71, 68],
    [78, 72, 69, 70],
  ];

  for (const subjectName of subjects) {
    const subject = await prisma.subject.upsert({
      where: { schoolId_name: { schoolId: schoolOne.id, name: subjectName } },
      update: {},
      create: { schoolId: schoolOne.id, name: subjectName },
    });
    for (let period = 1; period <= 2; period++) {
      const value = periodValues[period - 1][subjects.indexOf(subjectName)];
      const grade = await prisma.grade.upsert({
        where: {
          schoolId_studentId_subjectId_period: {
            schoolId: schoolOne.id,
            studentId: firstStudent.id,
            subjectId: subject.id,
            period,
          },
        },
        update: { value },
        create: {
          schoolId: schoolOne.id,
          studentId: firstStudent.id,
          subjectId: subject.id,
          period,
          value,
          authorId: direction.id,
        },
      });
      await prisma.gradeHistory.create({
        data: {
          gradeId: grade.id,
          authorId: direction.id,
          oldValue: period === 1 ? null : value - 3,
          newValue: value,
        },
      });
    }
  }

  await prisma.reportCard.upsert({
    where: {
      schoolId_studentId_schoolYearId_period: {
        schoolId: schoolOne.id,
        studentId: firstStudent.id,
        schoolYearId: year.id,
        period: 2,
      },
    },
    update: { publishedAt: new Date("2026-12-20") },
    create: {
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      schoolYearId: year.id,
      period: 2,
      verificationCode: "KLS-2026-P2-0142",
      publishedAt: new Date("2026-12-20"),
    },
  });

  const attendanceRows = [
    { date: new Date("2026-12-22"), status: "PRESENT" as const, arrivedAt: new Date("2026-12-22T07:18:00"), leftAt: new Date("2026-12-22T15:02:00"), justification: null },
    { date: new Date("2026-12-23"), status: "LATE" as const, arrivedAt: new Date("2026-12-23T07:42:00"), leftAt: new Date("2026-12-23T15:05:00"), justification: null },
    { date: new Date("2026-12-24"), status: "EXCUSED" as const, arrivedAt: null, leftAt: null, justification: "Rendez-vous médical" },
  ];
  for (const row of attendanceRows) {
    await prisma.attendance.upsert({
      where: {
        schoolId_studentId_date: {
          schoolId: schoolOne.id,
          studentId: firstStudent.id,
          date: row.date,
        },
      },
      update: {},
      create: {
        schoolId: schoolOne.id,
        studentId: firstStudent.id,
        date: row.date,
        status: row.status,
        arrivedAt: row.arrivedAt,
        leftAt: row.leftAt,
        justification: row.justification,
      },
    });
  }

  await prisma.decision.upsert({
    where: { id: "fictional-alain-decision" },
    update: {},
    create: {
      id: "fictional-alain-decision",
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      type: "ADMITTED",
      reason: "Résultats satisfaisants et participation régulière.",
      decidedAt: new Date("2026-12-18"),
      authorId: direction.id,
    },
  });

  const usdFee = await prisma.fee.upsert({
    where: { id: "fictional-usd-promotion" },
    update: {},
    create: {
      id: "fictional-usd-promotion",
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      name: "Frais de promotion",
      amount: "120.00",
      currency: "USD",
      dueAt: new Date("2027-02-10"),
    },
  });
  await prisma.payment.upsert({
    where: { receiptNo: "REC-2026-000014" },
    update: {},
    create: {
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      feeId: usdFee.id,
      amount: "75.00",
      currency: "USD",
      paidAt: new Date("2026-12-12"),
      receiptNo: "REC-2026-000014",
    },
  });

  const cdfFee = await prisma.fee.upsert({
    where: { id: "fictional-cdf-scolarite" },
    update: {},
    create: {
      id: "fictional-cdf-scolarite",
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      name: "Frais scolaires du trimestre",
      amount: "450000.00",
      currency: "CDF",
      dueAt: new Date("2027-01-31"),
    },
  });
  await prisma.payment.upsert({
    where: { receiptNo: "REC-2026-000013" },
    update: {},
    create: {
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      feeId: cdfFee.id,
      amount: "300000.00",
      currency: "CDF",
      paidAt: new Date("2026-12-05"),
      receiptNo: "REC-2026-000013",
    },
  });
  const code = "M7K4P9";
  await prisma.activationCode.upsert({
    where: { codeHash: createHmac("sha256", process.env.APP_SESSION_SECRET ?? "kelasi-local-secret").update(code).digest("hex") },
    update: {},
    create: {
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      codeHash: createHmac("sha256", process.env.APP_SESSION_SECRET ?? "kelasi-local-secret").update(code).digest("hex"),
      expiresAt: new Date("2027-07-31"),
    },
  });

  console.log("Seed terminé: 2 écoles, 20 élèves et comptes de démonstration.");
  console.log("Code d activation élève: M7K4P9");
}

main().finally(async () => {
  await prisma.$disconnect();
  await pool.end();
});
