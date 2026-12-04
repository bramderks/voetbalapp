"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import TrainingTacticsBoard from "@/components/TrainingTacticsBoard";

type Player = { id: number; name: string; teamId: number };
type Activity = { id: number; date: string; startTime: string; endTime: string; opponent?: string | null; teamId: number };

function dateLabel(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });
}

export default function TeamTacticsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const teamId = Number(id);
  const [players, setPlayers] = useState<Player[]>([]);
  const [trainings, setTrainings] = useState<Activity[]>([]);
  const [matches, setMatches] = useState<Activity[]>([]);
  const [kind, setKind] = useState<"TRAINING" | "MATCH">("TRAINING");
  const [activityId, setActivityId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const responses = await Promise.all([
          fetch(`/api/teamPlayers?teamId=${teamId}`, { cache: "no-store" }),
          fetch(`/api/training?teamId=${teamId}`, { cache: "no-store" }),
          fetch(`/api/match?teamId=${teamId}`, { cache: "no-store" }),
        ]);
        const data = await Promise.all(responses.map((response) => response.json()));
        const failed = responses.findIndex((response) => !response.ok);
        if (failed >= 0) throw new Error(data[failed]?.error ?? "Tactiekgegevens konden niet worden geladen.");
        if (cancelled) return;
        setPlayers(data[0]);
        setTrainings(data[1]);
        setMatches(data[2]);
        const preferred = data[1][0] ?? data[2][0];
        if (preferred) {
          setKind(data[1].length ? "TRAINING" : "MATCH");
          setActivityId(String(preferred.id));
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Tactiekgegevens konden niet worden geladen.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (!Number.isInteger(teamId) || teamId <= 0) {
      setError("Ongeldig team.");
      setLoading(false);
    } else void load();
    return () => { cancelled = true; };
  }, [teamId]);

  const options = useMemo(() => kind === "TRAINING" ? trainings : matches, [kind, trainings, matches]);
  function changeKind(value: "TRAINING" | "MATCH") {
    setKind(value);
    const next = value === "TRAINING" ? trainings : matches;
    setActivityId(next[0] ? String(next[0].id) : "");
  }
  const selected = options.find((item) => String(item.id) === activityId);

  return <main className="app-page">
    <div className="app-container max-w-5xl">
      <div className="mb-5 flex flex-wrap gap-2">
        <Link href={`/team/${teamId}`} className="app-button app-button-secondary">← Teamdashboard</Link>
        <Link href={`/team/${teamId}/spelers`} className="app-button app-button-secondary">Spelers</Link>
      </div>
      <header className="mb-7">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Teambeheer</p>
        <h1 className="mt-2 text-3xl font-bold">Tactiekbord</h1>
        <p className="mt-2 text-sm text-[var(--app-text-muted)]">Stel de opstelling in door spelers naar het veld, de bank of de overige spelers te slepen. De opstelling wordt bewaard bij de gekozen activiteit.</p>
      </header>

      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {loading ? <div className="app-card p-5 text-sm text-[var(--app-text-muted)]">Teamgegevens laden...</div> : <>
        <section className="app-card grid gap-4 p-5 sm:grid-cols-2">
          <label className="block text-sm font-bold">Type activiteit
            <select className="app-input mt-2" value={kind} onChange={(event) => changeKind(event.target.value as "TRAINING" | "MATCH")}>
              <option value="TRAINING">Training</option>
              <option value="MATCH">Wedstrijd</option>
            </select>
          </label>
          <label className="block text-sm font-bold">Opslag voor
            <select className="app-input mt-2" value={activityId} onChange={(event) => setActivityId(event.target.value)}>
              <option value="">Selecteer activiteit</option>
              {options.map((item) => <option key={item.id} value={item.id}>{dateLabel(item.date)} · {kind === "MATCH" ? item.opponent ?? "Wedstrijd" : "Training"}</option>)}
            </select>
          </label>
        </section>
        {players.length === 0 ? <div className="app-card mt-5 p-5 text-sm text-[var(--app-text-muted)]">Voeg eerst spelers toe aan dit team om het tactiekbord te gebruiken.</div>
          : selected ? <TrainingTacticsBoard key={`${kind}-${selected.id}`} activityId={selected.id} activityType={kind} players={players} />
          : <div className="app-card mt-5 p-5 text-sm text-[var(--app-text-muted)]">Er is nog geen {kind === "MATCH" ? "wedstrijd" : "training"} beschikbaar. Maak eerst een activiteit aan.</div>}
      </>}
    </div>
  </main>;
}
