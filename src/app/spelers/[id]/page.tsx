import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
export default async function LegacyPlayerRedirect({params}:{params:Promise<{id:string}>}) {
 const {id}=await params; const playerId=Number(id);
 if(!Number.isInteger(playerId)||playerId<=0)notFound();
 const player=await prisma.player.findUnique({where:{id:playerId},select:{id:true,teamId:true}});
 if(!player)notFound();
 redirect(`/team/${player.teamId}/spelers/${player.id}`);
}
