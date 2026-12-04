import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { parentCookieName,verifyParentSession } from "@/lib/parent-session";
export const runtime="nodejs";
async function getParent(){const token=(await cookies()).get(parentCookieName)?.value;const session=verifyParentSession(token);return session?.parentId??null;}
export async function GET(){
 const parentId=await getParent();if(!parentId)return NextResponse.json({error:"Log opnieuw in."},{status:401});
 const links=await prisma.parentPlayer.findMany({where:{parentId},select:{playerId:true,player:{select:{name:true,teamId:true}}}});
 const teamIds=[...new Set(links.map(x=>x.player.teamId))];const polls=await prisma.parentPoll.findMany({where:{teamId:{in:teamIds},active:true,OR:[{closesAt:null},{closesAt:{gt:new Date()}}]},include:{responses:{where:{parentId},select:{playerId:true,answer:true,note:true}}},orderBy:{createdAt:"desc"}});
 return NextResponse.json(polls.map(p=>({...p,eligiblePlayers:links.filter(x=>x.player.teamId===p.teamId).map(x=>({id:x.playerId,name:x.player.name})),myResponses:p.responses})));
}
export async function POST(req:Request){
 try{const parentId=await getParent();if(!parentId)return NextResponse.json({error:"Log opnieuw in."},{status:401});const body=await req.json();const pollId=Number(body.pollId),playerId=Number(body.playerId),answer=String(body.answer??"").trim(),note=String(body.note??"").slice(0,500);
 const link=await prisma.parentPlayer.findUnique({where:{parentId_playerId:{parentId,playerId}}});if(!link)return NextResponse.json({error:"Je hebt geen toegang tot deze speler."},{status:403});
 const poll=await prisma.parentPoll.findFirst({where:{id:pollId,teamId:(await prisma.player.findUnique({where:{id:playerId},select:{teamId:true}}))?.teamId,active:true,OR:[{closesAt:null},{closesAt:{gt:new Date()}}]}});
 if(!poll||!poll.options.includes(answer))return NextResponse.json({error:"Deze poll is gesloten of het antwoord is ongeldig."},{status:400});
 const saved=await prisma.parentPollResponse.upsert({where:{pollId_parentId_playerId:{pollId,parentId,playerId}},create:{pollId,parentId,playerId,answer,note:note||null},update:{answer,note:note||null}});
 return NextResponse.json(saved);
 }catch(e){console.error("Parent poll response",e);return NextResponse.json({error:"Antwoord kon niet worden opgeslagen."},{status:500});}
}
