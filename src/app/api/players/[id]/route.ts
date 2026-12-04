import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Ongeldig speler-ID." }, { status: 400 });
    }

    const player = await prisma.player.findUnique({
      where: { id },
      include: {
        attendance: {
          include: { activity: { select: { id: true, date: true, type: true, locked: true, opponent: true } } },
        },
        matchStats: {
          include: { activity: { select: { id: true, date: true, type: true, locked: true, opponent: true } } },
        },
      },
    });
    if (!player) return NextResponse.json({ error: "Speler niet gevonden." }, { status: 404 });

    const teamActivities = await prisma.activity.findMany({
      where: { teamId: player.teamId, locked: true },
      select: { id: true, date: true, type: true, opponent: true },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });
    const attendanceById = new Map(player.attendance.map((item) => [item.activityId, item.present]));
    const matchStatsById = new Map(player.matchStats.map((item) => [item.activityId, item]));

    const trainings = teamActivities.filter((activity) => activity.type === "TRAINING");
    const matches = teamActivities.filter((activity) => activity.type === "MATCH");
    const trainingPresent = trainings.filter((activity) => attendanceById.get(activity.id) === true).length;
    const matchesPresent = matches.filter((activity) => attendanceById.get(activity.id) === true).length;
    const goals = matches.reduce((sum, activity) => sum + (matchStatsById.get(activity.id)?.goals ?? 0), 0);
    const assists = matches.reduce((sum, activity) => sum + (matchStatsById.get(activity.id)?.assists ?? 0), 0);

    const timeline = teamActivities.map((activity) => {
      const matchStat = matchStatsById.get(activity.id);
      return {
        id: activity.id,
        date: activity.date,
        type: activity.type,
        opponent: activity.opponent,
        attendance: attendanceById.get(activity.id) ?? null,
        goals: activity.type === "MATCH" ? matchStat?.goals ?? 0 : null,
        assists: activity.type === "MATCH" ? matchStat?.assists ?? 0 : null,
      };
    });

    return NextResponse.json({
      id: player.id,
      name: player.name,
      teamId: player.teamId,
      strengths: player.strengths,
      developmentPoints: player.developmentPoints,
      preferredPosition: player.preferredPosition,
      preferredPosition2: player.preferredPosition2,
      isStarPlayer: player.isStarPlayer,
      skillRating: player.skillRating,
      minMatchMinutes: player.minMatchMinutes,
      maxMatchMinutes: player.maxMatchMinutes,
      stats: {
        trainingTotal: trainings.length,
        trainingPresent,
        trainingPercentage: trainings.length ? Math.round((trainingPresent / trainings.length) * 100) : 0,
        matchesTotal: matches.length,
        matchesPresent,
        matchPercentage: matches.length ? Math.round((matchesPresent / matches.length) * 100) : 0,
        goals,
        assists,
      },
      timeline,
    });
  } catch (error) {
    console.error("GET /api/players/[id] error:", error);
    return NextResponse.json({ error: "Spelersprofiel kon niet worden opgehaald." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Ongeldig speler-ID." }, { status: 400 });
    const body = await request.json();
    const clean = (value: unknown) => Array.isArray(value)
      ? [...new Set(value.map((item) => String(item).trim()).filter((item) => item.length > 0 && item.length <= 40))].slice(0, 30)
      : undefined;
    const strengths = clean(body.strengths);
    const developmentPoints = clean(body.developmentPoints);
    const preferredPosition = body.preferredPosition === null || body.preferredPosition === "" ? null : ["KEEPER", "VERDEDIGER", "MIDDENVELDER", "AANVALLER"].includes(body.preferredPosition) ? body.preferredPosition : undefined;
    const requestedPosition2 = body.preferredPosition2 === null || body.preferredPosition2 === "" ? null : ["KEEPER", "VERDEDIGER", "MIDDENVELDER", "AANVALLER"].includes(body.preferredPosition2) ? body.preferredPosition2 : undefined;
    const effectivePosition1 = preferredPosition !== undefined ? preferredPosition : undefined;
    const preferredPosition2 = requestedPosition2 !== undefined && requestedPosition2 !== null && effectivePosition1 !== undefined && requestedPosition2 === effectivePosition1 ? null : requestedPosition2;
    const isStarPlayer = typeof body.isStarPlayer === "boolean" ? body.isStarPlayer : undefined;
    const skillRating = Number.isInteger(body.skillRating) && body.skillRating >= 1 && body.skillRating <= 5 ? body.skillRating : undefined;
    const minMatchMinutes = body.minMatchMinutes === null || body.minMatchMinutes === "" ? null : Number.isInteger(body.minMatchMinutes) && body.minMatchMinutes >= 0 ? body.minMatchMinutes : undefined;
    const maxMatchMinutes = body.maxMatchMinutes === null || body.maxMatchMinutes === "" ? null : Number.isInteger(body.maxMatchMinutes) && body.maxMatchMinutes >= 1 ? body.maxMatchMinutes : undefined;
    if (minMatchMinutes !== undefined && maxMatchMinutes !== undefined && minMatchMinutes !== null && maxMatchMinutes !== null && minMatchMinutes > maxMatchMinutes) return NextResponse.json({ error: "Minimale speeltijd mag niet hoger zijn dan maximale speeltijd." }, { status: 400 });
    if (!strengths && !developmentPoints && preferredPosition === undefined && preferredPosition2 === undefined && isStarPlayer === undefined && skillRating === undefined && minMatchMinutes === undefined && maxMatchMinutes === undefined) return NextResponse.json({ error: "Geen profielvelden ontvangen." }, { status: 400 });

    const existing = await prisma.player.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Speler niet gevonden." }, { status: 404 });
    const player = await prisma.player.update({
      where: { id },
      data: { ...(strengths ? { strengths } : {}), ...(developmentPoints ? { developmentPoints } : {}), ...(preferredPosition !== undefined ? { preferredPosition } : {}), ...(preferredPosition2 !== undefined ? { preferredPosition2 } : {}), ...(isStarPlayer !== undefined ? { isStarPlayer } : {}), ...(skillRating !== undefined ? { skillRating } : {}), ...(minMatchMinutes !== undefined ? { minMatchMinutes } : {}), ...(maxMatchMinutes !== undefined ? { maxMatchMinutes } : {}) },
      select: { id: true, name: true, teamId: true, strengths: true, developmentPoints: true, preferredPosition: true, preferredPosition2: true, isStarPlayer: true, skillRating: true, minMatchMinutes: true, maxMatchMinutes: true },
    });
    return NextResponse.json(player);
  } catch (error) {
    console.error("PATCH /api/players/[id] error:", error);
    return NextResponse.json({ error: "Spelersprofiel kon niet worden opgeslagen." }, { status: 500 });
  }
}
