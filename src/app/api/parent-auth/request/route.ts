import { NextResponse } from "next/server";
import { createHmac, randomInt } from "node:crypto";
import prisma from "@/lib/prisma";
export const runtime="nodejs";
function hash(code:string){const secret=process.env.TEAM_SESSION_SECRET;if(!secret||secret.length<32)throw new Error("Session secret ontbreekt");return createHmac("sha256",secret).update(code).digest("hex");}
function normalize(phone:string){return phone.replace(/[\s().-]/g,"").replace(/^00/,"+");}
export async function POST(req:Request){
 try{
  const body=await req.json(); const phone=normalize(String(body.phone??""));
  if(!/^\+[1-9]\d{7,14}$/.test(phone))return NextResponse.json({error:"Vul een mobiel nummer in met landcode, bijvoorbeeld +31612345678."},{status:400});
  const parent=await prisma.parentAccount.findUnique({where:{phone},select:{id:true}});
  if(!parent)return NextResponse.json({error:"Dit nummer is nog niet aan een speler gekoppeld. Neem contact op met de trainer."},{status:404});
  const recent=await prisma.parentOtp.findFirst({where:{phone,createdAt:{gt:new Date(Date.now()-60_000)}}});
  if(recent)return NextResponse.json({error:"Er is zojuist al een code aangevraagd. Wacht een minuut."},{status:429});
  const sid=process.env.TWILIO_ACCOUNT_SID, token=process.env.TWILIO_AUTH_TOKEN, from=process.env.TWILIO_FROM_NUMBER;
  if(!sid||!token||!from)return NextResponse.json({error:"Sms-verificatie is nog niet geconfigureerd. De beheerder moet de sms-provider koppelen."},{status:503});
  const code=String(randomInt(100000,1000000));
  await prisma.parentOtp.create({data:{phone,codeHash:hash(code),expiresAt:new Date(Date.now()+5*60_000)}});
  const params=new URLSearchParams({To:phone,From:from,Body:`Je inlogcode voor de SCE Voetbalapp is ${code}. Deze code is 5 minuten geldig.`});
  const response=await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,{method:"POST",headers:{Authorization:"Basic "+Buffer.from(sid+":"+token).toString("base64"),"Content-Type":"application/x-www-form-urlencoded"},body:params});
  if(!response.ok){console.error("SMS provider rejected parent OTP",response.status);return NextResponse.json({error:"De sms kon niet worden verzonden. Probeer het later opnieuw."},{status:502});}
  return NextResponse.json({ok:true});
 }catch(e){console.error("Parent OTP request",e);return NextResponse.json({error:"Inlogcode aanvragen is niet gelukt."},{status:500});}
}
