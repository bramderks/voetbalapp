import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import prisma from "@/lib/prisma";
import { createParentSession,parentCookieName,parentSessionMaxAge } from "@/lib/parent-session";
export const runtime="nodejs";
function normalize(phone:string){return phone.replace(/[\s().-]/g,"").replace(/^00/,"+");}
function hash(code:string){const secret=process.env.TEAM_SESSION_SECRET;if(!secret||secret.length<32)throw new Error("Session secret ontbreekt");return createHmac("sha256",secret).update(code).digest("hex");}
export async function POST(req:Request){
 try{
  const body=await req.json();const phone=normalize(String(body.phone??""));const code=String(body.code??"");
  if(!/^\+[1-9]\d{7,14}$/.test(phone)||!/^\d{6}$/.test(code))return NextResponse.json({error:"Controleer je mobiele nummer en de 6-cijferige code."},{status:400});
  const challenge=await prisma.parentOtp.findFirst({where:{phone,consumedAt:null,expiresAt:{gt:new Date()}},orderBy:{createdAt:"desc"}});
  if(!challenge||challenge.attempts>=5)return NextResponse.json({error:"De code is verlopen of ongeldig. Vraag een nieuwe code aan."},{status:401});
  const expected=Buffer.from(challenge.codeHash),actual=Buffer.from(hash(code));
  if(expected.length!==actual.length||!timingSafeEqual(expected,actual)){await prisma.parentOtp.update({where:{id:challenge.id},data:{attempts:{increment:1}}});return NextResponse.json({error:"De verificatiecode klopt niet."},{status:401});}
  const parent=await prisma.parentAccount.findUnique({where:{phone},select:{id:true}});
  if(!parent)return NextResponse.json({error:"Ouderaccount niet gevonden."},{status:404});
  await prisma.parentOtp.update({where:{id:challenge.id},data:{consumedAt:new Date()}});
  const response=NextResponse.json({ok:true});
  response.cookies.set(parentCookieName,createParentSession(parent.id),{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:parentSessionMaxAge});
  return response;
 }catch(e){console.error("Parent OTP verify",e);return NextResponse.json({error:"Inloggen is niet gelukt."},{status:500});}
}
