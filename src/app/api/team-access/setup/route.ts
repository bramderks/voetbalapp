import { NextResponse } from "next/server";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const setupSecret = process.env.TEAM_PIN_SETUP_SECRET;
    const supplied = String(body.setupSecret ?? "");
    if (!setupSecret || !supplied) return NextResponse.json({ error: "Eenmalige instelcode ontbreekt." }, { status: 403 });
    const a = Buffer.from(supplied);
    const b = Buffer.from(setupSecret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Onjuiste instelcode." }, { status: 403 });

    const teamId = Number(body.teamId);
    const pin = String(body.pin ?? "");
    if (!Number.isInteger(teamId) || teamId <= 0 || !/^\d{6}$/.test(pin)) return NextResponse.json({ error: "Team en een pincode van 6 cijfers zijn verplicht." }, { status: 400 });
    const salt = randomBytes(16).toString("hex");
    const pinHash = `${salt}:${createHash("sha256").update(`${salt}:${pin}`).digest("hex")}`;
    const result = await prisma.team.updateMany({ where: { id: teamId, pinHash: null }, data: { pinHash } });
    if (result.count !== 1) return NextResponse.json({ error: "Team bestaat niet of heeft al een pincode. Gebruik de wijzigprocedure." }, { status: 409 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Team PIN setup error:", error);
    return NextResponse.json({ error: "Pincode instellen is niet gelukt." }, { status: 500 });
  }
}
