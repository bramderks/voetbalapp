import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(req: Request) {
  try {
    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    const { searchParams } = new URL(req.url);
    const activityIdParam = searchParams.get("activityId");
    const playerIdParam = searchParams.get("playerId");
    const activityId = activityIdParam ? Number(activityIdParam) : undefined;
    const playerId = playerIdParam ? Number(playerIdParam) : undefined;
    if ((activityId !== undefined && (!Number.isInteger(activityId) || activityId <= 0)) || (playerId !== undefined && (!Number.isInteger(playerId) || playerId <= 0))) {
      return NextResponse.json({ error: "Ongeldige activityId of playerId." }, { status: 400 });
    }
    const rows = await prisma.attendance.findMany({
      where: { ...(activityId !== undefined ? { activityId } : {}), ...(playerId !== undefined ? { playerId } : {}), activity: { teamId }, player: { teamId } },
      include: { player: true, activity: true },
      orderBy: [{ activity: { date: "asc" } }, { player: { name: "asc" } }],
    });
    return NextResponse.json(rows);
  } catch (error) {
    console.error("GET /api/attendance/all error:", error);
    return NextResponse.json({ error: "Aanwezigheid kon niet worden opgehaald." }, { status: 500 });
  }
}
