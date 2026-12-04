import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const date = String(body.date ?? "");
    const startTime = String(body.startTime ?? "");
    const endTime = String(body.endTime ?? "");
    const opponent =
      typeof body.opponent === "string" && body.opponent.trim()
        ? body.opponent.trim()
        : null;

    const home =
      typeof body.home === "boolean"
        ? body.home
        : null;

    const teamId = Number(req.headers.get("x-voetbalapp-team-id"));
    if (!Number.isInteger(teamId) || teamId <= 0) return NextResponse.json({ error: "Teamtoegang ontbreekt." }, { status: 401 });
    if (body.teamId !== undefined && Number(body.teamId) !== teamId) return NextResponse.json({ error: "Geen toegang tot dit team." }, { status: 403 });

    if (!date || !startTime || !endTime) {
      return NextResponse.json(
        {
          error: "Datum, begintijd en eindtijd zijn verplicht.",
        },
        { status: 400 }
      );
    }

    const team = await prisma.team.findUnique({
      where: {
        id: teamId,
      },
    });

    if (!team) {
      return NextResponse.json(
        {
          error: "Team niet gevonden.",
        },
        { status: 404 }
      );
    }

    const match = await prisma.activity.create({
      data: {
        type: "MATCH",
        date,
        startTime,
        endTime,
        opponent,
        home,
        teamId,
      },
    });

    return NextResponse.json(match, { status: 201 });
  } catch (error) {
    console.error("POST /api/match/create error:", error);

    return NextResponse.json(
      {
        error: "Wedstrijd kon niet worden aangemaakt.",
      },
      { status: 500 }
    );
  }
}