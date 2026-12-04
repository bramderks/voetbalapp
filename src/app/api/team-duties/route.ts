import {NextResponse} from "next/server";import prisma from "@/lib/prisma";export const runtime="nodejs";
export async function GET(req:Request){const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});const rows=await prisma.teamDutyAssignment.findMany({where:{teamId},include:{parent:{select:{name:true,phone:true,links:{where:{player:{teamId}},select:{player:{select:{name:true}}}}}},activity:{select:{id:true,date:true,startTime:true,opponent:true}}},orderBy:{activity:{date:"asc"}}});return NextResponse.json(rows);}
export async function POST(req:Request){try{const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});
 const matches=await prisma.activity.findMany({where:{teamId,type:"MATCH",date:{gte:new Date().toISOString().slice(0,10)}},orderBy:[{date:"asc"},{startTime:"asc"}],select:{id:true,date:true,opponent:true}});
 const families=await prisma.parentAccount.findMany({where:{links:{some:{player:{teamId}}}},select:{id:true,name:true,links:{where:{player:{teamId}},select:{player:{select:{name:true}}}}}});
 if(families.length<2)return NextResponse.json({error:"Koppel eerst minimaal twee ouderaccounts aan spelers om een schema te maken."},{status:400});
 const previous=await prisma.teamDutyAssignment.findMany({where:{teamId,activity:{date:{lt:new Date().toISOString().slice(0,10)}}},select:{parentId:true}});
 const counts=new Map<number,number>();for(const a of previous)counts.set(a.parentId,(counts.get(a.parentId)||0)+1);
 const futureIds=matches.map(m=>m.id);if(futureIds.length)await prisma.teamDutyAssignment.deleteMany({where:{teamId,activityId:{in:futureIds}}});
 const assignments:{teamId:number;activityId:number;parentId:number;dutyType:string}[]=[];
 const dutyTypes=["WASH","RIDE_1","RIDE_2"];
 for(const match of matches){const used=new Set<number>();for(const dutyType of dutyTypes){const available=families.filter(f=>!used.has(f.id)).sort((a,b)=>(counts.get(a.id)||0)-(counts.get(b.id)||0)||a.id-b.id);const chosen=available[0];if(!chosen)continue;used.add(chosen.id);counts.set(chosen.id,(counts.get(chosen.id)||0)+1);assignments.push({teamId,activityId:match.id,parentId:chosen.id,dutyType});}}
 if(assignments.length)await prisma.teamDutyAssignment.createMany({data:assignments});
 const rows=await prisma.teamDutyAssignment.findMany({where:{teamId},include:{parent:{select:{name:true,phone:true,links:{where:{player:{teamId}},select:{player:{select:{name:true}}}}}},activity:{select:{id:true,date:true,startTime:true,opponent:true}}},orderBy:{activity:{date:"asc"}}});
 return NextResponse.json({matches:matches.length,assignments:rows,families:families.length});
 }catch(e){console.error("Duty schedule",e);return NextResponse.json({error:"Was- en rijschema kon niet worden gegenereerd."},{status:500});}}
