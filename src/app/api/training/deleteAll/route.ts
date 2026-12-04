import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const runtime = "nodejs";
export async function DELETE(request: Request) {
  const teamId = Number(request.headers.get("x-voetbalapp-team-id"));
  if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
  const result = await prisma.activity.deleteMany({ where: { type: "TRAINING", teamId } });
  return NextResponse.json({ ok: true, deleted: result.count });
}
