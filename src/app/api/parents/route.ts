import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const runtime="nodejs";
function phone(value:string){return value.replace(/[\s().-]/g,"").replace(/^00/,"+");}
export async function GET(req:Request){
 const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});
 const links=await prisma.parentPlayer.findMany({where:{player:{teamId}},include:{parent:true,player:{select:{id:true,name:true}}},orderBy:{parent:{phone:"asc"}}});
 return NextResponse.json(links.map(x=>({parentId:x.parentId,playerId:x.playerId,phone:x.parent.phone,name:x.parent.name,player:x.player})));
}
export async function POST(req:Request){
 try{
 const teamId=Number(req.headers.get("x-voetbalapp-team-id"));if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});
 const body=await req.json();const mobile=phone(String(body.phone??""));const playerId=Number(body.playerId);const name=String(body.name??"").trim();
 if(!/^\+[1-9]\d{7,14}$/.test(mobile)||!Number.isInteger(playerId))return NextResponse.json({error:"Vul een geldig mobiel nummer en speler in."},{status:400});
 const player=await prisma.player.findFirst({where:{id:playerId,teamId},select:{id:true}});if(!player)return NextResponse.json({error:"Speler hoort niet bij dit team."},{status:404});
 const parent=await prisma.parentAccount.upsert({where:{phone:mobile},create:{phone:mobile,name:name||null},update:name?{name}:{}});const link=await prisma.parentPlayer.upsert({where:{parentId_playerId:{parentId:parent.id,playerId}},create:{parentId:parent.id,playerId},update:{}});
 return NextResponse.json({parentId:parent.id,playerId:link.playerId,phone:parent.phone,name:parent.name},{status:201});
 }catch(e){console.error("Parent link",e);return NextResponse.json({error:"Ouder kon niet worden gekoppeld."},{status:500});}
}
export async function DELETE(req:Request){
 try{const teamId=Number(req.headers.get("x-voetbalapp-team-id"));const body=await req.json();const playerId=Number(body.playerId);const parentId=Number(body.parentId);if(!teamId)return NextResponse.json({error:"Teamtoegang ontbreekt."},{status:401});
 const link=await prisma.parentPlayer.findFirst({where:{parentId,playerId,player:{teamId}}});if(!link)return NextResponse.json({error:"Koppeling niet gevonden."},{status:404});await prisma.parentPlayer.delete({where:{parentId_playerId:{parentId,playerId}}});return NextResponse.json({ok:true});}
 catch(e){console.error(e);return NextResponse.json({error:"Koppeling verwijderen is niet gelukt."},{status:500});}
}
