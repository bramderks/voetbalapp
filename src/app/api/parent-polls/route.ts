import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const runtime="nodejs";
export async function GET(req:Request){const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});const polls=await prisma.parentPoll.findMany({where:{teamId},include:{responses:{include:{parent:{select:{phone:true,name:true}},player:{select:{name:true}}}}},orderBy:{createdAt:"desc"}});return NextResponse.json(polls);}
export async function POST(req:Request){
 try{const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});const b=await req.json();const title=String(b.title??"").trim();const options: string[] = Array.isArray(b.options) ? [...new Set<string>(b.options.map((x: unknown) => String(x).trim()).filter((value: string) => value.length > 0))].slice(0, 10) : [];
 if(!title||title.length>120||options.length<2)return NextResponse.json({error:"Vul een titel en minimaal twee antwoordopties in."},{status:400});
 const activityId=b.activityId?Number(b.activityId):null;if(activityId&&!await prisma.activity.findFirst({where:{id:activityId,teamId},select:{id:true}}))return NextResponse.json({error:"Activiteit hoort niet bij dit team."},{status:404});
 const poll=await prisma.parentPoll.create({data:{teamId,title,description:String(b.description??"").slice(0,500)||null,type:String(b.type??"CUSTOM"),activityId,options,closesAt:b.closesAt?new Date(b.closesAt):null}});
 return NextResponse.json(poll,{status:201});
 }catch(e){console.error("Create parent poll",e);return NextResponse.json({error:"Poll kon niet worden aangemaakt."},{status:500});}
}
export async function PATCH(req:Request){const teamId=Number(req.headers.get("x-voetbalapp-team-id"));const b=await req.json();const id=Number(b.id);const poll=await prisma.parentPoll.updateMany({where:{id,teamId},data:{active:Boolean(b.active)}});return NextResponse.json({ok:poll.count===1});}
