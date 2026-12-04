import { NextResponse } from "next/server";
import { createTeamSession, teamSessionCookieName, teamSessionMaxAge } from "@/lib/team-session";
import prisma from "@/lib/prisma";
import { createHash, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const hashPin = (pin: string, salt: string) => createHash("sha256").update(`${salt}:${pin}`).digest("hex");

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const teamId = Number(body.teamId);
    const pin = String(body.pin ?? "");
    if (!Number.isInteger(teamId) || teamId <= 0 || !/^\d{6}$/.test(pin)) {
      return NextResponse.json({ error: "Kies een team en voer een pincode van 6 cijfers in." }, { status: 400 });
    }
    const team = await prisma.team.findUnique({ where: { id: teamId }, select: { id: true, pinHash: true } });
    if (!team) return NextResponse.json({ error: "Team niet gevonden." }, { status: 404 });
    if (!team.pinHash) return NextResponse.json({ error: "Voor dit team is nog geen pincode ingesteld. Gebruik eerst de eenmalige teaminstelling." }, { status: 409 });

    const lock = await prisma.teamAccessLock.findUnique({ where: { teamId } });
    if (lock?.lockedUntil && lock.lockedUntil > new Date()) {
      return NextResponse.json({ error: "Te veel onjuiste pogingen. Probeer het over 15 minuten opnieuw." }, { status: 429 });
    }

    const [salt, stored] = team.pinHash.split(":");
    const actual = hashPin(pin, salt ?? "");
    const a = Buffer.from(actual);
    const b = Buffer.from(stored ?? "");
    if (!salt || !stored || a.length !== b.length || !timingSafeEqual(a, b)) {
      const failedAttempts = (lock?.failedAttempts ?? 0) + 1;
      await prisma.teamAccessLock.upsert({
        where: { teamId },
        create: { teamId, failedAttempts, lockedUntil: failedAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null },
        update: { failedAttempts, lockedUntil: failedAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null },
      });
      return NextResponse.json({ error: failedAttempts >= 5 ? "Te veel onjuiste pogingen. Probeer het over 15 minuten opnieuw." : "Onjuiste pincode." }, { status: failedAttempts >= 5 ? 429 : 401 });
    }

    await prisma.teamAccessLock.deleteMany({ where: { teamId } });
    const response = NextResponse.json({ ok: true, teamId });
    response.cookies.set(teamSessionCookieName, createTeamSession(teamId), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
      path: "/", maxAge: teamSessionMaxAge,
    });
    return response;
  } catch (error) {
    console.error("Team access error:", error);
    return NextResponse.json({ error: "Inloggen is niet gelukt." }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(teamSessionCookieName, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
