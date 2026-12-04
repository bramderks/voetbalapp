import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(req: Request) {
  try {
    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    const trainings = await prisma.activity.findMany({ where: { type: "TRAINING", teamId }, orderBy: [{ date: "asc" }, { startTime: "asc" }], include: { team: true } });
    return NextResponse.json(trainings);
  } catch (error) {
    console.error("GET /api/training/list error:", error);
    return NextResponse.json({ error: "Trainingen konden niet worden opgehaald." }, { status: 500 });
  }
}
