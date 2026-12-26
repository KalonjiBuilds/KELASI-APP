import bcrypt from "bcryptjs";
import { createHmac } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, RoleName } from "@prisma/client";
import pg from "pg";
import { schoolCycles, schoolSections } from "../lib/school-catalog";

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
    create: {
      name: "Institut Mwangaza",
      code: "KIN-001",
      motto: "Grandir par le savoir",
      address: "Kinshasa, Gombe",
      contactEmail: "contact@mwangaza.kelasi.cd",
      primaryColor: "#12307e",
      secondaryColor: "#2563eb",
    },
  });
  const schoolTwo = await prisma.school.upsert({
    where: { code: "LUB-001" },
    update: {},
    create: {
      name: "École Horizon",
      code: "LUB-001",
      motto: "Apprendre et s'épanouir",
      address: "Lubumbashi, Katuba",
      contactEmail: "contact@horizon.kelasi.cd",
      primaryColor: "#167d76",
      secondaryColor: "#e0a526",
    },
  });

  const cycles = new Map<string, { id: string; promotions: Map<string, { id: string }> }>();
  for (const definition of schoolCycles) {
    const cycle = await prisma.cycle.upsert({
      where: { code: definition.code },
      update: {},
      create: { code: definition.code, name: definition.name, sortOrder: definition.sortOrder },
    });
    const promotions = new Map<string, { id: string }>();
    for (const promotionDefinition of definition.promotions) {
      const promotion = await prisma.promotion.upsert({
        where: { cycleId_code: { cycleId: cycle.id, code: promotionDefinition.code } },
        update: {},
        create: { ...promotionDefinition, cycleId: cycle.id },
      });
      promotions.set(promotionDefinition.code, promotion);
    }
    cycles.set(definition.code, { id: cycle.id, promotions });
  }

  const options = new Map<string, { id: string }>();
  const sections = new Map<string, { id: string; options: Array<{ code: string; id: string }> }>();
  for (const definition of schoolSections) {
    const section = await prisma.section.upsert({
      where: { code: definition.code },
      update: {},
      create: { code: definition.code, name: definition.name, sortOrder: definition.sortOrder },
    });
    const sectionOptions: Array<{ code: string; id: string }> = [];
    for (const optionDefinition of definition.options) {
      const option = await prisma.option.upsert({
        where: { sectionId_code: { sectionId: section.id, code: optionDefinition.code } },
        update: {},
        create: { ...optionDefinition, sectionId: section.id },
      });
      options.set(optionDefinition.code, option);
      sectionOptions.push({ code: optionDefinition.code, id: option.id });
    }
    sections.set(definition.code, { id: section.id, options: sectionOptions });
  }

  const allCycleIds = [...cycles.values()].map((cycle) => cycle.id);
  const allPromotionIds = [...cycles.values()].flatMap((cycle) => [...cycle.promotions.values()].map((promotion) => promotion.id));
  const primaryCycle = cycles.get("PRIMAIRE");
  if (!primaryCycle) throw new Error("Cycle primaire absent du catalogue.");

  for (const school of [schoolOne, schoolTwo]) {
    if (!(await prisma.schoolCycle.count({ where: { schoolId: school.id } }))) {
      const cycleIds = school.id === schoolOne.id ? allCycleIds : [primaryCycle.id];
      await prisma.schoolCycle.createMany({ data: cycleIds.map((cycleId) => ({ schoolId: school.id, cycleId })) });
      const promotionIds = school.id === schoolOne.id
        ? allPromotionIds
        : [...primaryCycle.promotions.values()].map((promotion) => promotion.id);
      await prisma.schoolPromotion.createMany({ data: promotionIds.map((promotionId) => ({ schoolId: school.id, promotionId })) });
    }
    if (school.id === schoolOne.id && !(await prisma.schoolSection.count({ where: { schoolId: school.id } }))) {
      await prisma.schoolSection.createMany({ data: [...sections.values()].map(({ id }) => ({ schoolId: school.id, sectionId: id })) });
      await prisma.schoolOption.createMany({ data: [...options.values()].map(({ id }) => ({ schoolId: school.id, optionId: id })) });
    }
  }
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
    create: { email: "super@kelasi.cd", fullName: "Propriétaire Kelasi", passwordHash: password, roleId: superRole.id },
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
  const yearTwo = await prisma.schoolYear.upsert({
    where: { schoolId_name: { schoolId: schoolTwo.id, name: "2026-2027" } },
    update: {},
    create: { schoolId: schoolTwo.id, name: "2026-2027", startDate: new Date("2026-09-01"), endDate: new Date("2027-07-31"), active: true },
  });
  const mathematicsPromotion = cycles.get("HUMANITES")?.promotions.get("HUM-1");
  const primaryPromotion = primaryCycle.promotions.get("PRI-1");
  const mathematicsOption = options.get("MATHEMATIQUES-PHYSIQUE");
  const latinOption = options.get("LATIN-PHILOSOPHIE");
  const chemistryOption = options.get("CHIMIE-BIOLOGIE");
  if (!mathematicsPromotion || !primaryPromotion || !mathematicsOption || !latinOption || !chemistryOption) {
    throw new Error("Catalogue de démonstration incomplet.");
  }
  const classDefinitions = [
    { name: "1re Mathématiques-Physique A", legacyName: "6e Scientifique A", promotionId: mathematicsPromotion.id, optionId: mathematicsOption.id, subdivision: "A" },
    { name: "1re Latin-Philosophie A", legacyName: "6e Littéraire A", promotionId: mathematicsPromotion.id, optionId: latinOption.id, subdivision: "A" },
    { name: "1re Mathématiques-Physique B", legacyName: "5e Scientifique A", promotionId: mathematicsPromotion.id, optionId: mathematicsOption.id, subdivision: "B" },
    { name: "1re Mathématiques-Physique C", legacyName: null, promotionId: mathematicsPromotion.id, optionId: mathematicsOption.id, subdivision: "C" },
    { name: "1re Chimie-Biologie", legacyName: null, promotionId: mathematicsPromotion.id, optionId: chemistryOption.id, subdivision: null },
  ];
  const classes = [] as Awaited<ReturnType<typeof prisma.schoolClass.create>>[];
  for (const definition of classDefinitions) {
    const legacy = definition.legacyName
      ? await prisma.schoolClass.findUnique({
        where: { schoolId_schoolYearId_name: { schoolId: schoolOne.id, schoolYearId: year.id, name: definition.legacyName } },
      })
      : null;
    const schoolClass = legacy
      ? await prisma.schoolClass.update({
        where: { id: legacy.id },
        data: {
          name: definition.name,
          promotionId: definition.promotionId,
          optionId: definition.optionId,
          subdivision: definition.subdivision,
        },
      })
      : await prisma.schoolClass.upsert({
        where: { schoolId_schoolYearId_name: { schoolId: schoolOne.id, schoolYearId: year.id, name: definition.name } },
        update: {},
        create: {
          schoolId: schoolOne.id,
          schoolYearId: year.id,
          name: definition.name,
          promotionId: definition.promotionId,
          optionId: definition.optionId,
          subdivision: definition.subdivision,
        },
      });
    classes.push(schoolClass);
  }
  await prisma.schoolClass.upsert({
    where: { schoolId_schoolYearId_name: { schoolId: schoolTwo.id, schoolYearId: yearTwo.id, name: "1re primaire" } },
    update: {},
    create: {
      schoolId: schoolTwo.id,
      schoolYearId: yearTwo.id,
      name: "1re primaire",
      promotionId: primaryPromotion.id,
    },
  });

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
    [82, 74, 73, 72],
    [86, 79, 75, 74],
  ];

  for (const subjectName of subjects) {
    const subject = await prisma.subject.upsert({
      where: { schoolId_name: { schoolId: schoolOne.id, name: subjectName } },
      update: {},
      create: { schoolId: schoolOne.id, name: subjectName },
    });
    for (let period = 1; period <= 4; period++) {
      const value = periodValues[period - 1][subjects.indexOf(subjectName)];
      const grade = await prisma.grade.upsert({
        where: {
          schoolId_studentId_subjectId_schoolYearId_period: {
            schoolId: schoolOne.id,
            studentId: firstStudent.id,
            subjectId: subject.id,
            schoolYearId: year.id,
            period,
          },
        },
        update: { value },
        create: {
          schoolId: schoolOne.id,
          schoolYearId: year.id,
          studentId: firstStudent.id,
          subjectId: subject.id,
          period,
          value,
          authorId: direction.id,
        },
      });
      const history = await prisma.gradeHistory.findFirst({
        where: { schoolId: schoolOne.id, gradeId: grade.id, authorId: direction.id, newValue: value, newAppreciation: null },
        select: { id: true },
      });
      if (!history) {
        await prisma.gradeHistory.create({
          data: {
            gradeId: grade.id,
            schoolId: schoolOne.id,
            authorId: direction.id,
            oldValue: period === 1 ? null : value - 3,
            newValue: value,
          },
        });
      }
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
    update: { verificationCode: `KLS-${schoolOne.id}-20262027-P2-0142`, publishedAt: new Date("2026-12-20") },
    create: {
      schoolId: schoolOne.id,
      studentId: firstStudent.id,
      schoolYearId: year.id,
      period: 2,
      verificationCode: `KLS-${schoolOne.id}-20262027-P2-0142`,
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
