import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    if (!name || name.length > 80) return NextResponse.json({ error: "Vul een geldige spelersnaam in." }, { status: 400 });
    const player = await prisma.player.create({ data: { name, teamId } });
    return NextResponse.json(player, { status: 201 });
  } catch (error) {
    console.error("POST /api/players/create error:", error);
    return NextResponse.json({ error: "Speler kon niet worden aangemaakt." }, { status: 500 });
  }
}
