"use client";

import {
  Bell, CalendarDays, ChevronDown, CircleHelp, GraduationCap,
  LayoutDashboard, Megaphone, ReceiptText, School, UserRound,
  BarChart3, ClipboardCheck, Menu, X, WalletCards,
  Compass, CreditCard, History, ClipboardList
} from "lucide-react";
import { useState } from "react";
import Link from "next/link";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  href: string;
  active?: boolean;
};

const general = [
  { label: "Tableau de bord", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Calendrier", icon: CalendarDays, href: "#" },
  { label: "Annonces", icon: Megaphone, href: "#" },
];

const schooling = [
  { label: "Résultats", icon: BarChart3, href: "/resultats", active: true },
  { label: "Bulletins", icon: ClipboardCheck, href: "/bulletins" },
  { label: "Présences", icon: UserRound, href: "/presences" },
  { label: "Décisions", icon: ClipboardList, href: "/decisions" },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const nav = (items: NavItem[]) => items.map(({ label, icon: Icon, href, active }) => (
    <Link key={label} href={href} className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] transition-colors ${active ? "bg-[#e8eaf3] text-[#12307e] font-semibold" : "text-slate-600 hover:bg-slate-50"}`}>
      <Icon size={18} strokeWidth={1.7} />
      {!collapsed && <span>{label}</span>}
    </Link>
  ));

  return (
    <div className="min-h-screen bg-[#f9fafb]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-[#e5e7eb] bg-white transition-all md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"} ${collapsed ? "w-[78px]" : "w-[246px]"}`}>
        <div className="flex h-20 items-center justify-between px-5">
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12307e] text-white">
              <GraduationCap size={21} strokeWidth={1.8} />
            </div>
            {!collapsed && <span className="font-display text-[20px] font-bold text-[#12307e]">Kelasi</span>}
          </Link>
          <button onClick={() => setOpen(false)} className="md:hidden" aria-label="Fermer le menu"><X size={20} /></button>
        </div>

        <div className="mx-4 mb-5">
          <button className={`flex w-full items-center rounded-lg bg-slate-100 ${collapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"}`}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#12307e]">JM</div>
            {!collapsed && <>
              <div className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-semibold">Jonas Musasa</p><p className="text-xs text-slate-500">Tuteur</p></div>
              <ChevronDown size={15} className="text-slate-400" />
            </>}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 scrollbar-none">
          {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">GÉNÉRAL</p>}
          <div className="space-y-1">{nav(general)}</div>
          {!collapsed && <p className="mb-2 mt-6 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">SCOLARITÉ</p>}
          <div className="mt-2 space-y-1">{nav(schooling)}</div>
          {!collapsed && <p className="mb-2 mt-6 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">FRAIS ET TRANSACTIONS</p>}
          <div className="mt-2 space-y-1">
            {nav([{ label: "Frais à payer", icon: WalletCards, href: "/frais" }, { label: "Historique", icon: History, href: "/historique" }, { label: "Reçus", icon: ReceiptText, href: "/recus" }])}
          </div>
          {!collapsed && <p className="mb-2 mt-6 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">ORIENTATION</p>}
          <div className="mt-2 space-y-1">{nav([{ label: "Mes points forts", icon: Compass, href: "/orientation" }, { label: "Tests", icon: School, href: "/tests" }, { label: "Filières", icon: CreditCard, href: "/filieres" }])}</div>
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
            <span className="font-semibold text-[#12307e]">Année scolaire en cours : </span>
            <span className="text-slate-600">2026-2027</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-50" aria-label="Notifications">
              <Bell size={18} strokeWidth={1.7} /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
            </button>
            <button className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-500 sm:flex" aria-label="Aide"><CircleHelp size={18} strokeWidth={1.7} /></button>
            <button className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#12307e] text-xs font-bold text-white">JM</button>
          </div>
        </header>
        <main className="pt-[70px] pb-20 md:pb-0">{children}</main>

        <nav className="fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-5 border-t border-slate-200 bg-white md:hidden">
          {[{ label: "Accueil", icon: LayoutDashboard, href: "/dashboard" }, { label: "Résultats", icon: BarChart3, href: "/resultats" }, { label: "Bulletins", icon: ClipboardCheck, href: "/bulletins" }, { label: "Frais", icon: WalletCards, href: "/frais" }, { label: "Orientation", icon: Compass, href: "/orientation" }].map(({ label, icon: Icon, href }) => (
            <Link href={href} key={label} className="flex flex-col items-center justify-center gap-1 text-[10px] text-slate-500"><Icon size={19} strokeWidth={1.7} /><span>{label}</span></Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
