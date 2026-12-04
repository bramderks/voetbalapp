"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

type Team = { id: number; name: string; season: string | null };

export default function TeamSelectPage() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [selected, setSelected] = useState<Team | null>(null);
  const [pin, setPin] = useState("");
  const [setupSecret, setSetupSecret] = useState("");
  const [setupMode, setSetupMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    let cancelled = false;
    fetch("/api/teams", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result?.error ?? "Teams konden niet worden geladen.");
        if (!cancelled) {
          const list = Array.isArray(result) ? result : [];
          setTeams(list);
          const requested = Number(searchParams.get("teamId"));
          if (requested > 0) setSelected(list.find((team: Team) => team.id === requested) ?? null);
        }
      })
      .catch((err: unknown) => { if (!cancelled) setError(err instanceof Error ? err.message : "Er ging iets mis."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [searchParams]);

  async function enterTeam() {
    if (!selected || !/^\d{6}$/.test(pin) || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(setupMode ? "/api/team-access/setup" : "/api/team-access", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(setupMode ? { teamId: selected.id, pin, setupSecret } : { teamId: selected.id, pin }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409 && !setupMode) setSetupMode(true);
        throw new Error(result?.error ?? "Toegang geweigerd.");
      }
      if (setupMode) {
        setSetupMode(false);
        setSetupSecret("");
        setError("Pincode ingesteld. Voer de nieuwe pincode nogmaals in om het team te openen.");
        return;
      }
      window.localStorage.setItem("voetbalapp-team-id", String(selected.id));
      window.localStorage.setItem("voetbalapp-team-name", selected.name);
      router.push(`/team/${selected.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inloggen is niet gelukt.");
    } finally { setBusy(false); }
  }

  return (
    <main className="app-page">
      <div className="app-container">
        <section className="mx-auto max-w-xl py-10 sm:py-16">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-[#e9f7ee] text-4xl">⚽</div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#16803c]">Welkom bij de</p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-tight text-[#17211b]">Voetbalapp</h1>
            <p className="mt-3 text-base text-[#647067]">Kies je team en voer de team-pincode in.</p>
          </div>

          {loading && <div className="rounded-2xl border border-[#e1e7e2] bg-white p-6 text-center text-sm text-[#647067]">Teams laden...</div>}
          {error && <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
          {!loading && !error && teams.length === 0 && <div className="rounded-2xl border border-[#e1e7e2] bg-white p-6 text-center text-sm text-[#647067]">Er zijn nog geen teams aangemaakt.</div>}

          {!selected ? <div className="grid gap-3">
            {teams.map((team) => (
              <button key={team.id} type="button" onClick={() => { setSelected(team); setPin(""); setError(""); setSetupMode(false); }}
                className="group flex w-full items-center gap-4 rounded-2xl border border-[#e1e7e2] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#16803c] hover:shadow-md">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#e9f7ee] text-2xl">🛡️</span>
                <span className="min-w-0 flex-1"><span className="block text-lg font-bold text-[#17211b]">{team.name}</span><span className="mt-1 block text-sm text-[#647067]">{team.season ? `Seizoen ${team.season}` : "Teamomgeving"}</span></span>
                <span aria-hidden="true" className="text-2xl font-semibold text-[#16803c] transition group-hover:translate-x-1">›</span>
              </button>
            ))}
          </div> : <section className="rounded-2xl border border-[#e1e7e2] bg-white p-6 shadow-sm">
            <button type="button" onClick={() => { setSelected(null); setPin(""); setError(""); setSetupMode(false); }} className="mb-4 text-sm font-semibold text-[#16803c]">← Ander team kiezen</button>
            <h2 className="text-xl font-bold text-[#17211b]">{selected.name}</h2>
            <p className="mt-1 text-sm text-[#647067]">{setupMode ? "Eenmalige eerste instelling van de team-pincode." : "Voer de 6-cijferige team-pincode in."}</p>
            <label className="mt-5 block text-sm font-semibold text-[#17211b]">Team-pincode
              <input autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} onKeyDown={(event) => { if (event.key === "Enter") void enterTeam(); }} className="mt-2 w-full rounded-xl border border-[#d7e0d9] bg-white px-4 py-3 text-center text-2xl tracking-[0.5em] text-[#17211b] outline-none focus:border-[#16803c] focus:ring-2 focus:ring-[#16803c]/15" placeholder="••••••" />
            </label>
            {setupMode && <label className="mt-4 block text-sm font-semibold text-[#17211b]">Eenmalige instelcode
              <input type="password" autoComplete="off" value={setupSecret} onChange={(event) => setSetupSecret(event.target.value)} className="app-input mt-2" placeholder="Instelcode" />
            </label>}
            <button type="button" onClick={() => void enterTeam()} disabled={busy || pin.length !== 6 || (setupMode && !setupSecret)} className="mt-5 w-full rounded-xl bg-[#16803c] px-4 py-3 font-bold text-white transition hover:bg-[#116b31] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Even geduld..." : setupMode ? "Pincode instellen" : "Team openen"}</button>
          </section>}
          <p className="mt-6 text-center text-xs text-[#879188]">Geen persoonlijk account nodig · Elk team heeft een eigen beveiligde toegang</p>
        </section>
      </div>
    </main>
  );
}
