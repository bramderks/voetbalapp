"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import TrainingTacticsBoard from "@/components/TrainingTacticsBoard";
import { buildFairMatchSchedule } from "@/lib/match-schedule";

type Player = { id: number; name: string; strengths: string[]; developmentPoints: string[]; preferredPosition?: string | null; preferredPosition2?: string | null; isStarPlayer?: boolean; skillRating?: number; minMatchMinutes?: number | null; maxMatchMinutes?: number | null };
type Match = { id: number; date: string; startTime: string; endTime: string; opponent: string | null; teamId: number; locked?: boolean };
type Pair = { incoming: number; outgoing: number };
type Settings = {
  halves: number; minutesPerHalf: number; onField: number; intervalMinutes: number;
  priority: "balanced" | "strongest" | "development"; rotateKeeper: boolean; keeperRotationMinutes: number;
  keeperIds: number[]; minMinutes: number; maxMinutes: number; fixedPairs: Pair[]; absentIds: number[];
};
type Slot = { minute: number; outgoing: number[]; incoming: number[]; onField: number[]; keeperId: number | null };
const initialSettings: Settings = { halves: 2, minutesPerHalf: 20, onField: 6, intervalMinutes: 5, priority: "balanced", rotateKeeper: false, keeperRotationMinutes: 10, keeperIds: [], minMinutes: 10, maxMinutes: 40, fixedPairs: [], absentIds: [] };

function skillScore(player: Player, priority: Settings["priority"]) {
  const strong = player.strengths?.length ?? 0, development = player.developmentPoints?.length ?? 0;
  const starBonus = player.isStarPlayer ? (priority === "strongest" ? 10000 : 1000) : 0;
  const rating = (player.skillRating ?? 3) * 100;
  if (priority === "strongest") return starBonus + rating + strong * 5 - development;
  if (priority === "development") return starBonus + development * 5 - strong + rating * 0.1;
  return starBonus + rating;
}
function buildSchedule(players: Player[], starters: number[], settings: Settings): Slot[] {
  const total = settings.halves * settings.minutesPerHalf;
  const interval = Math.max(1, settings.intervalMinutes);
  const count = Math.min(settings.onField, players.length);
  const selected = new Set(players.map(p => p.id));
  const fixedKeeperId = !settings.rotateKeeper ? (settings.keeperIds[0] ?? null) : null;
  const starting = starters.filter(id => selected.has(id)).slice(0, count);
  if (fixedKeeperId && selected.has(fixedKeeperId) && !starting.includes(fixedKeeperId)) starting[count - 1] = fixedKeeperId;
  const minutes = new Map(players.map(p => [p.id, 0]));
  const result: Slot[] = [];
  let previous = starting;
  for (let minute = 0; minute < total; minute += interval) {
    if (minute > 0) {
      const eligible = players.filter(p => p.id !== fixedKeeperId && (minutes.get(p.id) ?? 0) < (p.maxMatchMinutes ?? settings.maxMinutes));
      const fieldCount = fixedKeeperId ? count - 1 : count;
      const remaining = eligible.length >= fieldCount ? eligible : [...eligible, ...players.filter(p => p.id !== fixedKeeperId && previous.includes(p.id) && !eligible.some(e => e.id === p.id))];
      const ordered = [...remaining].sort((a, b) => {
        const am = minutes.get(a.id) ?? 0, bm = minutes.get(b.id) ?? 0;
        const minA = am < (a.minMatchMinutes ?? settings.minMinutes) ? 10000 : 0, minB = bm < (b.minMatchMinutes ?? settings.minMinutes) ? 10000 : 0;
        const strengthDiff = skillScore(b, settings.priority) - skillScore(a, settings.priority);
        return minB - minA || strengthDiff || am - bm || a.name.localeCompare(b.name);
      });
      let chosen = ordered.slice(0, fieldCount);
      const stars = players.filter(p => p.isStarPlayer && p.id !== fixedKeeperId);
      if (stars.length > 2 && fieldCount > 0 && !chosen.some(p => p.isStarPlayer)) {
        const star = [...stars].sort((a,b) => skillScore(b, settings.priority)-skillScore(a, settings.priority))[0];
        chosen = [...chosen.slice(0, Math.max(0, fieldCount - 1)), star];
      }
      let next = chosen.map(p => p.id);
      if (fixedKeeperId && selected.has(fixedKeeperId)) next = [fixedKeeperId, ...next];
      for (const pair of settings.fixedPairs.filter(pair => pair.outgoing !== fixedKeeperId && pair.incoming !== fixedKeeperId)) {
        if (previous.includes(pair.outgoing) && !next.includes(pair.incoming)) {
          const outgoingIndex = next.indexOf(pair.outgoing);
          const replacementIndex = outgoingIndex >= 0 ? outgoingIndex : next.findIndex(id => !previous.includes(id));
          if (replacementIndex >= 0) next[replacementIndex] = pair.incoming;
        }
      }
      if (settings.rotateKeeper && settings.keeperIds.length > 1) {
        const keeperIndex = Math.floor(minute / Math.max(1, settings.keeperRotationMinutes)) % settings.keeperIds.length;
        const nextKeeper = settings.keeperIds[keeperIndex];
        if (next.includes(nextKeeper)) {
          const previousKeeper = settings.keeperIds[(keeperIndex + settings.keeperIds.length - 1) % settings.keeperIds.length];
          if (next.includes(previousKeeper) && previous.includes(previousKeeper)) next = next.map(id => id === previousKeeper ? nextKeeper : id);
        } else if (nextKeeper && selected.has(nextKeeper)) {
          const replace = next.findIndex(id => id !== nextKeeper && id !== settings.keeperIds[(keeperIndex + settings.keeperIds.length - 1) % settings.keeperIds.length]);
          if (replace >= 0) next[replace] = nextKeeper;
        }
      }
      const outgoing = previous.filter(id => !next.includes(id));
      const incoming = next.filter(id => !previous.includes(id));
      const keeperIndex = settings.rotateKeeper && settings.keeperIds.length ? Math.floor(minute / Math.max(1, settings.keeperRotationMinutes)) % settings.keeperIds.length : 0;
      const keeperId = settings.rotateKeeper ? (settings.keeperIds[keeperIndex] ?? null) : fixedKeeperId;
      result.push({ minute, outgoing, incoming, onField: next, keeperId });
      previous = next;
    } else {
      const keeperId = settings.keeperIds[0] ?? null;
      result.push({ minute: 0, outgoing: [], incoming: [], onField: previous, keeperId });
    }
    const duration = Math.min(interval, total - minute);
    for (const id of previous) minutes.set(id, (minutes.get(id) ?? 0) + duration);
  }
  return result;
}
function dateLabel(date: string) {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

export default function WedstrijddagPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ view?: string; matchId?: string }> }) {
  const { id } = use(params);
  const query = use(searchParams ?? Promise.resolve({} as { view?: string; matchId?: string }));
  const teamId = Number(id);
  const [matches, setMatches] = useState<Match[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [matchId, setMatchId] = useState(query.matchId ?? "");
  const [starters, setStarters] = useState<number[]>([]);
  const [substitutes, setSubstitutes] = useState<number[]>([]);
  const [settings, setSettings] = useState<Settings>(initialSettings);
  const [schedule, setSchedule] = useState<Slot[]>([]);
  const [activeTab, setActiveTab] = useState<"wissels" | "tactiek" | "advies">(query.view === "tactiek" ? "tactiek" : query.view === "advies" ? "advies" : "wissels");
  const [keeperPlayerId, setKeeperPlayerId] = useState<number | null>(null);
  const [advice, setAdvice] = useState("");
  const [adviceLoading, setAdviceLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/match?teamId=${teamId}`, { cache: "no-store" }),
      fetch(`/api/teamPlayers?teamId=${teamId}`, { cache: "no-store" }),
    ]).then(async ([m, p]) => {
      const [matchData, playerData] = await Promise.all([m.json(), p.json()]);
      if (!m.ok || !p.ok) throw new Error(matchData?.error ?? playerData?.error ?? "Gegevens konden niet worden geladen.");
      if (!cancelled) {
        setMatches(matchData);
        if (!matchId) {
          const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
          const firstOpen = Array.isArray(matchData) ? (matchData.find((item: Match) => !item.locked && item.date.slice(0, 10) >= today) ?? matchData.find((item: Match) => !item.locked)) : null;
          if (firstOpen) setMatchId(String(firstOpen.id));
        }
        setPlayers(playerData.map((player: Player) => ({ ...player, strengths: player.strengths ?? [], developmentPoints: player.developmentPoints ?? [] })));
      }
    }).catch(error => { if (!cancelled) setMessage(error instanceof Error ? error.message : "Gegevens laden mislukt."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [teamId, matchId]);

  useEffect(() => {
    if (!matchId) return;
    let cancelled = false;
    fetch(`/api/match-plan/${matchId}`, { cache: "no-store" }).then(async r => {
      if (!r.ok) return;
      const data = await r.json();
      if (cancelled) return;
      if (data.settings) {
        const loaded = { ...initialSettings, ...data.settings };
        setSettings(loaded);
        setStarters(Array.isArray(data.starters) ? data.starters : []);
        setSubstitutes(Array.isArray(data.substitutes) ? data.substitutes : []);
        setKeeperPlayerId(data.keeperPlayerId ?? loaded.keeperIds?.[0] ?? null);
      } else {
        setSettings(initialSettings);
        setStarters([]);
        setSubstitutes([]);
        setKeeperPlayerId(null);
        setSchedule([]);
      }
      setSchedule(Array.isArray(data.schedule) ? data.schedule : []);
      setAdvice(data.advice ?? "");
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [matchId, players]);

  useEffect(() => {
    if (!matchId) return;
    const params = new URLSearchParams(window.location.search);
    params.set("matchId", matchId);
    params.set("view", activeTab);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [matchId, activeTab]);

  const absentIds = settings.absentIds ?? [];
  const selectedIds = useMemo(() => [...starters, ...substitutes].filter(id => !absentIds.includes(id)), [starters, substitutes, absentIds]);
  const selectedPlayers = useMemo(() => [...starters, ...substitutes].filter(id => !absentIds.includes(id)).map(id => players.find(player => player.id === id)).filter((player): player is Player => Boolean(player)), [players, starters, substitutes, absentIds]);
  const totalMinutes = settings.halves * settings.minutesPerHalf;
  const playerName = (playerId: number) => players.find(p => p.id === playerId)?.name ?? "Onbekend";
  function update<K extends keyof Settings>(key: K, value: Settings[K]) { setSettings(old => ({ ...old, [key]: value })); setSchedule([]); }
  function setRole(playerId: number, role: "starter" | "sub") {
    setStarters(old => role === "starter" ? [...old.filter(id => id !== playerId), playerId] : old.filter(id => id !== playerId));
    setSubstitutes(old => role === "sub" ? [...old.filter(id => id !== playerId), playerId] : old.filter(id => id !== playerId));
    setSettings(old => ({ ...old, absentIds: (old.absentIds ?? []).filter(id => id !== playerId) }));
    setSchedule([]);
  }
  function setAbsent(playerId: number) {
    setStarters(old => old.filter(id => id !== playerId));
    setSubstitutes(old => old.filter(id => id !== playerId));
    setSettings(old => ({ ...old, absentIds: [...new Set([...(old.absentIds ?? []), playerId])] }));
    setSchedule([]);
  }
  function changeFieldCount(count: number) {
    const nextStarters = starters.slice(0, count);
    const promoted = substitutes.slice(0, Math.max(0, count - nextStarters.length));
    setStarters([...nextStarters, ...promoted]);
    setSubstitutes(substitutes.filter(id => !promoted.includes(id)));
    update("onField", count);
  }
  function addPair() {
    const incoming = substitutes.find(id => !settings.fixedPairs.some(p => p.incoming === id));
    const outgoing = starters.find(id => !settings.fixedPairs.some(p => p.outgoing === id));
    if (!incoming || !outgoing) { setMessage("Kies eerst basisspelers en wisselspelers om een vaste wisselcombinatie toe te voegen."); return; }
    update("fixedPairs", [...settings.fixedPairs, { incoming, outgoing }]);
  }
  function generate() {
    if (starters.filter(id => !absentIds.includes(id)).length !== settings.onField) { setMessage(`Selecteer precies ${settings.onField} basisspelers.`); return; }
    if (selectedIds.length <= settings.onField) { setMessage("Selecteer minimaal één wisselspeler. Anders kan niet iedereen tijdens de wedstrijd rusten en wisselen."); return; }
    if (substitutes.length > 5 || selectedIds.length > settings.onField + 5) { setMessage("Je kunt maximaal vijf wisselspelers selecteren."); return; }
    if (selectedPlayers.some(p => p.minMatchMinutes != null && p.maxMatchMinutes != null && p.minMatchMinutes > p.maxMatchMinutes)) { setMessage("Controleer de minimale en maximale speeltijd in de spelersprofielen."); return; }
    if (settings.rotateKeeper && settings.keeperIds.length < 2) { setMessage("Selecteer minimaal twee keepers om te rouleren."); return; }
    if (!settings.rotateKeeper && settings.keeperIds.length !== 1) { setMessage("Selecteer één vaste keeper voordat je het wisselschema berekent."); return; }
    if (settings.keeperIds.length > 0 && !starters.filter(id => !absentIds.includes(id)).includes(settings.keeperIds[0])) { setMessage("De eerste keeper moet bij de basisspelers staan."); return; }
    const result = buildFairMatchSchedule(selectedPlayers, starters.filter(id => !absentIds.includes(id)), settings) || buildSchedule(selectedPlayers, starters, settings);
    setSchedule(result);
    void save(result);
    setMessage("Wisselschema berekend. De uitkomst is reproduceerbaar en gebaseerd op de gekozen instellingen en spelersprofielen.");
  }
  async function save(scheduleToSave: Slot[] = schedule) {
    if (!matchId) { setMessage("Selecteer eerst een wedstrijd."); return; }
    setSaving(true); setMessage("");
    try {
      const r = await fetch(`/api/match-plan/${matchId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ settings, schedule: scheduleToSave, starters, substitutes, keeperPlayerId, advice }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error ?? "Opslaan mislukt.");
      setMessage("Wedstrijddagplan opgeslagen.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Opslaan mislukt."); }
    finally { setSaving(false); }
  }
  async function getAdvice() {
    if (!matchId) { setMessage("Selecteer eerst een wedstrijd."); return; }
    setAdviceLoading(true); setMessage("");
    try {
      const r = await fetch("/api/match-plan/advice", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ matchId: Number(matchId), settings, starters, substitutes, schedule, players: selectedPlayers }) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error ?? "Wedstrijdadvies kon niet worden gemaakt.");
      setAdvice(data.advice);
      setActiveTab("advies");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Wedstrijdadvies mislukt."); }
    finally { setAdviceLoading(false); }
  }
  function updateSlot(slotIndex: number, playerId: number, checked: boolean) {
    setSchedule(current => current.map((slot, index) => {
      if (index !== slotIndex) return slot;
      const next = checked ? [...new Set([...slot.onField, playerId])] : slot.onField.filter(id => id !== playerId);
      if (next.length > settings.onField) { setMessage(`Er mogen maximaal ${settings.onField} spelers tegelijk op het veld staan.`); return slot; }
      if (next.length < settings.onField) { setMessage(`Er moeten ${settings.onField} spelers op het veld staan.`); return slot; }
      const previous = current[index - 1]?.onField ?? starters;
      const fixedKeeperId = !settings.rotateKeeper ? (settings.keeperIds[0] ?? null) : null;
      if (fixedKeeperId && !next.includes(fixedKeeperId)) { setMessage(`${playerName(fixedKeeperId)} is ingesteld als vaste keeper en kan niet worden gewisseld.`); return slot; }
      return { ...slot, onField: next, outgoing: previous.filter(id => !next.includes(id)), incoming: next.filter(id => !previous.includes(id)) };
    }));
  }
  const eligibleKeepers = selectedPlayers;
  function plannedMinutes(playerId: number) {
    return schedule.reduce((sum, slot, index) => sum + (slot.onField.includes(playerId) ? Math.max(0, (schedule[index + 1]?.minute ?? totalMinutes) - slot.minute) : 0), 0);
  }
  const match = matches.find(m => String(m.id) === matchId);

  return <main className="app-page"><div className="app-container max-w-5xl">
    <div className="mb-5"><Link href={`/team/${teamId}`} className="app-button app-button-secondary">← Teamdashboard</Link></div>
    <header className="mb-7"><p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Wedstrijddag</p><h1 className="mt-2 text-3xl font-bold">Wedstrijdvoorbereiding</h1><p className="mt-2 text-sm text-[var(--app-text-muted)]">Opstelling, wissels, tactiek en wedstrijdadvies op één plek.</p></header>
    {message && <p role="status" className="mb-4 rounded-xl bg-[var(--app-green-light)] p-3 text-sm text-[var(--app-green-dark)]">{message}</p>}
    <section className="app-card mb-5 p-5"><label className="block text-sm font-bold">Wedstrijd<select className="app-input mt-2" value={matchId} onChange={e => setMatchId(e.target.value)}><option value="">Selecteer wedstrijd</option>{matches.map(m => <option key={m.id} value={m.id}>{dateLabel(m.date)} · {m.opponent ?? "Tegenstander onbekend"}</option>)}</select></label>
      {match && <><p className="mt-2 text-xs text-[var(--app-text-muted)]">{match.startTime}–{match.endTime} · {match.opponent ?? "Tegenstander onbekend"}</p><Link href={`/team/${teamId}/wedstrijdanalyse/${match.id}`} className="app-button app-button-secondary mt-3">Tegenstanderanalyse</Link></>}
    </section>
    <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-[var(--app-border)]" aria-label="Wedstrijddag onderdelen">
      {([["wissels","Wisselschema"],["tactiek","Tactiek"],["advies","AI-advies"]] as const).map(([key,label]) => <button key={key} onClick={() => setActiveTab(key)} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${activeTab === key ? "border-[var(--app-green)] text-[var(--app-green)]" : "border-transparent text-[var(--app-text-muted)]"}`}>{label}</button>)}
    </nav>
    {activeTab === "wissels" && <>
      <section className="app-card p-5"><h2 className="text-lg font-bold">1. Basisspelers en wisselspelers</h2><p className="mt-1 text-sm text-[var(--app-text-muted)]">Geef iedere speler de status Basis, Wissel of Afwezig. Afwezige spelers worden volledig uitgesloten van de wisselberekening.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{players.map(p => <div key={p.id} className="rounded-xl border border-[var(--app-border)] p-3"><p className="font-semibold">{p.isStarPlayer ? "⭐ " : ""}{p.name} <span className="text-xs text-amber-600">{"★".repeat(p.skillRating ?? 3)}{"☆".repeat(5-(p.skillRating ?? 3))}</span></p>{(p.preferredPosition || p.preferredPosition2) && <p className="mt-1 text-xs font-medium text-[var(--app-green)]">Voorkeur: {[p.preferredPosition,p.preferredPosition2].filter(Boolean).map(position=>({KEEPER:"Keeper",VERDEDIGER:"Verdediger",MIDDENVELDER:"Middenvelder",AANVALLER:"Aanvaller"} as Record<string,string>)[position!] ?? position).join(" / ")}</p>}<div className="mt-2 grid grid-cols-3 gap-2"><button onClick={() => setRole(p.id,"starter")} className={`rounded-lg px-2 py-2 text-sm font-semibold ${starters.includes(p.id) ? "bg-[var(--app-green)] text-white" : "bg-[var(--app-background)] text-[var(--app-text-muted)]"}`}>Basis</button><button onClick={() => setRole(p.id,"sub")} className={`rounded-lg px-2 py-2 text-sm font-semibold ${substitutes.includes(p.id) ? "bg-slate-800 text-white" : "bg-[var(--app-background)] text-[var(--app-text-muted)]"}`}>Wissel</button><button onClick={() => setAbsent(p.id)} className={`rounded-lg px-2 py-2 text-sm font-semibold ${absentIds.includes(p.id) ? "bg-red-600 text-white" : "bg-[var(--app-background)] text-[var(--app-text-muted)]"}`}>Afwezig</button></div><div className="mt-2 flex flex-wrap gap-1">{p.strengths.slice(0,3).map(t=><span key={t} className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-800">{t}</span>)}{p.developmentPoints.slice(0,2).map(t=><span key={t} className="rounded-full bg-amber-50 px-2 py-1 text-[10px] text-amber-800">{t}</span>)}</div></div>)}</div>
        <p className="mt-3 text-sm text-[var(--app-text-muted)]">{starters.filter(id => !absentIds.includes(id)).length}/{settings.onField} basisspelers · {substitutes.filter(id => !absentIds.includes(id)).length} wisselspelers · {absentIds.length} afwezig</p>
      </section>
      <section className="app-card mt-4 p-5"><h2 className="text-lg font-bold">2. Wedstrijdinstellingen</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-semibold">Aantal helften<select className="app-input mt-2" value={settings.halves} onChange={e=>update("halves",Number(e.target.value))}><option value={2}>2 helften</option><option value={4}>4 kwarten</option></select></label>
        <div className="text-sm font-semibold">
          <label htmlFor="minutes-per-half" className="block">Minuten per helft</label>
          <div className="mt-2 flex items-stretch gap-2">
            <input id="minutes-per-half" className="app-input min-w-0 flex-1" type="number" inputMode="decimal" min="0.5" max="120" step="0.5" value={settings.minutesPerHalf} onChange={e=>{const value=e.target.value;if(value==="")return;const parsed=Number(value);if(Number.isFinite(parsed))update("minutesPerHalf",Math.max(0.5,Math.min(120,Math.round(parsed*2)/2)))}}/>
            <div className="grid grid-rows-2 gap-1">
              <button type="button" aria-label="Halve minuut erbij" title="0,5 minuut erbij" onClick={()=>update("minutesPerHalf",Math.min(120,Math.round((settings.minutesPerHalf+0.5)*2)/2))} className="flex min-w-11 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-background)] px-3 text-lg font-bold">▲</button>
              <button type="button" aria-label="Halve minuut eraf" title="0,5 minuut eraf" disabled={settings.minutesPerHalf<=0.5} onClick={()=>update("minutesPerHalf",Math.max(0.5,Math.round((settings.minutesPerHalf-0.5)*2)/2))} className="flex min-w-11 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-background)] px-3 text-lg font-bold disabled:opacity-40">▼</button>
            </div>
          </div>
          <p className="mt-1 text-xs font-normal text-[var(--app-text-muted)]">Verhoog of verlaag per 0,5 minuut.</p>
        </div>
        <label className="text-sm font-semibold">Spelers op het veld<input className="app-input mt-2" type="number" min="5" max="11" value={settings.onField} onChange={e=>changeFieldCount(Math.max(5,Math.min(11,Number(e.target.value))))}/></label>
        <label className="text-sm font-semibold">Wisselen om de<input className="app-input mt-2" type="number" min="1" max="30" value={settings.intervalMinutes} onChange={e=>update("intervalMinutes",Math.max(1,Math.min(30,Number(e.target.value))))}/><span className="ml-1">minuten</span></label>
        <label className="text-sm font-semibold">Wedstrijddoel<select className="app-input mt-2" value={settings.priority} onChange={e=>update("priority",e.target.value as Settings["priority"])}><option value="balanced">Speeltijd verdelen</option><option value="strongest">Sterkste opstelling</option><option value="development">Spelersontwikkeling</option></select></label>
        
      </div>
      <div className="mt-5 border-t border-[var(--app-border)] pt-4"><label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={settings.rotateKeeper} onChange={e=>update("rotateKeeper",e.target.checked)}/>Keeper rouleren</label>{!settings.rotateKeeper ? <label className="mt-3 block text-sm font-semibold">Vaste keeper<select className="app-input mt-2" value={settings.keeperIds[0] ?? ""} onChange={e=>update("keeperIds",e.target.value?[Number(e.target.value)]:[])}><option value="">Geen vaste keeper</option>{eligibleKeepers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label> : <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Keeperwissel om de<input className="app-input mt-2" type="number" min="1" max={totalMinutes} value={settings.keeperRotationMinutes} onChange={e=>update("keeperRotationMinutes",Math.max(1,Number(e.target.value)))}/>minuten</label><div><p className="text-sm font-semibold">Keepers selecteren</p><div className="mt-2 flex flex-wrap gap-2">{eligibleKeepers.map(p=><button key={p.id} onClick={()=>update("keeperIds",settings.keeperIds.includes(p.id)?settings.keeperIds.filter(x=>x!==p.id):[...settings.keeperIds,p.id])} className={`rounded-full border px-3 py-2 text-xs font-semibold ${settings.keeperIds.includes(p.id)?"border-emerald-300 bg-emerald-50 text-emerald-800":"border-[var(--app-border)]"}`}>{settings.keeperIds.includes(p.id)?"✓ ":""}{p.name}</button>)}</div></div></div>}
      <div className="mt-5"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold">Vaste wisselcombinaties</h3><button onClick={addPair} className="app-button app-button-secondary">＋ Combinatie</button></div>{settings.fixedPairs.length===0?<p className="mt-2 text-sm text-[var(--app-text-muted)]">Nog geen vaste wisselcombinaties.</p>:<div className="mt-2 space-y-2">{settings.fixedPairs.map((pair,index)=><div key={index} className="grid gap-2 rounded-xl bg-[var(--app-background)] p-3 sm:grid-cols-[1fr_1fr_auto]"><label className="text-xs font-semibold text-[var(--app-text-muted)]">Komt erin<select className="app-input mt-1" value={pair.incoming} onChange={e=>update("fixedPairs",settings.fixedPairs.map((item,i)=>i===index?{...item,incoming:Number(e.target.value)}:item))}>{substitutes.map(id=><option key={id} value={id}>{playerName(id)}</option>)}</select></label><label className="text-xs font-semibold text-[var(--app-text-muted)]">Gaat eruit<select className="app-input mt-1" value={pair.outgoing} onChange={e=>update("fixedPairs",settings.fixedPairs.map((item,i)=>i===index?{...item,outgoing:Number(e.target.value)}:item))}>{starters.map(id=><option key={id} value={id}>{playerName(id)}</option>)}</select></label><button onClick={()=>update("fixedPairs",settings.fixedPairs.filter((_,i)=>i!==index))} className="self-end text-xs font-semibold text-red-600">Verwijderen</button></div>)}</div>}</div></div>
      </section>
      <div className="mt-5 flex flex-wrap gap-3"><button onClick={generate} disabled={loading || starters.length!==settings.onField} className="app-button app-button-primary">Wisselschema berekenen</button><button onClick={() => save()} disabled={!matchId || saving} className="app-button app-button-secondary">{saving?"Opslaan...":"Plan opslaan"}</button></div>
      {schedule.length>0&&<section className="app-card mt-5 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">3. Wisselmomenten</h2><p className="text-sm text-[var(--app-text-muted)]">{totalMinutes} minuten · {schedule.length} momenten · pas het veld per moment handmatig aan</p></div><button onClick={generate} className="app-button app-button-secondary">Opnieuw berekenen</button></div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{selectedPlayers.map(p=><div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--app-background)] p-3 text-sm"><span>{p.name}</span><strong>{plannedMinutes(p.id)} min</strong></div>)}</div><div className="mt-4 space-y-3">{schedule.map((slot,index)=><article key={slot.minute} className="rounded-xl border border-[var(--app-border)] p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{slot.minute===0?"Start":`Minuut ${slot.minute}`}</p><span className="text-xs text-[var(--app-text-muted)]">Keeper: {slot.keeperId?playerName(slot.keeperId):"Niet ingesteld"}</span></div><div className="mt-2 grid gap-2 sm:grid-cols-2"><div><p className="mb-1 text-xs font-bold uppercase text-[var(--app-text-muted)]">Op het veld</p>{selectedPlayers.map(p=><label key={p.id} className="flex items-center gap-2 py-1 text-sm"><input type="checkbox" checked={slot.onField.includes(p.id)} disabled={(!settings.rotateKeeper && settings.keeperIds[0] === p.id) || (p.isStarPlayer && selectedPlayers.filter(x=>x.isStarPlayer).length > 2 && slot.onField.filter(id=>selectedPlayers.find(x=>x.id===id)?.isStarPlayer).length <= 1)} onChange={e=>updateSlot(index,p.id,e.target.checked)}/>{p.name}</label>)}</div><div className="rounded-lg bg-[var(--app-background)] p-3 text-sm"><p><strong>Eruit:</strong> {slot.outgoing.map(playerName).join(", ")||"—"}</p><p className="mt-1"><strong>Erin:</strong> {slot.incoming.map(playerName).join(", ")||"—"}</p></div></div></article>)}</div>
      </section>}
    </>}
    {activeTab === "tactiek" && matchId && schedule.length > 0 && <><section className="app-card mb-4 p-4"><label className="block text-sm font-semibold">Keeper voor deze opstelling<select className="app-input mt-2" value={keeperPlayerId ?? settings.keeperIds[0] ?? ""} onChange={e=>{const value=e.target.value?Number(e.target.value):null;setKeeperPlayerId(value);update("keeperIds",value?[value]:[]);}}><option value="">Geen vaste keeper</option>{selectedPlayers.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></section>{(keeperPlayerId ?? settings.keeperIds[0]) ? <TrainingTacticsBoard key={`${matchId}-${schedule[0]?.onField.join("-")}`} activityId={Number(matchId)} activityType="MATCH" players={selectedPlayers} keeperPlayerId={keeperPlayerId ?? settings.keeperIds[0] ?? null} initialPlayerCount={settings.onField} initialFieldPlayerIds={schedule[0]?.onField ?? starters} onPlayerCountChange={changeFieldCount}/> : <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Selecteer eerst één keeper. De opstelling wordt pas daarna getoond zodat er altijd precies één keeper op het veld staat.</p>}</>}
    {activeTab === "tactiek" && matchId && schedule.length === 0 && <div className="app-card p-5 text-sm text-amber-800">Stel eerst de basis, wissels, afwezigen en wedstrijdinstellingen in en bereken daarna het wisselschema. De tactiek gebruikt vervolgens precies die selectie.</div>}
    {activeTab === "tactiek" && !matchId && <div className="app-card p-5 text-sm text-[var(--app-text-muted)]">Selecteer eerst een wedstrijd om de tactiek te openen.</div>}
    {activeTab === "advies" && <section className="app-card p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold">AI-wedstrijdadvies</h2><p className="mt-1 text-sm text-[var(--app-text-muted)]">Analyse van spelersprofielen, gekozen opstelling, wisselbeleid en wedstrijdinstellingen.</p></div><button onClick={getAdvice} disabled={adviceLoading || !matchId} className="app-button app-button-primary">{adviceLoading?"Advies maken...":"Genereer AI-advies"}</button></div>{advice?<div className="mt-4 whitespace-pre-wrap rounded-xl bg-[var(--app-background)] p-4 text-sm leading-6">{advice}</div>:<p className="mt-4 text-sm text-[var(--app-text-muted)]">Nog geen advies gegenereerd. Selecteer een wedstrijd en klik op Genereer AI-advies.</p>}<button onClick={() => save()} disabled={!matchId || saving} className="app-button app-button-secondary mt-4">Advies en plan opslaan</button></section>}
  </div></main>;
}
