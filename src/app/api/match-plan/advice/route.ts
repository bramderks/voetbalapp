import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type AdvicePlayer = { id:number; name:string; strengths:string[]; developmentPoints:string[]; preferredPosition:string|null; preferredPosition2:string|null; isStarPlayer:boolean; skillRating:number; minMatchMinutes:number|null; maxMatchMinutes:number|null; matchStats:{goals:number;assists:number}[] };
export async function POST(request:Request) {
  try {
    const body=await request.json();
    const matchId=Number(body?.matchId);
    if(!Number.isInteger(matchId)||matchId<=0)return NextResponse.json({error:"Selecteer een geldige wedstrijd."},{status:400});
    const match=await prisma.activity.findFirst({where:{id:matchId,type:"MATCH"},include:{team:true}});
    if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404});
    const players=await prisma.player.findMany({where:{teamId:match.teamId},select:{id:true,name:true,strengths:true,developmentPoints:true,preferredPosition:true,preferredPosition2:true,isStarPlayer:true,skillRating:true,minMatchMinutes:true,maxMatchMinutes:true,matchStats:{where:{activity:{locked:true,type:"MATCH"}},select:{goals:true,assists:true}}}});
    const tactics=await prisma.tacticPosition.findMany({where:{activityId:matchId},include:{player:{select:{name:true}}},orderBy:{zone:"asc"}});
    const selected=new Set<number>([...(Array.isArray(body.starters)?body.starters:[]),...(Array.isArray(body.substitutes)?body.substitutes:[])]);
    const relevant:AdvicePlayer[]=players.filter((p:AdvicePlayer)=>selected.has(p.id));
    const key=process.env.AI_GATEWAY_API_KEY;
    if(!key)return NextResponse.json({error:"AI is nog niet geactiveerd: de productieomgeving mist AI_GATEWAY_API_KEY. Koppel een Vercel AI Gateway-sleutel aan het project om wedstrijdadvies te genereren."},{status:503});
    const endpoint="https://ai-gateway.vercel.sh/v1/chat/completions";
    const model=process.env.AI_GATEWAY_MODEL ?? "openai/gpt-6";
    const toAdvicePlayers = (ids: unknown[]): Array<AdvicePlayer & {seasonTotals:{goals:number;assists:number}}> => ids
      .map((rawId:unknown) => relevant.find((player:AdvicePlayer) => player.id === Number(rawId)))
      .filter((player): player is AdvicePlayer => Boolean(player))
      .map((player:AdvicePlayer) => ({
        ...player,
        seasonTotals: {
          goals: player.matchStats.reduce((total:number, stat:{goals:number}) => total + stat.goals, 0),
          assists: player.matchStats.reduce((total:number, stat:{assists:number}) => total + stat.assists, 0),
        },
      }));
    const starterPlayers = toAdvicePlayers(Array.isArray(body.starters) ? body.starters : []);
    const substitutePlayers = toAdvicePlayers(Array.isArray(body.substitutes) ? body.substitutes : []);
    const prompt=[
      "Je bent een ervaren jeugdvoetbaltrainer en assistent-coach. Schrijf in het Nederlands.",
      "Geef praktisch, positief en ontwikkelingsgericht wedstrijdadvies. De trainer beslist altijd zelf.",
      "Gebruik uitsluitend de aangeleverde gegevens. Verzin geen vaardigheden of wedstrijdinformatie.",
      "Analyseer sterke punten, ontwikkelpunten, beide voorkeursposities (primair en secundair), sterspeler-status, sterkteclassificatie (1-5 sterren) en individuele minimum- en maximumspeeltijd. Als wedstrijddoel 'strongest' is gekozen, is het aantal sterspelers op het veld de hoogste prioriteit: stel zoveel mogelijk beschikbare sterspelers op, tot maximaal het ingestelde aantal veldspelers. Vul resterende plaatsen aan op basis van de 1-5 sterrenbeoordeling en sterke punten. De sterspeler-checkbox is leidend; behandel dit niet als hetzelfde als de 1-5 sterrenbeoordeling. Sterspelers moeten vrijwel altijd op het veld staan en minder vaak wisselen; wissel nooit alle sterspelers tegelijk. Als er meer dan twee sterspelers zijn, blijft er altijd minimaal één op het veld. Respecteer persoonlijke speeltijdgrenzen waar dit binnen het aantal veldspelers haalbaar is. Gebruik de primaire en secundaire voorkeurspositie nadrukkelijk en probeer spelers op één van hun twee voorkeuren te plaatsen.",
      "Geef een concrete voorgestelde opstelling per positie, daarna 3 aandachtspunten, advies over wissels en speeltijd, en 1-2 ontwikkeltips. Respecteer een vaste keeper als rotateKeeper false is: die speler mag niet als wissel worden geadviseerd. Als een voorkeurspositie leeg is, benoem dat niet als tekortkoming.",
      JSON.stringify({team:match.team.name,opponent:match.opponent,date:match.date,format:{halves:body.settings?.halves,minutesPerHalf:body.settings?.minutesPerHalf,onField:body.settings?.onField,intervalMinutes:body.settings?.intervalMinutes,priority:body.settings?.priority,minMinutes:body.settings?.minMinutes,maxMinutes:body.settings?.maxMinutes,rotateKeeper:body.settings?.rotateKeeper,keeperIds:body.settings?.keeperIds,fixedPairs:body.settings?.fixedPairs},starters:starterPlayers,substitutes:substitutePlayers,tactics:tactics.map(t=>({player:t.player.name,zone:t.zone,x:t.x,y:t.y})),schedule:body.schedule??[]})
    ].join("\n\n");
    const response=await fetch(endpoint,{method:"POST",headers:{"Authorization":`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"system",content:"Je bent een betrouwbare jeugdvoetbalassistent."},{role:"user",content:prompt}],temperature:0.2})});
    const data=await response.json();
    if(!response.ok){console.error("AI provider error",data);return NextResponse.json({error:"AI-advies is tijdelijk niet beschikbaar. Controleer de AI-sleutel en het ingestelde model."},{status:502});}
    const advice=data.choices?.[0]?.message?.content;
    if(typeof advice!=="string"||!advice.trim())return NextResponse.json({error:"De AI gaf geen bruikbaar advies terug."},{status:502});
    return NextResponse.json({advice:advice.trim()});
  } catch(error){console.error("Match advice error",error);return NextResponse.json({error:"Wedstrijdadvies kon niet worden gemaakt."},{status:500});}
}
