import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(_request: Request,{params}:{params:Promise<{id:string}>}) {
  try {
    const id=Number((await params).id);
    if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig wedstrijd-ID."},{status:400});
    const match=await prisma.activity.findFirst({where:{id,type:"MATCH"},select:{matchPlan:true}});
    if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404});
    const plan=match.matchPlan;
    if(!plan)return NextResponse.json({settings:null,schedule:[],starters:[],substitutes:[],keeperPlayerId:null,advice:""});
    const stored=plan.settings as Record<string,unknown>;
    const {starters=[],substitutes=[],keeperPlayerId=null,advice="",...settings}=stored;
    return NextResponse.json({settings,schedule:plan.schedule,starters,substitutes,keeperPlayerId,advice,updatedAt:plan.updatedAt});
  } catch(error){console.error(error);return NextResponse.json({error:"Wedstrijddagplan kon niet worden geladen."},{status:500});}
}
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}) {
  try {
    const id=Number((await params).id);
    if(!Number.isInteger(id)||id<=0)return NextResponse.json({error:"Ongeldig wedstrijd-ID."},{status:400});
    const body=await request.json();
    if(!body?.settings||!Array.isArray(body?.schedule))return NextResponse.json({error:"Ongeldig wedstrijddagplan."},{status:400});
    const match=await prisma.activity.findFirst({where:{id,type:"MATCH"},select:{id:true}});
    if(!match)return NextResponse.json({error:"Wedstrijd niet gevonden."},{status:404});
    const settings={...body.settings,starters:Array.isArray(body.starters)?body.starters:[],substitutes:Array.isArray(body.substitutes)?body.substitutes:[],keeperPlayerId:body.keeperPlayerId??null,advice:typeof body.advice==="string"?body.advice:""};
    const plan=await prisma.matchPlan.upsert({where:{activityId:id},create:{activityId:id,settings,schedule:body.schedule},update:{settings,schedule:body.schedule}});
    return NextResponse.json({id:plan.id,updatedAt:plan.updatedAt});
  } catch(error){console.error(error);return NextResponse.json({error:"Wedstrijddagplan kon niet worden opgeslagen."},{status:500});}
}
