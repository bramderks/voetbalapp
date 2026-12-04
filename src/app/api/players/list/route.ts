import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(req: Request) {
  try {
    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    const players = await prisma.player.findMany({ where: { teamId }, orderBy: { name: "asc" } });
    return NextResponse.json(players);
  } catch (error) {
    console.error("GET /api/players/list error:", error);
    return NextResponse.json({ error: "Spelers konden niet worden opgehaald." }, { status: 500 });
  }
}
