import { NextResponse } from "next/server";
import { createTeamSession, teamSessionCookieName, teamSessionMaxAge } from "@/lib/team-session";
import prisma from "@/lib/prisma";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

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

    const [salt, stored] = team.pinHash.split(":");
    const actual = hashPin(pin, salt ?? "");
    const a = Buffer.from(actual);
    const b = Buffer.from(stored ?? "");
    if (!salt || !stored || a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Onjuiste pincode." }, { status: 401 });
    }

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
