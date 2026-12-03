import { redirect } from "next/navigation";
export default async function TeamWedstrijdenPage({params}:{params:Promise<{id:string}>}) { const {id}=await params; redirect(`/wedstrijden?teamId=${encodeURIComponent(id)}`); }
