import AppShell from "@/components/AppShell";
import AttendanceManager from "@/components/AttendanceManager";
import { getSession } from "@/lib/auth";
import { homePathForRole } from "@/lib/roles";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolAttendancePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!["SCHOOL_ADMIN", "DIRECTION", "SUPERVISOR"].includes(session.role)) redirect(homePathForRole(session.role));
  if (!session.schoolId) redirect(homePathForRole(session.role));
  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId!}, true)`;
    const year = await tx.schoolYear.findFirst({
      where: { schoolId: session.schoolId!, active: true },
      select: { id: true, name: true, startDate: true },
    });
    const classes = year ? await tx.schoolClass.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }) : [];
    const firstEnrollment = year ? await tx.enrollment.findFirst({
      where: { schoolId: session.schoolId!, schoolYearId: year.id },
      select: { classId: true },
    }) : null;
    const schoolClass = classes.find(({ id }) => id === firstEnrollment?.classId) ?? classes[0];
    const date = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const enrollments = year && schoolClass ? await tx.enrollment.findMany({
      where: { schoolId: session.schoolId!, schoolYearId: year.id, classId: schoolClass.id },
      orderBy: [{ student: { lastName: "asc" } }, { student: { firstName: "asc" } }],
      include: { student: { select: { id: true, enrollment: true, firstName: true, lastName: true } } },
    }) : [];
    const rows = enrollments.length ? await tx.attendance.findMany({
      where: { schoolId: session.schoolId!, date, studentId: { in: enrollments.map(({ studentId }) => studentId) } },
      select: { studentId: true, status: true, arrivedAt: true, leftAt: true, justification: true },
    }) : [];
    const attendanceByStudent = new Map(rows.map((row) => [row.studentId, row]));
    const initialData = year && schoolClass ? {
      class: schoolClass,
      date: date.toISOString().slice(0, 10),
      schoolYear: year.name,
      students: enrollments.map(({ student }) => {
        const attendance = attendanceByStudent.get(student.id);
        return {
          ...student,
          attendance: attendance ? {
            status: attendance.status,
            arrivedAt: attendance.arrivedAt?.toISOString().slice(11, 16) ?? null,
            leftAt: attendance.leftAt?.toISOString().slice(11, 16) ?? null,
            justification: attendance.justification,
          } : null,
        };
      }),
    } : null;
    return { year, classes, initialData };
  });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">Établissement <span className="mx-2">/</span> <span className="text-slate-600">Présences</span></nav>
        <h1 className="font-display text-[32px] text-slate-900">Présences de la classe</h1>
        <p className="mt-2 text-sm text-slate-500">{data.year?.name ?? "Aucune année scolaire active"} · Arrivées, départs, retards et justificatifs</p>
        {data.year
          ? <AttendanceManager classes={data.classes} initialDate={today} minDate={data.year.startDate.toISOString().slice(0, 10)} initialData={data.initialData} />
          : <section className="mt-7 rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Configurez une année scolaire active pour saisir les présences.</section>}
      </div>
    </AppShell>
  );
}
