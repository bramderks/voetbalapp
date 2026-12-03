"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
type Player = { id: number; name: string; strengths?: string[]; developmentPoints?: string[] };
type Match = { id: number; date: string; opponent: string | null };
type Settings = { halves: number; minutesPerHalf: number; onField: number; priority: "balanced" | "strongest" | "development"; rotateKeeper: boolean; minMinutes: number; maxMinutes: number };
type Slot = { minute: number; outgoing: number[]; incoming: number[]; onField: number[] };
const defaults: Settings = { halves: 2, minutesPerHalf: 20, onField: 6, priority: "balanced", rotateKeeper: false, minMinutes: 0, maxMinutes: 40 };
function calculate(players: Player[], s: Settings): Slot[] {
  const total = s.halves * s.minutesPerHalf; const count = Math.min(s.onField, players.length);
  const ranked = [...players].sort((a,b) => {
    const score = (p: Player) => s.priority === "strongest" ? (p.strengths?.length ?? 0)*3-(p.developmentPoints?.length ?? 0) : s.priority === "development" ? (p.developmentPoints?.length ?? 0)*3-(p.strengths?.length ?? 0) : 0;
    return score(b)-score(a) || a.name.localeCompare(b.name);
  });
  const played = new Map(players.map(p => [p.id, 0])); let previous: number[] = []; const result: Slot[] = [];
  for (let minute=0; minute<total; minute+=5) {
    const lineup = [...ranked].sort((a,b) => {
      const am=played.get(a.id)??0, bm=played.get(b.id)??0;
      return (am>=s.maxMinutes?10000:0)-(bm>=s.maxMinutes?10000:0) || am-bm || ranked.indexOf(a)-ranked.indexOf(b);
    }).slice(0,count).map(p=>p.id);
    if (minute>0) result.push({ minute, outgoing: previous.filter(id=>!lineup.includes(id)), incoming: lineup.filter(id=>!previous.includes(id)), onField: lineup });
    for (const id of lineup) played.set(id,(played.get(id)??0)+Math.min(5,total-minute));
    previous=lineup;
  }
  return result;
}
export default function WedstrijddagPage({ params }: { params: Promise<{id:string}> }) {
 const {id}=use(params); const [matches,setMatches]=useState<Match[]>([]); const [players,setPlayers]=useState<Player[]>([]); const [matchId,setMatchId]=useState(""); const [ids,setIds]=useState<number[]>([]);
 const [settings,setSettings]=useState<Settings>(defaults); const [schedule,setSchedule]=useState<Slot[]>([]); const [tab,setTab]=useState<"wissels"|"tactiek">("wissels"); const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true);
 useEffect(()=>{let cancelled=false; Promise.all([fetch(`/api/match?teamId=${id}`),fetch(`/api/teamPlayers?teamId=${id}`)]).then(async([m,p])=>{const [md,pd]=await Promise.all([m.json(),p.json()]);if(!m.ok||!p.ok)throw new Error(md?.error??pd?.error??"Laden mislukt.");if(!cancelled){setMatches(md);setPlayers(pd);setIds(pd.map((x:Player)=>x.id));}}).catch(e=>{if(!cancelled)setMessage(e instanceof Error?e.message:"Laden mislukt.");}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[id]);
 useEffect(()=>{if(!matchId)return;fetch(`/api/match-plan/${matchId}`).then(async r=>{if(!r.ok)return;const d=await r.json();if(d.settings)setSettings({...defaults,...d.settings});if(Array.isArray(d.schedule))setSchedule(d.schedule);}).catch(()=>undefined);},[matchId]);
 const active=useMemo(()=>players.filter(p=>ids.includes(p.id)),[players,ids]); const total=settings.halves*settings.minutesPerHalf;
 function set<K extends keyof Settings>(k:K,v:Settings[K]){setSettings(old=>({...old,[k]:v}));}
 function generate(){if(active.length<settings.onField){setMessage("Selecteer minimaal evenveel spelers als het aantal spelers op het veld.");return;}setSchedule(calculate(active,settings));setMessage("Schema berekend met een vaste, reproduceerbare verdeling op basis van de gekozen prioriteit en speeltijd.");}
 async function save(){if(!matchId||!schedule.length){setMessage("Kies een wedstrijd en bereken eerst een schema.");return;}const r=await fetch(`/api/match-plan/${matchId}`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({settings,schedule})});const d=await r.json();setMessage(r.ok?"Wedstrijddagplan opgeslagen.":d?.error??"Opslaan mislukt.");}
 return <main className="app-page"><div className="app-container max-w-5xl"><Link href={`/team/${id}`} className="app-button app-button-secondary">← Teamdashboard</Link><header className="my-7"><p className="text-sm font-bold uppercase tracking-widest text-[var(--app-green)]">Wedstrijddag</p><h1 className="mt-2 text-3xl font-bold">Wedstrijdvoorbereiding</h1><p className="mt-2 text-sm text-[var(--app-text-muted)]">Wisselschema, spelersprofielen en tactiek.</p></header>
 <div className="mb-5 flex gap-2 border-b border-[var(--app-border)]"><button onClick={()=>setTab("wissels")} className={`border-b-2 px-4 py-3 text-sm font-bold ${tab==="wissels"?"border-[var(--app-green)] text-[var(--app-green)]":"border-transparent text-[var(--app-text-muted)]"}`}>Wisselschema</button><button onClick={()=>setTab("tactiek")} className={`border-b-2 px-4 py-3 text-sm font-bold ${tab==="tactiek"?"border-[var(--app-green)] text-[var(--app-green)]":"border-transparent text-[var(--app-text-muted)]"}`}>Tactiek</button></div>
 {message&&<p role="status" className="mb-4 rounded-xl bg-[var(--app-green-light)] p-3 text-sm text-[var(--app-green-dark)]">{message}</p>}
 {tab==="tactiek"?<section className="app-card p-5"><h2 className="text-lg font-bold">Bestaande tactiekmodule</h2><p className="mt-2 text-sm text-[var(--app-text-muted)]">De bestaande tactiekmodule blijft beschikbaar bij de training via het tabblad Tactiek. De huidige opstellingen worden niet aangepast of verwijderd.</p><Link href="/trainingen" className="app-button app-button-primary mt-4">Open trainingen</Link></section>:<>
 <section className="app-card p-5"><h2 className="font-bold">1. Wedstrijd en spelers</h2><select className="app-input mt-3" value={matchId} onChange={e=>setMatchId(e.target.value)}><option value="">Selecteer wedstrijd</option>{matches.map(m=><option key={m.id} value={m.id}>{m.date} · {m.opponent??"Tegenstander onbekend"}</option>)}</select><div className="mt-4 grid gap-2 sm:grid-cols-2">{players.map(p=><label key={p.id} className="flex items-center gap-3 rounded-xl border border-[var(--app-border)] p-3 text-sm"><input type="checkbox" checked={ids.includes(p.id)} onChange={e=>setIds(old=>e.target.checked?[...old,p.id]:old.filter(x=>x!==p.id))}/>{p.name}<span className="ml-auto text-xs text-[var(--app-text-muted)]">{p.strengths?.length??0} sterke punten</span><Link href={`/team/${id}/spelers/${p.id}`} className="text-[var(--app-green)] underline">Profiel</Link></label>)}</div></section>
 <section className="app-card mt-4 p-5"><h2 className="font-bold">2. Wedstrijdinstellingen</h2><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
 <label className="text-sm font-semibold">Aantal helften<input className="app-input mt-2" type="number" min="1" max="4" value={settings.halves} onChange={e=>set("halves",Math.max(1,Math.min(4,Number(e.target.value))))}/></label>
 <label className="text-sm font-semibold">Minuten per helft<input className="app-input mt-2" type="number" min="5" max="60" value={settings.minutesPerHalf} onChange={e=>set("minutesPerHalf",Math.max(5,Math.min(60,Number(e.target.value))))}/></label>
 <label className="text-sm font-semibold">Spelers op het veld<input className="app-input mt-2" type="number" min="1" max="11" value={settings.onField} onChange={e=>set("onField",Math.max(1,Math.min(11,Number(e.target.value))))}/></label>
 <label className="text-sm font-semibold">Wedstrijddoel<select className="app-input mt-2" value={settings.priority} onChange={e=>set("priority",e.target.value as Settings["priority"])}><option value="balanced">Gebalanceerd / speeltijd</option><option value="strongest">Sterkste opstelling</option><option value="development">Spelersontwikkeling</option></select></label>
 <label className="text-sm font-semibold">Minimale speeltijd<input className="app-input mt-2" type="number" min="0" max={total} value={settings.minMinutes} onChange={e=>set("minMinutes",Math.max(0,Number(e.target.value)))}/></label>
 <label className="text-sm font-semibold">Maximale speeltijd<input className="app-input mt-2" type="number" min="5" max={total} value={settings.maxMinutes} onChange={e=>set("maxMinutes",Math.max(5,Number(e.target.value)))}/></label></div>
 <label className="mt-4 flex items-center gap-3 text-sm font-semibold"><input type="checkbox" checked={settings.rotateKeeper} onChange={e=>set("rotateKeeper",e.target.checked)}/>Keeper rouleren</label><p className="mt-2 text-xs text-[var(--app-text-muted)]">Instellingen gelden voor deze wedstrijd. De trainer houdt de regie.</p></section>
 <div className="mt-4 flex flex-wrap gap-3"><button disabled={loading} onClick={generate} className="app-button app-button-primary">Wisselschema berekenen</button><button onClick={save} disabled={!schedule.length} className="app-button app-button-secondary">Plan opslaan</button></div>
 {schedule.length>0&&<section className="app-card mt-5 p-5"><div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold">3. Wisselmomenten</h2><p className="text-sm text-[var(--app-text-muted)]">{total} minuten · {schedule.length} momenten</p></div><button onClick={generate} className="app-button app-button-secondary">Opnieuw berekenen</button></div><div className="mt-4 space-y-3">{schedule.map(s=><div key={s.minute} className="rounded-xl border border-[var(--app-border)] p-4"><p className="font-bold">Minuut {s.minute}</p><p className="mt-1 text-sm text-[var(--app-text-muted)]">Eruit: {s.outgoing.map(id=>players.find(p=>p.id===id)?.name).join(", ")||"—"}</p><p className="text-sm text-[var(--app-text-muted)]">Erin: {s.incoming.map(id=>players.find(p=>p.id===id)?.name).join(", ")||"—"}</p><p className="mt-2 text-xs">Veld: {s.onField.map(id=>players.find(p=>p.id===id)?.name).join(", ")}</p></div>)}</div></section>}
 </>}
 </div></main>;
}
