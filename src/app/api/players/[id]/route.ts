import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(_request: Request,{params}:{params:Promise<{id:string}>}) {
 try { const id=Number((await params).id); if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig speler-ID."},{status:400}); const player=await prisma.player.findUnique({where:{id},select:{id:true,name:true,teamId:true,strengths:true,developmentPoints:true}}); if(!player)return NextResponse.json({error:"Speler niet gevonden."},{status:404}); return NextResponse.json(player); }
 catch(error){console.error(error);return NextResponse.json({error:"Speler kon niet worden opgehaald."},{status:500});}
}
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
 try { const id=Number((await params).id); if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig speler-ID."},{status:400}); const body=await request.json(); const clean=(v:unknown)=>Array.isArray(v)?[...new Set(v.map(x=>String(x).trim()).filter(x=>x.length>0&&x.length<=40))].slice(0,30):undefined; const strengths=clean(body.strengths), developmentPoints=clean(body.developmentPoints); if(!strengths&&!developmentPoints)return NextResponse.json({error:"Geen profielvelden ontvangen."},{status:400}); const player=await prisma.player.update({where:{id},data:{...(strengths?{strengths}:{}),...(developmentPoints?{developmentPoints}:{})},select:{id:true,name:true,teamId:true,strengths:true,developmentPoints:true}}); return NextResponse.json(player); }
 catch(error){console.error(error);return NextResponse.json({error:"Spelersprofiel kon niet worden opgeslagen."},{status:500});}
}