import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
export default async function LegacyTrainingRegistration({searchParams}:{searchParams:Promise<{id?:string}>}) {
 const {id}=await searchParams; const activityId=Number(id);
 if(!Number.isInteger(activityId)||activityId<=0)notFound();
 const activity=await prisma.activity.findUnique({where:{id:activityId},select:{id:true,type:true}});
 if(!activity||activity.type!=="TRAINING")notFound();
 redirect(`/trainingen/${activity.id}`);
}
