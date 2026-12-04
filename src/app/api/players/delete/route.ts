import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    const body = await req.json();
    const id = Number(body.id);
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Ongeldig speler-ID." }, { status: 400 });
    const result = await prisma.player.deleteMany({ where: { id, teamId } });
    if (!result.count) return NextResponse.json({ error: "Speler niet gevonden in dit team." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/players/delete error:", error);
    return NextResponse.json({ error: "Speler kon niet worden verwijderd." }, { status: 500 });
  }
}
