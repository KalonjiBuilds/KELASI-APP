"use client";

import { Eye, EyeOff, GraduationCap, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type LoginChallenge = {
  setupRequired: boolean;
  otpauthUri?: string;
};

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [code, setCode] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(challenge ? "/api/auth/2fa/verify" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(challenge
          ? { code }
          : { email: form.get("email"), password: form.get("password") }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error ?? "Connexion impossible.");
      }
      const result = await response.json();
      if (result.twoFactorRequired) {
        setChallenge({
          setupRequired: result.setupRequired,
          otpauthUri: result.otpauthUri,
        });
        setCode("");
        return;
      }
      router.push(result.destination);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Connexion impossible. Réessayez.");
    } finally {
      setLoading(false);
    }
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
          <h2 className="font-display text-3xl text-slate-900">{challenge ? "Vérification en deux étapes" : "Connexion"}</h2>
          <p className="mt-2 text-sm text-slate-500">{challenge ? "Saisissez le code temporaire de votre application d’authentification." : "Accédez à votre espace scolaire"}</p>
          {challenge ? (
            <div className="mt-7">
              {challenge.setupRequired && challenge.otpauthUri && (
                <div className="mb-5 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-slate-700">
                  <p className="font-semibold">Configurez votre application d’authentification</p>
                  <p className="mt-2">Ajoutez Kelasi App avec cette clé secrète, puis saisissez le code à 6 chiffres généré.</p>
                  <code className="mt-3 block break-all rounded bg-white p-3 text-xs">
                    {new URL(challenge.otpauthUri).searchParams.get("secret")}
                  </code>
                </div>
              )}
              <label className="block text-sm font-semibold text-slate-700">Code d’authentification
                <input
                  required
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  className="mt-2 h-12 w-full rounded-lg border border-[#dfe3ea] px-3 text-center text-lg tracking-[0.3em] outline-none transition focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <button type="button" onClick={() => { setChallenge(null); setCode(""); setError(""); }} className="mt-3 text-sm font-semibold text-[#2563eb]">Utiliser un autre compte</button>
            </div>
          ) : (
            <>
              <label className="mt-8 block text-sm font-semibold text-slate-700">Adresse e-mail
                <input name="email" required type="email" autoComplete="username" className="mt-2 h-12 w-full rounded-lg border border-[#dfe3ea] px-3 outline-none transition focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100" />
              </label>
              <label className="mt-5 block text-sm font-semibold text-slate-700">Mot de passe
                <div className="relative mt-2">
                  <input name="password" required autoComplete="current-password" type={showPassword ? "text" : "password"} className="h-12 w-full rounded-lg border border-[#dfe3ea] px-3 pr-11 outline-none transition focus:border-[#2563eb] focus:ring-2 focus:ring-blue-100" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-slate-400" aria-label="Afficher le mot de passe">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
              </label>
              <div className="mt-4 flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-slate-600"><input type="checkbox" className="h-4 w-4 accent-[#12307e]" /> Se souvenir de moi</label>
                <button type="button" className="font-semibold text-[#2563eb]">Mot de passe oublié ?</button>
              </div>
            </>
          )}
          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="mt-7 flex h-12 w-full items-center justify-center rounded-lg bg-[#12307e] text-sm font-bold text-white transition hover:bg-[#0d2566] disabled:opacity-70">
            {loading ? <LoaderCircle className="animate-spin" size={20} /> : challenge ? challenge.setupRequired ? "Activer la double authentification" : "Vérifier" : "Se connecter"}
          </button>
        </form>
      </section>
    </main>
  );
}
