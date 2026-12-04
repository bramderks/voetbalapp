import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const teamId = Number(searchParams.get("teamId"));
    if (!Number.isInteger(teamId) || teamId <= 0) {
      return NextResponse.json({ error: "Ongeldig teamId." }, { status: 400 });
    }

    const [players, activities] = await Promise.all([
      prisma.player.findMany({
        where: { teamId },
        orderBy: { name: "asc" },
      }),
      prisma.activity.findMany({
        where: { teamId, locked: true },
        select: {
          id: true,
          type: true,
          attendance: { select: { playerId: true, present: true } },
          matchStats: { select: { playerId: true, goals: true, assists: true } },
        },
      }),
    ]);

    const trainingTotal = activities.filter((activity) => activity.type === "TRAINING").length;
    const matchTotal = activities.filter((activity) => activity.type === "MATCH").length;
    const stats = new Map<number, { trainingPresent: number; matchPresent: number; goals: number; assists: number }>();
    for (const player of players) stats.set(player.id, { trainingPresent: 0, matchPresent: 0, goals: 0, assists: 0 });

    for (const activity of activities) {
      for (const attendance of activity.attendance) {
        if (!attendance.present) continue;
        const current = stats.get(attendance.playerId);
        if (!current) continue;
        if (activity.type === "TRAINING") current.trainingPresent += 1;
        if (activity.type === "MATCH") current.matchPresent += 1;
      }
      if (activity.type === "MATCH") {
        for (const stat of activity.matchStats) {
          const current = stats.get(stat.playerId);
          if (!current) continue;
          current.goals += stat.goals;
          current.assists += stat.assists;
        }
      }
    }

    return NextResponse.json(players.map((player) => {
      const current = stats.get(player.id)!;
      return {
        ...player,
        stats: {
          ...current,
          trainingTotal,
          matchTotal,
          trainingPercentage: trainingTotal ? Math.round((current.trainingPresent / trainingTotal) * 100) : 0,
          matchPercentage: matchTotal ? Math.round((current.matchPresent / matchTotal) * 100) : 0,
        },
      };
    }));
  } catch (error) {
    console.error("GET /api/teamPlayers error:", error);
    return NextResponse.json({ error: "Spelers konden niet worden opgehaald." }, { status: 500 });
  }
}
