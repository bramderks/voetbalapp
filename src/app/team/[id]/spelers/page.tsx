"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";

type PlayerStats = {
  trainingPresent: number;
  trainingTotal: number;
  trainingPercentage: number;
  matchPresent: number;
  matchTotal: number;
  matchPercentage: number;
  goals: number;
  assists: number;
};
type Player = { id: number; name: string; strengths: string[]; developmentPoints: string[]; stats?: PlayerStats };

export default function SpelersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const teamId = Number(id);
  const [players, setPlayers] = useState<Player[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch(`/api/teamPlayers?teamId=${teamId}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Spelers konden niet worden geladen.");
    setPlayers(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/teamPlayers?teamId=${teamId}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error ?? "Spelers konden niet worden geladen.");
        if (!cancelled) setPlayers(Array.isArray(data) ? data : []);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Laden mislukt.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [teamId]);

  async function add() {
    if (!name.trim() || saving) return;
    setSaving(true); setError("");
    try {
      const response = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), teamId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error ?? "Speler toevoegen mislukt.");
      setName("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speler toevoegen mislukt.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(player: Player) {
    if (removingId !== null || !window.confirm(`Weet je zeker dat je ${player.name} wilt verwijderen? De gekoppelde registraties worden ook verwijderd.`)) return;
    setRemovingId(player.id); setError("");
    try {
      const response = await fetch("/api/players", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: player.id, teamId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error ?? "Verwijderen mislukt.");
      setPlayers((current) => current.filter((item) => item.id !== player.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verwijderen mislukt.");
    } finally {
      setRemovingId(null);
    }
  }

  return <main className="app-page">
    <div className="app-container max-w-5xl">
      <div className="mb-5 flex flex-wrap gap-2">
        <Link href={`/team/${teamId}`} className="app-button app-button-secondary">← Teamdashboard</Link>
        <Link href={`/team/${teamId}/statistieken`} className="app-button app-button-secondary">Teamstatistieken →</Link>
        <Link href={`/team/${teamId}/tactiek`} className="app-button app-button-secondary">Tactiekbord</Link>
      </div>
      <header className="mb-7">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Teambeheer</p>
        <h1 className="mt-2 text-3xl font-bold">Spelers</h1>
        <p className="mt-2 text-sm text-[var(--app-text-muted)]">Per speler zie je hier de belangrijkste cijfers. Open het spelersdossier voor tags, historie en de ontwikkelcurve.</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <section className="app-card mb-5 p-5">
        <h2 className="font-bold">Speler toevoegen</h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input className="app-input" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void add(); }} placeholder="Naam speler" maxLength={80} />
          <button type="button" onClick={add} disabled={saving || !name.trim()} className="app-button app-button-primary shrink-0">{saving ? "Toevoegen..." : "＋ Speler toevoegen"}</button>
        </div>
      </section>

      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Spelersoverzicht</h2>
        <span className="rounded-full bg-[var(--app-green-light)] px-3 py-1 text-xs font-bold text-[var(--app-green-dark)]">{players.length} spelers</span>
      </div>

      {loading ? <div className="app-card p-5 text-sm text-[var(--app-text-muted)]">Spelers laden...</div>
        : players.length === 0 ? <div className="app-card p-6 text-center text-sm text-[var(--app-text-muted)]">Er zijn nog geen spelers toegevoegd. Voeg hierboven de eerste speler toe.</div>
        : <div className="grid gap-3 md:grid-cols-2">{players.map((player) => {
          const stats = player.stats;
          return <article key={player.id} className="app-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold">{player.name}</h3>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">{player.strengths?.length ?? 0} sterke punten · {player.developmentPoints?.length ?? 0} ontwikkelpunten</p>
              </div>
              <button type="button" onClick={() => void remove(player)} disabled={removingId !== null} className="shrink-0 text-xs font-semibold text-red-600 disabled:opacity-50">{removingId === player.id ? "Verwijderen..." : "Verwijderen"}</button>
            </div>

            {stats && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Training", `${stats.trainingPercentage}%`, `${stats.trainingPresent}/${stats.trainingTotal}`],
                ["Wedstrijden", `${stats.matchPercentage}%`, `${stats.matchPresent}/${stats.matchTotal}`],
                ["Goals", String(stats.goals), "Totaal"],
                ["Assists", String(stats.assists), "Totaal"],
              ].map(([label, value, sub]) => <div key={label} className="rounded-xl bg-[var(--app-background)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--app-text-muted)]">{label}</p>
                <p className="mt-1 text-xl font-extrabold text-[var(--app-green)]">{value}</p>
                <p className="text-[10px] text-[var(--app-text-muted)]">{sub}</p>
              </div>)}
            </div>}

            <div className="mt-4 flex flex-wrap gap-1">
              {(player.strengths ?? []).slice(0, 5).map((tag) => <span key={tag} className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-800">{tag}</span>)}
              {(player.developmentPoints ?? []).slice(0, 5).map((tag) => <span key={tag} className="rounded-full bg-amber-50 px-2 py-1 text-[10px] text-amber-800">{tag}</span>)}
            </div>
            <Link href={`/team/${teamId}/spelers/${player.id}`} className="app-button app-button-secondary mt-4 w-full">Volledig spelersdossier openen →</Link>
          </article>;
        })}</div>}
    </div>
  </main>;
}
