import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MIN_PLAYERS = 5, MAX_PLAYERS = 11, MAX_BENCH = 5;
const VALID_ZONES = new Set(["FIELD", "BENCH", "POOL"]);
type PositionInput = { playerId: number; zone: "FIELD" | "BENCH" | "POOL"; x: number; y: number; benchSlot: number | null };
async function getMatch(id: number) {
  return prisma.activity.findFirst({ where: { id, type: "MATCH" }, select: { id: true, teamId: true, tacticPlayerCount: true, tactics: { select: { playerId: true, zone: true, x: true, y: true, benchSlot: true } } } });
}
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Ongeldig wedstrijd-ID." }, { status: 400 });
    const match = await getMatch(id);
    if (!match) return NextResponse.json({ error: "Wedstrijd niet gevonden." }, { status: 404 });
    return NextResponse.json({ playerCount: Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, match.tacticPlayerCount)), positions: match.tactics });
  } catch (error) { console.error(error); return NextResponse.json({ error: "Tactiek kon niet worden geladen." }, { status: 500 }); }
}
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const id = Number((await params).id), body = await request.json().catch(() => null);
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: "Ongeldig wedstrijd-ID." }, { status: 400 });
    const count = body?.playerCount, rawPositions = body?.positions;
    if (!Number.isInteger(count) || count < MIN_PLAYERS || count > MAX_PLAYERS || !Array.isArray(rawPositions)) return NextResponse.json({ error: "Ongeldige tactiekgegevens." }, { status: 400 });
    const match = await getMatch(id);
    if (!match) return NextResponse.json({ error: "Wedstrijd niet gevonden." }, { status: 404 });
    const players = await prisma.player.findMany({ where: { teamId: match.teamId }, select: { id: true } });
    const allowed = new Set(players.map(p => p.id)), seen = new Set<number>();
    const positions: PositionInput[] = [];
    for (const p of rawPositions) {
      if (!Number.isInteger(p?.playerId) || seen.has(p.playerId) || !allowed.has(p.playerId) || !VALID_ZONES.has(p.zone)) continue;
      const zone = p.zone as PositionInput["zone"];
      positions.push({ playerId: p.playerId, zone, x: Number.isFinite(p.x) ? Math.max(0, Math.min(100, p.x)) : 50, y: Number.isFinite(p.y) ? Math.max(0, Math.min(100, p.y)) : 50, benchSlot: zone === "BENCH" && (Number.isInteger(p.benchSlot) && p.benchSlot >= 1 && p.benchSlot <= MAX_BENCH) ? p.benchSlot : null });
      seen.add(p.playerId);
    }
    if (positions.filter(p => p.zone === "FIELD").length !== count) return NextResponse.json({ error: `Er moeten precies ${count} spelers op het veld staan.` }, { status: 400 });
    const bench = positions.filter(p => p.zone === "BENCH");
    if (bench.length > MAX_BENCH || new Set(bench.map(p => p.benchSlot)).size !== bench.length || bench.some(p => p.benchSlot === null)) return NextResponse.json({ error: "Er mogen maximaal vijf wissels met unieke bankplekken zijn." }, { status: 400 });
    await prisma.$transaction(async tx => {
      await tx.activity.update({ where: { id }, data: { tacticPlayerCount: count } });
      await tx.tacticPosition.deleteMany({ where: { activityId: id } });
      if (positions.length) await tx.tacticPosition.createMany({ data: positions.map(p => ({ activityId: id, ...p })) });
    });
    return NextResponse.json({ success: true, playerCount: count, positions });
  } catch (error) { console.error(error); return NextResponse.json({ error: "Tactiek kon niet worden opgeslagen." }, { status: 500 }); }
}
