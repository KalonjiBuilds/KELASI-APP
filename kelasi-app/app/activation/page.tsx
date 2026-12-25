"use client";

import { GraduationCap } from "lucide-react";
import { useState } from "react";

export default function ActivationPage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/activation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) setError(result.error ?? "Activation impossible. Réessayez.");
      else setMessage(result.message ?? "Accès élève activé.");
    } catch {
      setError("Connexion impossible. Vérifiez votre réseau et réessayez.");
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f9fafb] px-4">
      <form onSubmit={submit} className="w-full max-w-[420px] rounded-lg border border-slate-200 bg-white p-8 card-shadow">
        <div className="mb-6 flex h-11 w-11 items-center justify-center rounded-lg bg-[#12307e] text-white"><GraduationCap /></div>
        <h1 className="font-display text-3xl">Activer un accès élève</h1>
        <p className="mt-2 text-sm text-slate-500">Connectez-vous comme tuteur, puis utilisez le code remis par l’école.</p>
        <input name="code" required placeholder="Code d’activation" className="mt-6 h-12 w-full rounded-lg border border-slate-200 px-3" />
        <input name="email" required type="email" placeholder="Adresse e-mail de l’élève" className="mt-3 h-12 w-full rounded-lg border border-slate-200 px-3" />
        <input name="password" required type="password" minLength={8} placeholder="Mot de passe" className="mt-3 h-12 w-full rounded-lg border border-slate-200 px-3" />
        <button className="mt-5 h-12 w-full rounded-lg bg-[#12307e] text-sm font-bold text-white">Activer l’accès</button>
        {message && <p role="status" className="mt-4 text-sm text-[#059669]">{message}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
      </form>
    </main>
  );
}
