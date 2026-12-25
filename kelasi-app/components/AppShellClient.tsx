"use client";

import {
  Bell, CalendarDays, ChevronDown, CircleHelp, GraduationCap,
  LayoutDashboard, Megaphone, School, UserRound, BarChart3,
  ClipboardCheck, Menu, X, WalletCards, Compass, CreditCard,
  History, ClipboardList, Settings, Users, BookOpen,
  ChartNoAxesCombined, Library, Building2, NotebookTabs
} from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import type { CSSProperties } from "react";
import { defaultBranding, readableTextColor } from "@/lib/branding";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href?: string;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const adminGroups: NavGroup[] = [
  {
    label: "KELASI",
    items: [
      { label: "Tableau de bord", icon: LayoutDashboard, href: "/admin" },
      { label: "Écoles", icon: Building2, href: "/admin#ecoles" },
      { label: "Abonnements (à venir)", icon: CreditCard, href: "/admin/abonnements" },
    ],
  },
  {
    label: "PLATEFORME",
    items: [
      { label: "Catalogue scolaire", icon: Library, href: "/admin/catalogue" },
      { label: "Journal", icon: History, href: "/admin/journal" },
      { label: "Paramètres", icon: Settings, href: "/admin/parametres" },
    ],
  },
];

const schoolGroups: NavGroup[] = [
  {
    label: "ÉTABLISSEMENT",
    items: [
      { label: "Tableau de bord", icon: LayoutDashboard, href: "/ecole" },
      { label: "Profil de l'école", icon: School, href: "/ecole/profil" },
      { label: "Classes", icon: Building2, href: "/ecole/classes" },
      { label: "Élèves", icon: Users, href: "/ecole/eleves" },
      { label: "Enseignants et cours", icon: BookOpen },
    ],
  },
  {
    label: "SCOLARITÉ",
    items: [
      { label: "Notes", icon: BarChart3 },
      { label: "Bulletins", icon: ClipboardCheck, href: "/ecole/bulletins" },
      { label: "Présences", icon: UserRound, href: "/ecole/presences" },
      { label: "Décisions", icon: ClipboardList, href: "/ecole/decisions" },
    ],
  },
  {
    label: "VIE SCOLAIRE",
    items: [
      { label: "Frais", icon: WalletCards },
      { label: "Annonces", icon: Megaphone, href: "/ecole/annonces" },
      { label: "Calendrier", icon: CalendarDays },
      { label: "Statistiques", icon: ChartNoAxesCombined },
    ],
  },
];

const familyGroups = (student: boolean): NavGroup[] => [
  {
    label: "FAMILLE",
    items: [
      { label: "Tableau de bord", icon: LayoutDashboard, href: "/famille" },
      { label: "Résultats", icon: BarChart3, href: "/resultats" },
      { label: "Bulletins", icon: ClipboardCheck, href: "/bulletins" },
      { label: "Présences", icon: UserRound, href: "/presences" },
      ...(!student ? [{ label: "Décisions", icon: ClipboardList, href: "/decisions" }] : []),
      ...(!student ? [{ label: "Frais et paiements", icon: WalletCards, href: "/frais" }] : []),
      { label: "Annonces", icon: Megaphone, href: "/annonces" },
    ],
  },
  {
    label: "ORIENTATION",
    items: [
      { label: "Explorer mon orientation", icon: Compass, href: "/orientation" },
      { label: "Tests", icon: NotebookTabs, href: "/tests" },
      { label: "Filières", icon: CreditCard, href: "/filieres" },
    ],
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "K";
}

function roleLabel(role: string, admin: boolean, school: boolean) {
  if (role === "SUPERADMIN") return "Superadministrateur";
  if (role === "PARENT") return "Tuteur";
  if (role === "STUDENT") return "Élève";
  if (role === "SCHOOL_ADMIN") return "Administration";
  if (role === "DIRECTION") return "Direction";
  if (role === "ACCOUNTANT") return "Comptable";
  if (role === "TEACHER") return "Enseignant";
  if (role === "SUPERVISOR") return "Surveillant";
  return admin ? "Kelasi App" : school ? "Établissement" : "Famille";
}

export default function AppShellClient({
  children,
  profileName,
  profileRole,
  schoolName = null,
  schoolLogoUrl = null,
  primaryColor = defaultBranding.primaryColor,
  secondaryColor = defaultBranding.secondaryColor,
}: {
  children: React.ReactNode;
  profileName: string;
  profileRole: string;
  schoolName?: string | null;
  schoolLogoUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
}) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const pathname = usePathname();
  const admin = pathname.startsWith("/admin") || pathname.startsWith("/superadmin");
  const school = !admin && pathname.startsWith("/ecole");
  const canManageSchool = profileRole === "SCHOOL_ADMIN" || profileRole === "DIRECTION";
  const groups = admin
    ? adminGroups
    : school
      ? canManageSchool
        ? schoolGroups.map((group) => group.label === "SCOLARITÉ"
          ? { ...group, items: group.items.map((item) => item.label === "Notes" ? { ...item, href: "/ecole/notes" } : item) }
          : group)
        : schoolGroups.map((group) => ({
          ...group,
          items: group.items.filter((item) => profileRole === "SUPERVISOR"
            ? item.label === "Tableau de bord" || item.label === "Présences"
            : item.label !== "Notes"
              && item.label !== "Bulletins"
              && item.label !== "Présences"
              && item.label !== "Décisions"
              && item.label !== "Annonces"),
        })).filter((group) => group.items.length > 0)
      : familyGroups(profileRole === "STUDENT");
  const avatar = initials(profileName);
  const label = roleLabel(profileRole, admin, school);
  const brandStyle = {
    "--brand-primary": primaryColor,
    "--brand-secondary": secondaryColor,
    "--brand-on-primary": readableTextColor(primaryColor),
  } as CSSProperties;

  const nav = ({ label, icon: Icon, href }: NavItem) => {
    const active = href?.split("#")[0] === pathname;
    const className = `flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] transition-colors ${
      active ? "font-semibold text-[var(--brand-primary)]" : href ? "text-slate-600 hover:bg-slate-50" : "cursor-not-allowed text-slate-300"
    }`;
    const content = <><Icon size={18} strokeWidth={1.7} />{!collapsed && <span>{label}</span>}</>;
    return href
      ? <Link key={label} href={href} aria-current={active ? "page" : undefined} style={active ? { backgroundColor: "color-mix(in srgb, var(--brand-primary) 12%, white)" } : undefined} className={className}>{content}</Link>
      : <span key={label} aria-disabled="true" title="Disponible dans une prochaine étape" className={className}>{content}</span>;
  };

  return (
    <div className="min-h-screen bg-[#f9fafb]" style={brandStyle}>
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#e5e7eb] bg-white transition-all md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"} ${collapsed ? "w-[78px]" : "w-[246px]"}`}>
        <div className="flex h-20 items-center justify-between px-5">
          <Link href={admin ? "/admin" : school ? "/ecole" : "/famille"} className="flex items-center gap-3">
            {schoolLogoUrl && !logoFailed ? (
              <Image
                src={schoolLogoUrl}
                alt={`Logo ${schoolName ?? "de l’école"}`}
                width={36}
                height={36}
                unoptimized
                onError={() => setLogoFailed(true)}
                className="h-9 w-9 rounded-lg object-contain"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--brand-primary)] text-[var(--brand-on-primary)]">
                <GraduationCap size={21} strokeWidth={1.8} />
              </div>
            )}
            {!collapsed && <span className="font-display text-[20px] font-bold text-[var(--brand-primary)]">{schoolName ?? "Kelasi"}</span>}
          </Link>
          <button onClick={() => setOpen(false)} className="md:hidden" aria-label="Fermer le menu"><X size={20} /></button>
        </div>

        <div className="mx-4 mb-5">
          <button className={`flex w-full items-center rounded-lg bg-slate-100 ${collapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[var(--brand-primary)]">{avatar}</div>
            {!collapsed && <>
              <div className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-semibold">{profileName}</p><p className="text-xs text-slate-500">{label}</p></div>
              <ChevronDown size={15} className="text-slate-400" />
            </>}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 scrollbar-none">
          {groups.map((group) => (
            <section key={group.label} className="mb-6">
              {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">{group.label}</p>}
              <div className="space-y-1">{group.items.map(nav)}</div>
            </section>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <button onClick={() => setCollapsed(!collapsed)} className="hidden h-9 w-full items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50 md:flex" aria-label="Replier le menu">
            <Menu size={18} />
          </button>
          {!collapsed && <p className="mt-1 text-center text-[11px] text-slate-400">Kelasi App · v1.0</p>}
        </div>
      </aside>

      {open && <button className="fixed inset-0 z-30 bg-slate-900/20 md:hidden" onClick={() => setOpen(false)} aria-label="Fermer" />}

      <div className={`transition-all ${collapsed ? "md:pl-[78px]" : "md:pl-[246px]"}`}>
        <header className="fixed left-0 right-0 top-0 z-20 flex h-[70px] items-center justify-between border-b border-[#e5e7eb] bg-white px-4 md:px-7">
          <button onClick={() => setOpen(true)} className="md:hidden" aria-label="Ouvrir le menu"><Menu size={21} /></button>
          <div className="absolute left-1/2 hidden -translate-x-1/2 text-sm md:block">
            <span className="font-semibold text-[var(--brand-primary)]">Année scolaire en cours : </span>
            <span className="text-slate-600">2026-2027</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-50" aria-label="Notifications">
              <Bell size={18} strokeWidth={1.7} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
            </button>
            <button className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-500 sm:flex" aria-label="Aide"><CircleHelp size={18} strokeWidth={1.7} /></button>
            <button className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-bold text-[var(--brand-on-primary)]" aria-label={profileName}>{avatar}</button>
          </div>
        </header>
        <main className="pt-[70px] pb-20 md:pb-0">{children}</main>

        <nav className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-5 border-t border-slate-200 bg-white md:hidden">
          {(admin
            ? [{ label: "Accueil", icon: LayoutDashboard, href: "/admin" }, { label: "Écoles", icon: Building2 }, { label: "Catalogue", icon: Library, href: "/admin/catalogue" }, { label: "Journal", icon: History }, { label: "Réglages", icon: Settings }]
            : school
              ? canManageSchool
                ? [{ label: "Accueil", icon: LayoutDashboard, href: "/ecole" }, { label: "Classes", icon: Building2, href: "/ecole/classes" }, { label: "Notes", icon: BarChart3, href: "/ecole/notes" }, { label: "Présences", icon: UserRound, href: "/ecole/presences" }, { label: "Annonces", icon: Megaphone, href: "/ecole/annonces" }]
                : profileRole === "SUPERVISOR"
                  ? [{ label: "Accueil", icon: LayoutDashboard, href: "/ecole" }, { label: "Présences", icon: UserRound, href: "/ecole/presences" }, { label: "Classes", icon: Building2 }, { label: "Élèves", icon: Users }, { label: "Notes", icon: BarChart3 }]
                : [{ label: "Accueil", icon: LayoutDashboard, href: "/ecole" }, { label: "Classes", icon: Building2, href: "/ecole/classes" }, { label: "Élèves", icon: Users, href: "/ecole/eleves" }, { label: "Présences", icon: UserRound }, { label: "Notes", icon: BarChart3 }]
              : profileRole === "STUDENT"
                ? [{ label: "Accueil", icon: LayoutDashboard, href: "/famille" }, { label: "Résultats", icon: BarChart3, href: "/resultats" }, { label: "Bulletins", icon: ClipboardCheck, href: "/bulletins" }, { label: "Présences", icon: UserRound, href: "/presences" }, { label: "Annonces", icon: Megaphone, href: "/annonces" }]
                : [{ label: "Accueil", icon: LayoutDashboard, href: "/famille" }, { label: "Résultats", icon: BarChart3, href: "/resultats" }, { label: "Bulletins", icon: ClipboardCheck, href: "/bulletins" }, { label: "Présences", icon: UserRound, href: "/presences" }, { label: "Annonces", icon: Megaphone, href: "/annonces" }]
          ).map(({ label: itemLabel, icon: Icon, href }) => (
            href
              ? <Link href={href} key={itemLabel} aria-current={href.split("#")[0] === pathname ? "page" : undefined} className={`flex flex-col items-center justify-center gap-1 text-[10px] ${href.split("#")[0] === pathname ? "font-semibold text-[var(--brand-primary)]" : "text-slate-500"}`}><Icon size={19} strokeWidth={1.7} /><span>{itemLabel}</span></Link>
              : <span key={itemLabel} aria-disabled="true" className="flex flex-col items-center justify-center gap-1 text-[10px] text-slate-300"><Icon size={19} strokeWidth={1.7} /><span>{itemLabel}</span></span>
          ))}
        </nav>
      </div>
    </div>
  );
}
