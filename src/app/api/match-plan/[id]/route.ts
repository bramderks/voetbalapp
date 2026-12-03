import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(_request: Request,{params}:{params:Promise<{id:string}>}) {
 try { const id=Number((await params).id); if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig wedstrijd-ID."},{status:400}); const match=await prisma.activity.findFirst({where:{id,type:"MATCH"},select:{matchPlan:true}}); if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404}); return NextResponse.json(match.matchPlan??{settings:null,schedule:[]}); }
 catch(error){console.error(error);return NextResponse.json({error:"Wedstrijddagplan kon niet worden geladen."},{status:500});}
}
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}) {
 try { const id=Number((await params).id); if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig wedstrijd-ID."},{status:400}); const body=await request.json(); if(!body?.settings||!Array.isArray(body.schedule))return NextResponse.json({error:"Ongeldig wedstrijddagplan."},{status:400}); const match=await prisma.activity.findFirst({where:{id,type:"MATCH"},select:{id:true}}); if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404}); const plan=await prisma.matchPlan.upsert({where:{activityId:id},create:{activityId:id,settings:body.settings,schedule:body.schedule},update:{settings:body.settings,schedule:body.schedule}}); return NextResponse.json(plan); }
 catch(error){console.error(error);return NextResponse.json({error:"Wedstrijddagplan kon niet worden opgeslagen."},{status:500});}
}