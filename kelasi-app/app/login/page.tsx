"use client";

import { Eye, EyeOff, GraduationCap, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
      }),
    }).then(async (response) => {
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error ?? "Connexion impossible.");
      }
      const result = await response.json();
      router.push(result.role === "SUPERADMIN" ? "/superadmin" : result.role === "PARENT" ? "/dashboard" : "/ecole");
    }).catch((error: Error) => {
      window.alert(error.message);
    }).finally(() => setLoading(false));
  }

  return (
    <main className="grid min-h-screen bg-[#f9fafb] lg:grid-cols-[1.08fr_0.92fr]">
      <section className="hidden items-center justify-center bg-[#12307e] p-12 lg:flex">
        <div className="max-w-[520px] text-white">
          <div className="mb-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-[#12307e]"><GraduationCap size={25} /></div>
            <span className="font-display text-3xl font-bold">Kelasi</span>
          </div>
          <h1 className="font-display text-5xl leading-[1.12]">Chaque élève mérite de grandir.</h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-blue-100">Suivez les résultats, la présence et les frais dans un espace simple, sécurisé et pensé pour les écoles de RD Congo.</p>
        </div>
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <form onSubmit={submit} className="w-full max-w-[420px] rounded-lg border border-[#e5e7eb] bg-white p-6 card-shadow sm:p-8">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#12307e] text-white"><GraduationCap size={23} /></div>
            <span className="font-display text-2xl font-bold text-[#12307e]">Kelasi</span>
          </div>
          <h2 className="font-display text-3xl text-slate-900">Connexion</h2>
          <p className="mt-2 text-sm text-slate-500">Accédez à votre espace scolaire</p>
          <label className="mt-8 block text-sm font-semibold text-slate-700">Adresse e-mail
            <input name="email" required type="email" defaultValue="parent@kelasi.cd" className="mt-2 h-12 w-full rounded-lg border border-[#dfe3ea] px-3 outline-none transition focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100" />
          </label>
          <label className="mt-5 block text-sm font-semibold text-slate-700">Mot de passe
            <div className="relative mt-2">
              <input name="password" required type={showPassword ? "text" : "password"} defaultValue="demo2026" className="h-12 w-full rounded-lg border border-[#dfe3ea] px-3 pr-11 outline-none transition focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100" />
              <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-slate-400" aria-label="Afficher le mot de passe">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </label>
          <div className="mt-4 flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-slate-600"><input type="checkbox" className="h-4 w-4 accent-[#12307e]" /> Se souvenir de moi</label>
            <button type="button" className="font-semibold text-[#2563eb]">Mot de passe oublié ?</button>
          </div>
          <button disabled={loading} className="mt-7 flex h-12 w-full items-center justify-center rounded-lg bg-[#12307e] text-sm font-bold text-white transition hover:bg-[#0d2566] disabled:opacity-70">
            {loading ? <LoaderCircle className="animate-spin" size={20} /> : "Se connecter"}
          </button>
        </form>
      </section>
    </main>
  );
}
