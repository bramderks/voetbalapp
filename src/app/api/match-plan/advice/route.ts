import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request:Request) {
  try {
    const body=await request.json();
    const matchId=Number(body?.matchId);
    if(!Number.isInteger(matchId)||matchId<=0)return NextResponse.json({error:"Selecteer een geldige wedstrijd."},{status:400});
    const match=await prisma.activity.findFirst({where:{id:matchId,type:"MATCH"},include:{team:true}});
    if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404});
    const players=await prisma.player.findMany({where:{teamId:match.teamId},select:{id:true,name:true,strengths:true,developmentPoints:true}});
    const selected=new Set<number>([...(Array.isArray(body.starters)?body.starters:[]),...(Array.isArray(body.substitutes)?body.substitutes:[])]);
    const relevant=players.filter(p=>selected.has(p.id));
    const key=process.env.AI_GATEWAY_API_KEY;
    const openAiKey=process.env.OPENAI_API_KEY;
    if(!key&&!openAiKey)return NextResponse.json({error:"AI is nog niet gekoppeld. Voeg AI_GATEWAY_API_KEY of OPENAI_API_KEY toe aan de Vercel-omgevingsvariabelen om wedstrijdadvies te activeren."},{status:503});
    const gateway=Boolean(key);
    const endpoint=gateway?"https://ai-gateway.vercel.sh/v1/chat/completions":"https://api.openai.com/v1/chat/completions";
    const model=process.env.AI_MODEL||(gateway?"openai/gpt-5.4-mini":"gpt-5.4-mini");
    const prompt=[
      "Je bent een ervaren jeugdvoetbaltrainer en assistent-coach. Schrijf in het Nederlands.",
      "Geef praktisch, positief en ontwikkelingsgericht wedstrijdadvies. De trainer beslist altijd zelf.",
      "Gebruik uitsluitend de aangeleverde gegevens. Verzin geen vaardigheden of wedstrijdinformatie.",
      "Analyseer de sterke punten en ontwikkelpunten van spelers, de gekozen basis en wissels, wedstrijdduur, aantal spelers, prioriteit en vaste wisselcombinaties.",
      "Geef een korte analyse, 3 concrete aandachtspunten, advies over wissels en speeltijd, en 1-2 ontwikkeltips. Als een veld leeg is, benoem dat niet als tekortkoming.",
      JSON.stringify({team:match.team.name,opponent:match.opponent,date:match.date,format:{halves:body.settings?.halves,minutesPerHalf:body.settings?.minutesPerHalf,onField:body.settings?.onField,intervalMinutes:body.settings?.intervalMinutes,priority:body.settings?.priority,minMinutes:body.settings?.minMinutes,maxMinutes:body.settings?.maxMinutes,rotateKeeper:body.settings?.rotateKeeper,keeperIds:body.settings?.keeperIds,fixedPairs:body.settings?.fixedPairs},starters:(body.starters??[]).map((id:number)=>relevant.find(p=>p.id===id)).filter(Boolean),substitutes:(body.substitutes??[]).map((id:number)=>relevant.find(p=>p.id===id)).filter(Boolean),schedule:body.schedule??[]})
    ].join("\n\n");
    const response=await fetch(endpoint,{method:"POST",headers:{"Authorization":`Bearer ${key??openAiKey}`,"Content-Type":"application/json"},body:JSON.stringify({model,messages:[{role:"system",content:"Je bent een betrouwbare jeugdvoetbalassistent."},{role:"user",content:prompt}],temperature:0.2})});
    const data=await response.json();
    if(!response.ok){console.error("AI provider error",data);return NextResponse.json({error:"AI-advies is tijdelijk niet beschikbaar. Controleer de AI-sleutel en het ingestelde model."},{status:502});}
    const advice=data.choices?.[0]?.message?.content;
    if(typeof advice!=="string"||!advice.trim())return NextResponse.json({error:"De AI gaf geen bruikbaar advies terug."},{status:502});
    return NextResponse.json({advice:advice.trim()});
  } catch(error){console.error("Match advice error",error);return NextResponse.json({error:"Wedstrijdadvies kon niet worden gemaakt."},{status:500});}
}
