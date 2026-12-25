import AppShell from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export const instant = false;

export default async function SchoolPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolRoles = ["SCHOOL_ADMIN", "DIRECTION", "ACCOUNTANT", "TEACHER", "SUPERVISOR"];
  if (!schoolRoles.includes(session.role)) redirect("/dashboard");

  const data = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.school_id', ${session.schoolId ?? ""}, true)`;
    const [school, students, classes, subaccounts, fees, payments] = await Promise.all([
      tx.school.findUnique({ where: { id: session.schoolId ?? "" } }),
      tx.student.count(),
      tx.schoolClass.count(),
      tx.user.count({ where: { schoolId: session.schoolId ?? "" } }),
      tx.fee.count(),
      tx.payment.count(),
    ]);
    const sampleStudents = await tx.student.findMany({ take: 20, orderBy: { lastName: "asc" } });
    const sampleClasses = await tx.schoolClass.findMany({ take: 20, orderBy: { name: "asc" } });
    return { school, students, classes, subaccounts, fees, payments, sampleStudents, sampleClasses };
  });

  const canManageSchool = ["SCHOOL_ADMIN", "DIRECTION"].includes(session.role);
  const canManageMoney = ["SCHOOL_ADMIN", "DIRECTION", "ACCOUNTANT"].includes(session.role);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1180px] px-4 py-7 sm:px-7">
        <nav className="mb-5 text-xs text-slate-400">École <span className="mx-2">/</span> <span className="text-slate-600">Gestion</span></nav>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div><h1 className="font-display text-[32px] text-slate-900">Gestion de l&apos;école</h1><p className="mt-2 text-sm text-slate-500">{data.school?.name ?? "Établissement"} · profil {session.role}</p></div>
          {data.school && <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ${data.school.status === "ACTIVE" ? "bg-emerald-50 text-[#059669]" : "bg-red-50 text-[#ef4444]"}`}>{data.school.status === "ACTIVE" ? "École active" : "École suspendue"}</span>}
        </div>

        <section className="mt-7 grid grid-cols-2 gap-4 xl:grid-cols-5">
          {[["Élèves", data.students], ["Classes", data.classes], ["Sous-comptes", data.subaccounts], ["Frais", data.fees], ["Paiements", data.payments]].map(([label, value]) => (
            <article key={String(label)} className="rounded-lg border border-[#e5e7eb] bg-white p-4 card-shadow"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 font-display text-2xl font-bold text-[#12307e]">{value}</p></article>
          ))}
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-2">
          {canManageSchool && (
            <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
              <h2 className="font-display text-xl">Nouvel élève</h2>
              <form id="student-form" className="mt-5 grid gap-3">
                <input name="firstName" required placeholder="Prénom" className="h-11 rounded-lg border border-slate-200 px-3" />
                <input name="lastName" required placeholder="Nom" className="h-11 rounded-lg border border-slate-200 px-3" />
                <input name="enrollment" required placeholder="Matricule" className="h-11 rounded-lg border border-slate-200 px-3" />
                <button type="button" id="create-student" className="h-11 rounded-lg bg-[#12307e] text-sm font-bold text-white">Ajouter l&apos;élève</button>
              </form>
            </article>
          )}
          {canManageSchool && (
            <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow">
              <h2 className="font-display text-xl">Créer un sous-compte</h2>
              <form id="subaccount-form" className="mt-5 grid gap-3">
                <input name="fullName" required placeholder="Nom complet" className="h-11 rounded-lg border border-slate-200 px-3" />
                <input name="email" required type="email" placeholder="Adresse e-mail" className="h-11 rounded-lg border border-slate-200 px-3" />
                <input name="password" required type="password" minLength={8} placeholder="Mot de passe provisoire" className="h-11 rounded-lg border border-slate-200 px-3" />
                <select name="role" className="h-11 rounded-lg border border-slate-200 px-3"><option value="DIRECTION">Direction</option><option value="ACCOUNTANT">Comptable</option><option value="TEACHER">Enseignant</option><option value="SUPERVISOR">Surveillant</option></select>
                <button type="button" id="create-subaccount" className="h-11 rounded-lg border border-[#12307e] text-sm font-bold text-[#12307e]">Créer le sous-compte</button>
              </form>
            </article>
          )}
          {!canManageSchool && (
            <article className="rounded-lg border border-[#e5e7eb] bg-white p-5 card-shadow lg:col-span-2">
              <h2 className="font-display text-xl">Droits disponibles</h2>
              <p className="mt-3 text-sm text-slate-500">
                {session.role === "ACCOUNTANT" && "Gestion des frais, paiements et reçus."}
                {session.role === "TEACHER" && "Saisie des notes et présences des classes assignées."}
                {session.role === "SUPERVISOR" && "Saisie des arrivées, départs et absences."}
              </p>
              {canManageMoney && <p className="mt-2 text-sm font-semibold text-[#059669]">Accès comptable autorisé.</p>}
            </article>
          )}
        </section>

        <section className="mt-5 grid gap-5 lg:grid-cols-2">
          <article className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-display text-xl">Élèves récents</h2></div>
            <div className="divide-y divide-slate-100">{data.sampleStudents.map((student) => <div key={student.id} className="flex items-center justify-between px-5 py-4"><div><p className="text-sm font-semibold">{student.firstName} {student.lastName}</p><p className="mt-1 text-xs text-slate-400">{student.enrollment}</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-[#059669]">Actif</span></div>)}</div>
          </article>
          <article className="overflow-hidden rounded-lg border border-[#e5e7eb] bg-white card-shadow">
            <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-display text-xl">Classes</h2></div>
            <div className="divide-y divide-slate-100">{data.sampleClasses.map((item) => <div key={item.id} className="flex h-14 items-center justify-between px-5 text-sm"><span className="font-semibold">{item.name}</span><span className="text-xs text-slate-400">Classe</span></div>)}</div>
          </article>
        </section>
      </div>
      {canManageSchool && <script dangerouslySetInnerHTML={{ __html: `
        document.getElementById('create-student')?.addEventListener('click', async () => {
          const form = document.getElementById('student-form');
          const body = Object.fromEntries(new FormData(form));
          const response = await fetch('/api/ecole/students', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
          alert(response.ok ? 'Élève ajouté.' : (await response.json()).error);
          if (response.ok) location.reload();
        });
        document.getElementById('create-subaccount')?.addEventListener('click', async () => {
          const form = document.getElementById('subaccount-form');
          const body = Object.fromEntries(new FormData(form));
          const response = await fetch('/api/ecole/subaccounts', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
          alert(response.ok ? 'Sous-compte créé.' : (await response.json()).error);
          if (response.ok) form.reset();
        });
      ` }} />}
    </AppShell>
  );
}
