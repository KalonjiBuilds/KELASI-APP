"use client";

import { useState } from "react";

type Announcement = {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  createdAt: string;
};

export default function AnnouncementManager({ initialAnnouncements }: { initialAnnouncements: Announcement[] }) {
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialAnnouncements);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/ecole/announcements");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Impossible de charger les annonces.");
      setAnnouncements(result.announcements);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impossible de charger les annonces.");
    } finally {
      setLoading(false);
    }
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/announcements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "CREATE", title, body }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Création de l’annonce impossible.");
      setTitle("");
      setBody("");
      setMessage("Brouillon enregistré. Publiez-le pour le rendre visible aux familles.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création de l’annonce impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function changePublication(announcement: Announcement) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/ecole/announcements", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: announcement.publishedAt ? "UNPUBLISH" : "PUBLISH",
          announcementId: announcement.id,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Modification de publication impossible.");
      setMessage(announcement.publishedAt ? "Annonce retirée de l’espace Famille." : "Annonce publiée dans l’espace Famille.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Modification de publication impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <form onSubmit={create} className="h-fit rounded-lg border border-slate-200 bg-white p-5 card-shadow">
        <h2 className="font-display text-xl">Nouvelle annonce</h2>
        <p className="mt-1 text-sm text-slate-500">Enregistrez d’abord un brouillon, puis publiez-le pour les familles.</p>
        <label className="mt-5 block text-xs font-semibold text-slate-600">Titre
          <input value={title} onChange={(event) => setTitle(event.target.value)} minLength={3} maxLength={160} required className="mt-2 h-11 w-full rounded-lg border border-slate-200 px-3 text-sm" />
        </label>
        <label className="mt-4 block text-xs font-semibold text-slate-600">Message
          <textarea value={body} onChange={(event) => setBody(event.target.value)} minLength={3} maxLength={5000} required rows={6} className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        </label>
        {error && <div role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"><p>{error}</p><button type="button" onClick={() => void load()} className="mt-2 font-semibold underline">Réessayer</button></div>}
        {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
        <button disabled={saving} className="mt-5 w-full rounded-lg bg-[var(--brand-primary)] px-4 py-3 text-sm font-semibold text-[var(--brand-on-primary)] disabled:opacity-50">{saving ? "Enregistrement…" : "Enregistrer le brouillon"}</button>
      </form>

      <section className="rounded-lg border border-slate-200 bg-white p-5 card-shadow">
        <div className="flex items-center justify-between gap-3">
          <div><h2 className="font-display text-xl">Annonces de l’école</h2><p className="mt-1 text-sm text-slate-500">Les brouillons ne sont visibles que par la direction.</p></div>
          <button type="button" onClick={() => void load()} disabled={loading} className="text-xs font-semibold text-[var(--brand-primary)]">Actualiser</button>
        </div>
        {loading ? <p className="py-10 text-center text-sm text-slate-500">Chargement…</p>
          : !announcements.length ? <p className="py-10 text-center text-sm text-slate-500">Aucune annonce. Créez un premier brouillon.</p>
            : <div className="mt-5 space-y-3">
              {announcements.map((announcement) => (
                <article key={announcement.id} className="rounded-lg border border-slate-100 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-800">{announcement.title}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${announcement.publishedAt ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{announcement.publishedAt ? "Publiée" : "Brouillon"}</span></div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{announcement.body}</p>
                      <p className="mt-3 text-xs text-slate-400">{announcement.publishedAt ? `Publiée le ${new Date(announcement.publishedAt).toLocaleDateString("fr-FR")}` : `Créée le ${new Date(announcement.createdAt).toLocaleDateString("fr-FR")}`}</p>
                    </div>
                    <button type="button" disabled={saving} onClick={() => void changePublication(announcement)} className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-[var(--brand-primary)] disabled:opacity-50">
                      {announcement.publishedAt ? "Dépublier" : "Publier"}
                    </button>
                  </div>
                </article>
              ))}
            </div>}
      </section>
    </section>
  );
}
