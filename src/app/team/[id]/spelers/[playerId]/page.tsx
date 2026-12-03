"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";

type Profile = { id: number; name: string; strengths: string[]; developmentPoints: string[] };
const strengthPresets = ["Snelheid", "Passing", "Dribbelen", "Afwerken", "Inzicht", "Verdedigen", "Duelkracht", "Conditie", "Positiespel", "Coaching", "Eén-tegen-één", "Balcontrole"];
const developmentPresets = ["Eerste aanname", "Kijken vóór aannemen", "Linkerbeen", "Rechterbeen", "Terugverdedigen", "Vrijlopen", "Keuzes maken", "Communicatie", "Afwerken", "Omschakeling", "Samenspel", "Positie kiezen"];

function TagEditor({ title, tags, presets, onChange, tone }: { title: string; tags: string[]; presets: string[]; onChange: (tags: string[]) => void; tone: "green" | "amber" }) {
  const [custom, setCustom] = useState("");
  const active = tone === "green" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-800";
  function toggle(tag: string) { onChange(tags.includes(tag) ? tags.filter((item) => item !== tag) : [...tags, tag]); }
  function addCustom() { const value = custom.trim(); if (value && !tags.some((tag) => tag.toLowerCase() === value.toLowerCase())) onChange([...tags, value]); setCustom(""); }
  return <section className="app-card p-5">
    <h2 className="text-lg font-bold">{title}</h2><p className="mt-1 text-sm text-[var(--app-text-muted)]">Selecteer bestaande tags of voeg zelf een tag toe.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {presets.map((tag) => <button key={tag} type="button" onClick={() => toggle(tag)} className={`rounded-full border px-3 py-2 text-sm font-semibold ${tags.includes(tag) ? active : "border-[var(--app-border)] bg-white text-[var(--app-text-muted)]"}`}>{tags.includes(tag) ? "✓ " : "+ "}{tag}</button>)}
      {tags.filter((tag) => !presets.includes(tag)).map((tag) => <button key={tag} type="button" onClick={() => toggle(tag)} className={`rounded-full border px-3 py-2 text-sm font-semibold ${active}`}>✓ {tag} ×</button>)}
    </div>
    <div className="mt-4 flex gap-2"><input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} maxLength={40} placeholder="Eigen tag toevoegen..." className="app-input" /><button type="button" onClick={addCustom} disabled={!custom.trim()} aria-label="Eigen tag toevoegen" className="app-button app-button-primary shrink-0">＋</button></div>
  </section>;
}

export default function PlayerProfilePage({ params }: { params: Promise<{ id: string; playerId: string }> }) {
  const { id, playerId } = use(params);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [developmentPoints, setDevelopmentPoints] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let cancelled = false;
    fetch("/api/players?teamId=" + encodeURIComponent(id), { cache: "no-store" }).then(async (r) => {
      const data = await r.json(); if (!r.ok) throw new Error(data?.error ?? "Spelers konden niet worden geladen.");
      const found = data.find((p: Profile) => p.id === Number(playerId)); if (!found) throw new Error("Speler niet gevonden.");
      if (!cancelled) { setProfile(found); setStrengths(found.strengths ?? []); setDevelopmentPoints(found.developmentPoints ?? []); }
    }).catch((e: unknown) => { if (!cancelled) setMessage(e instanceof Error ? e.message : "Er ging iets mis."); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, playerId]);
  async function save() {
    if (!profile || saving) return; setSaving(true); setMessage("");
    try {
      const r = await fetch(`/api/players/${profile.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ strengths, developmentPoints }) });
      const data = await r.json(); if (!r.ok) throw new Error(data?.error ?? "Opslaan is mislukt.");
      setProfile(data); setMessage("Profiel opgeslagen.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Opslaan is mislukt."); } finally { setSaving(false); }
  }
  return <main className="app-page"><div className="app-container max-w-3xl"><Link href={`/team/${id}/spelers`} className="app-button app-button-secondary">← Terug naar spelers</Link>
    {loading ? <div className="app-card mt-6 p-5">Spelersprofiel laden...</div> : profile ? <>
      <header className="my-7"><p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Spelersprofiel</p><h1 className="mt-2 text-3xl font-bold">{profile.name}</h1><p className="mt-2 text-sm text-[var(--app-text-muted)]">Deze kenmerken kunnen worden meegenomen in wedstrijdadvies en wisselkeuzes.</p></header>
      <div className="space-y-4"><TagEditor title="Sterke punten" tags={strengths} presets={strengthPresets} onChange={setStrengths} tone="green" /><TagEditor title="Ontwikkelpunten" tags={developmentPoints} presets={developmentPresets} onChange={setDevelopmentPoints} tone="amber" /></div>
      <div className="mt-5 flex flex-wrap items-center gap-3"><button onClick={save} disabled={saving} className="app-button app-button-primary">{saving ? "Opslaan..." : "Profiel opslaan"}</button>{message && <p role="status" className="text-sm text-[var(--app-text-muted)]">{message}</p>}</div>
    </> : <p className="mt-6 text-sm text-red-600">{message || "Speler niet gevonden."}</p>}</div></main>;
}
