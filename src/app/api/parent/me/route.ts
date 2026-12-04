import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { parentCookieName,verifyParentSession } from "@/lib/parent-session";
export const runtime="nodejs";
export async function GET(){
 const token=(await cookies()).get(parentCookieName)?.value;const session=verifyParentSession(token);if(!session)return NextResponse.json({error:"Log opnieuw in."},{status:401});
 const parent=await prisma.parentAccount.findUnique({where:{id:session.parentId},include:{links:{include:{player:{include:{team:{select:{id:true,name:true,season:true}}}}}}}});
 if(!parent)return NextResponse.json({error:"Ouderaccount niet gevonden."},{status:404});
 return NextResponse.json({id:parent.id,name:parent.name,phone:parent.phone,children:parent.links.map(x=>({id:x.player.id,name:x.player.name,team:x.player.team}))});
}
