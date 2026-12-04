"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type TimelineItem = {
  id: number;
  date: string;
  type: "TRAINING" | "MATCH";
  opponent: string | null;
  attendance: boolean | null;
  goals: number | null;
  assists: number | null;
};
type Profile = {
  id: number;
  name: string;
  teamId: number;
  strengths: string[];
  developmentPoints: string[];
  preferredPosition: string | null;
  preferredPosition2: string | null;
  isStarPlayer: boolean;
  skillRating: number;
  minMatchMinutes: number | null;
  maxMatchMinutes: number | null;
  stats: {
    trainingTotal: number;
    trainingPresent: number;
    trainingPercentage: number;
    matchesTotal: number;
    matchesPresent: number;
    matchPercentage: number;
    goals: number;
    assists: number;
  };
  timeline: TimelineItem[];
};

const strengthPresets = ["Snelheid", "Passing", "Dribbelen", "Afwerken", "Inzicht", "Verdedigen", "Duelkracht", "Conditie", "Positiespel", "Coaching", "Eén-tegen-één", "Balcontrole"];
const developmentPresets = ["Eerste aanname", "Kijken vóór aannemen", "Linkerbeen", "Rechterbeen", "Terugverdedigen", "Vrijlopen", "Keuzes maken", "Communicatie", "Afwerken", "Omschakeling", "Samenspel", "Positie kiezen"];

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" });
}

function TagEditor({ title, description, tags, presets, onChange, tone }: {
  title: string; description: string; tags: string[]; presets: string[];
  onChange: (tags: string[]) => void; tone: "green" | "amber";
}) {
  const [custom, setCustom] = useState("");
  const active = tone === "green" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-800";
  function toggle(tag: string) {
    onChange(tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag].slice(0, 30));
  }
  function addCustom() {
    const value = custom.trim();
    if (value && value.length <= 40 && !tags.some((tag) => tag.toLowerCase() === value.toLowerCase()) && tags.length < 30) onChange([...tags, value]);
    setCustom("");
  }
  return <section className="app-card p-5">
    <h2 className="text-lg font-bold">{title}</h2>
    <p className="mt-1 text-sm text-[var(--app-text-muted)]">{description}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {presets.map((tag) => <button key={tag} type="button" onClick={() => toggle(tag)} className={`rounded-full border px-3 py-2 text-sm font-semibold ${tags.includes(tag) ? active : "border-[var(--app-border)] bg-white text-[var(--app-text-muted)]"}`}>{tags.includes(tag) ? "✓ " : "+ "}{tag}</button>)}
      {tags.filter((tag) => !presets.includes(tag)).map((tag) => <button key={tag} type="button" onClick={() => toggle(tag)} className={`rounded-full border px-3 py-2 text-sm font-semibold ${active}`}>✓ {tag} ×</button>)}
    </div>
    <div className="mt-4 flex gap-2">
      <input value={custom} onChange={(event) => setCustom(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addCustom(); } }} maxLength={40} placeholder="Eigen tag toevoegen..." className="app-input" />
      <button type="button" onClick={addCustom} disabled={!custom.trim() || tags.length >= 30} aria-label="Eigen tag toevoegen" className="app-button app-button-primary shrink-0">＋</button>
    </div>
    <p className="mt-2 text-xs text-[var(--app-text-muted)]">{tags.length}/30 tags</p>
  </section>;
}

export default function PlayerProfilePage({ params }: { params: Promise<{ id: string; playerId: string }> }) {
  const { id, playerId } = use(params);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [developmentPoints, setDevelopmentPoints] = useState<string[]>([]);
  const [preferredPosition, setPreferredPosition] = useState("");
  const [preferredPosition2, setPreferredPosition2] = useState("");
  const [isStarPlayer, setIsStarPlayer] = useState(false);
  const [skillRating, setSkillRating] = useState(3);
  const [minMatchMinutes, setMinMatchMinutes] = useState("");
  const [maxMatchMinutes, setMaxMatchMinutes] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/players/${encodeURIComponent(playerId)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error ?? "Spelersprofiel kon niet worden geladen.");
        if (String(data.teamId) !== id) throw new Error("Deze speler hoort niet bij dit team.");
        if (!cancelled) {
          setProfile(data as Profile);
          setStrengths(data.strengths ?? []);
          setDevelopmentPoints(data.developmentPoints ?? []);
          setPreferredPosition(data.preferredPosition ?? "");
          setPreferredPosition2(data.preferredPosition2 ?? "");
          setIsStarPlayer(Boolean(data.isStarPlayer));
          setSkillRating(data.skillRating ?? 3);
          setMinMatchMinutes(data.minMatchMinutes == null ? "" : String(data.minMatchMinutes));
          setMaxMatchMinutes(data.maxMatchMinutes == null ? "" : String(data.maxMatchMinutes));
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Spelersprofiel kon niet worden geladen.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [id, playerId]);

  async function save() {
    if (!profile || saving) return;
    setSaving(true); setMessage(""); setError("");
    try {
      const response = await fetch(`/api/players/${profile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strengths, developmentPoints, preferredPosition: preferredPosition || null, preferredPosition2: preferredPosition2 || null, isStarPlayer, skillRating, minMatchMinutes: minMatchMinutes === "" ? null : Number(minMatchMinutes), maxMatchMinutes: maxMatchMinutes === "" ? null : Number(maxMatchMinutes) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error ?? "Opslaan is mislukt.");
      setProfile((current) => current ? { ...current, strengths: data.strengths, developmentPoints: data.developmentPoints, preferredPosition: data.preferredPosition, preferredPosition2: data.preferredPosition2, isStarPlayer: data.isStarPlayer, skillRating: data.skillRating, minMatchMinutes: data.minMatchMinutes, maxMatchMinutes: data.maxMatchMinutes } : current);
      setMessage("Profiel en tags opgeslagen.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Opslaan is mislukt.");
    } finally {
      setSaving(false);
    }
  }

  const matchTimeline = useMemo(() => profile?.timeline.filter((item) => item.type === "MATCH") ?? [], [profile]);
  const maxContribution = Math.max(1, ...matchTimeline.map((item) => (item.goals ?? 0) + (item.assists ?? 0)));

  return <main className="app-page">
    <div className="app-container max-w-5xl">
      <div className="flex flex-wrap gap-2">
        <Link href={`/team/${id}`} className="app-button app-button-secondary">← Teamdashboard</Link>
        <Link href={`/team/${id}/spelers`} className="app-button app-button-secondary">Alle spelers</Link>
        <Link href={`/team/${id}/statistieken`} className="app-button app-button-secondary">Teamstatistieken →</Link>
      </div>
      {loading ? <div className="app-card mt-6 p-6 text-sm text-[var(--app-text-muted)]">Spelersprofiel laden...</div> : error && !profile ? <div role="alert" className="app-card mt-6 p-6 text-sm text-red-700">{error}</div> : profile ? <>
        <header className="my-7">
          <p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Spelersdossier</p>
          <h1 className="mt-2 text-3xl font-bold">{profile.name}</h1>
          <p className="mt-2 text-sm text-[var(--app-text-muted)]">Statistieken, aanwezigheid, sterke punten en persoonlijke ontwikkeldoelen op één plek.</p>
        </header>

        {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="mb-4 rounded-xl bg-[var(--app-green-light)] p-3 text-sm text-[var(--app-green-dark)]">{message}</p>}

        <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            ["Trainingen", `${profile.stats.trainingPresent}/${profile.stats.trainingTotal}`, `${profile.stats.trainingPercentage}% aanwezig`],
            ["Wedstrijden", `${profile.stats.matchesPresent}/${profile.stats.matchesTotal}`, `${profile.stats.matchPercentage}% aanwezig`],
            ["Doelpunten", String(profile.stats.goals), "Geregistreerd"],
            ["Assists", String(profile.stats.assists), "Geregistreerd"],
            ["Bijdragen", String(profile.stats.goals + profile.stats.assists), "Goals + assists"],
          ].map(([label, value, sub]) => <article key={label} className="app-card p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--app-text-muted)]">{label}</p>
            <p className="mt-2 text-2xl font-extrabold text-[var(--app-green)]">{value}</p>
            <p className="mt-1 text-xs text-[var(--app-text-muted)]">{sub}</p>
          </article>)}
        </section>

        <section className="app-card mb-5 p-5">
          <h2 className="text-lg font-bold">Ontwikkelcurve wedstrijdbijdrage</h2>
          <p className="mt-1 text-sm text-[var(--app-text-muted)]">Per afgesloten wedstrijd: doelpunten en assists samen. Dit geeft een prestatieverloop, geen automatische beoordeling van voetbalkwaliteit.</p>
          {matchTimeline.length === 0 ? <p className="mt-4 rounded-xl bg-[var(--app-background)] p-4 text-sm text-[var(--app-text-muted)]">Er zijn nog geen afgesloten wedstrijden om een verloop te tonen.</p> : <>
            <div className="mt-5 flex h-40 items-end gap-2 overflow-x-auto border-b border-[var(--app-border)] pb-2">
              {matchTimeline.map((item) => {
                const total = (item.goals ?? 0) + (item.assists ?? 0);
                return <div key={item.id} className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-1" title={`${formatDate(item.date)}: ${item.goals ?? 0} goals, ${item.assists ?? 0} assists`}>
                  <span className="text-xs font-bold">{total}</span>
                  <div className="w-full max-w-12 rounded-t-md bg-[var(--app-green)]" style={{ height: `${Math.max(6, total / maxContribution * 100)}%` }} />
                  <span className="text-[10px] text-[var(--app-text-muted)]">{formatDate(item.date).split(" ")[0]}</span>
                </div>;
              })}
            </div>
            <p className="mt-3 text-xs text-[var(--app-text-muted)]">Elke balk is één wedstrijd; de cijfers erboven zijn goals + assists.</p>
          </>}
        </section>

        <section className="mb-5 app-card p-5">
          <h2 className="text-lg font-bold">Aanwezigheid en wedstrijdhistorie</h2>
          <div className="mt-4 divide-y divide-[var(--app-border)]">
            {profile.timeline.length === 0 ? <p className="py-3 text-sm text-[var(--app-text-muted)]">Nog geen afgesloten trainingen of wedstrijden.</p> : [...profile.timeline].reverse().map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div><p className="font-semibold capitalize">{formatDate(item.date)} · {item.type === "TRAINING" ? "Training" : `Wedstrijd ${item.opponent ? `tegen ${item.opponent}` : ""}`}</p><p className="mt-1 text-xs text-[var(--app-text-muted)]">{item.attendance === true ? "Aanwezig" : item.attendance === false ? "Afwezig" : "Aanwezigheid niet geregistreerd"}</p></div>
              {item.type === "MATCH" && <span className="rounded-lg bg-[var(--app-green-light)] px-3 py-2 text-sm font-bold text-[var(--app-green-dark)]">{item.goals ?? 0} goals · {item.assists ?? 0} assists</span>}
            </div>)}
          </div>
        </section>

        <section className="app-card mb-5 p-5">
          <h2 className="text-lg font-bold">Voorkeursposities</h2>
          <p className="mt-1 text-sm text-[var(--app-text-muted)]">Leg maximaal twee posities vast. De eerste is de primaire voorkeur; beide worden meegenomen in de opstelling en het AI-advies.</p>
          <label className="mt-4 block text-sm font-semibold">Eerste voorkeur<select className="app-input mt-2" value={preferredPosition} onChange={event=>{const value=event.target.value;setPreferredPosition(value);if(value && value===preferredPosition2)setPreferredPosition2("");}}>
            <option value="">Geen voorkeur ingesteld</option><option value="KEEPER">Keeper</option><option value="VERDEDIGER">Verdediger</option><option value="MIDDENVELDER">Middenvelder</option><option value="AANVALLER">Aanvaller</option>
          </select></label>
          <label className="mt-4 block text-sm font-semibold">Tweede voorkeur<select className="app-input mt-2" value={preferredPosition2} onChange={event=>setPreferredPosition2(event.target.value===preferredPosition?"":event.target.value)}>
            <option value="">Geen tweede voorkeur</option><option value="KEEPER" disabled={preferredPosition==="KEEPER"}>Keeper</option><option value="VERDEDIGER" disabled={preferredPosition==="VERDEDIGER"}>Verdediger</option><option value="MIDDENVELDER" disabled={preferredPosition==="MIDDENVELDER"}>Middenvelder</option><option value="AANVALLER" disabled={preferredPosition==="AANVALLER"}>Aanvaller</option>
          </select></label>
        </section>
        <section className="app-card mb-5 p-5">
          <h2 className="text-lg font-bold">Wedstrijdclassificatie</h2>
          <p className="mt-1 text-sm text-[var(--app-text-muted)]">De score bepaalt mede hoe sterk de AI deze speler inschat bij het samenstellen van de sterkste opstelling. Dit is een trainerinschatting, geen automatische beoordeling.</p>
          <label className="mt-4 block text-sm font-semibold">Sterkte (1 t/m 5 sterren)
            <select className="app-input mt-2" value={skillRating} onChange={event => setSkillRating(Number(event.target.value))}>
              {[1,2,3,4,5].map(value => <option key={value} value={value}>{value} {value === 1 ? "ster" : "sterren"}</option>)}
            </select>
          </label>
          <label className="mt-4 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={isStarPlayer} onChange={event => setIsStarPlayer(event.target.checked)} /> Sterspeler</label>
          <p className="mt-1 text-xs text-[var(--app-text-muted)]">Sterspelers krijgen een hogere basisprioriteit en worden minder vaak gewisseld. Bij meer dan twee sterspelers houdt de AI minimaal één sterspeler op het veld.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Minimale speeltijd (minuten)<input className="app-input mt-2" type="number" min="0" max="120" value={minMatchMinutes} onChange={event => setMinMatchMinutes(event.target.value)} placeholder="Geen minimum" /></label>
            <label className="text-sm font-semibold">Maximale speeltijd (minuten)<input className="app-input mt-2" type="number" min="1" max="120" value={maxMatchMinutes} onChange={event => setMaxMatchMinutes(event.target.value)} placeholder="Geen maximum" /></label>
          </div>
        </section>
        <div className="space-y-4">
          <TagEditor title="Sterke punten" description="Wat gaat deze speler al goed af? Gebruik de tags als profielkenmerken voor training en wedstrijdadvies." tags={strengths} presets={strengthPresets} onChange={setStrengths} tone="green" />
          <TagEditor title="Ontwikkelpunten" description="Welke onderdelen wil je gericht trainen? Voeg ook eigen ontwikkeldoelen toe." tags={developmentPoints} presets={developmentPresets} onChange={setDevelopmentPoints} tone="amber" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button onClick={save} disabled={saving} className="app-button app-button-primary">{saving ? "Opslaan..." : "Profiel opslaan"}</button>
          <p className="text-xs text-[var(--app-text-muted)]">Voorkeurspositie, sterkte, sterspeler-status, speeltijdgrenzen en ontwikkelpunten worden samen opgeslagen.</p>
        </div>
      </> : null}
    </div>
  </main>;
}
