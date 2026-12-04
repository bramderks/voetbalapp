import { NextRequest, NextResponse } from "next/server";
import { verifyTeamSession, teamSessionCookieName, teamSessionMaxAge, createTeamSession } from "@/lib/team-session";
import prisma from "@/lib/prisma";

async function resourceIsInTeam(pathname: string, teamId: number) {
  const match = pathname.match(/^\/api\/(activities|players|match|training|match-plan)\/(\d+)(?:\/.*)?$/);
  if (match) {
    const id = Number(match[2]);
    const resource = match[1];
    if (resource === "players") return Boolean(await prisma.player.findFirst({ where: { id, teamId }, select: { id: true } }));
    if (resource === "activities" || resource === "match" || resource === "training" || resource === "match-plan") {
      const activity = await prisma.activity.findFirst({ where: { id, teamId }, select: { id: true } });
      if (activity) return true;
      if (resource === "match-plan") {
        return Boolean(await prisma.matchPlan.findFirst({ where: { id, activity: { teamId } }, select: { id: true } }));
      }
      return false;
    }
  }

  const statMatch = pathname.match(/^\/api\/match\/stat\/(\d+)$/);
  if (statMatch) return Boolean(await prisma.activity.findFirst({ where: { id: Number(statMatch[1]), teamId, type: "MATCH" }, select: { id: true } }));

  const attendanceMatch = pathname.match(/^\/api\/attendance\/byActivity\/(\d+)$/);
  if (attendanceMatch) return Boolean(await prisma.activity.findFirst({ where: { id: Number(attendanceMatch[1]), teamId }, select: { id: true } }));

  return true;
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/api/teams" || pathname === "/api/team-access" || pathname === "/api/team-access/setup" || pathname === "/api/activities/lock" || pathname.startsWith("/api/parent-auth/") || pathname.startsWith("/api/parent/")) return NextResponse.next();

  const session = verifyTeamSession(request.cookies.get(teamSessionCookieName)?.value);
  if (!session) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Je teamsessie is verlopen. Kies je team en voer de pincode opnieuw in." }, { status: 401 });
    const url = new URL("/", request.url);
    const match = pathname.match(/^\/team\/(\d+)/);
    if (match) url.searchParams.set("teamId", match[1]);
    return NextResponse.redirect(url);
  }

  const teamPage = pathname.match(/^\/team\/(\d+)/);
  if (teamPage && Number(teamPage[1]) !== session.teamId) return NextResponse.redirect(new URL(`/team/${session.teamId}`, request.url));

  const statsTeam = pathname.match(/^\/api\/stats\/(\d+)$/);
  const pathTeamId = statsTeam ? Number(statsTeam[1]) : null;
  const queryTeamId = searchParams.get("teamId");
  const requiresExplicitTeam = ["/api/players", "/api/match", "/api/training", "/api/activities/list"].includes(pathname);
  if (pathname === "/api/activities" && searchParams.has("id")) {
    const activityId = Number(searchParams.get("id"));
    const activity = await prisma.activity.findFirst({ where: { id: activityId, teamId: session.teamId }, select: { id: true } });
    if (!activity) return NextResponse.json({ error: "Activiteit hoort niet bij dit team." }, { status: 404 });
  }
  if (requiresExplicitTeam && !queryTeamId) return NextResponse.json({ error: "Een teamfilter is verplicht." }, { status: 400 });
  if ((queryTeamId && Number(queryTeamId) !== session.teamId) || (pathTeamId && pathTeamId !== session.teamId)) {
    return pathname.startsWith("/api/") ? NextResponse.json({ error: "Geen toegang tot dit team." }, { status: 403 }) : NextResponse.redirect(new URL(`/team/${session.teamId}`, request.url));
  }

  if (pathname.startsWith("/api/")) {
    try {
      if (!await resourceIsInTeam(pathname, session.teamId)) return NextResponse.json({ error: "Gegevens niet gevonden voor dit team." }, { status: 404 });
      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
        const body = await request.clone().json().catch(() => null);
        if (body && body.teamId !== undefined && Number(body.teamId) !== session.teamId) {
          return NextResponse.json({ error: "Geen toegang tot dit team." }, { status: 403 });
        }
        if (pathname === "/api/activities" && body?.id !== undefined) {
          const activity = await prisma.activity.findFirst({ where: { id: Number(body.id), teamId: session.teamId }, select: { id: true } });
          if (!activity) return NextResponse.json({ error: "Activiteit hoort niet bij dit team." }, { status: 403 });
        }
        if (pathname === "/api/players" && request.method === "DELETE" && body?.id !== undefined) {
          const player = await prisma.player.findFirst({ where: { id: Number(body.id), teamId: session.teamId }, select: { id: true } });
          if (!player) return NextResponse.json({ error: "Speler hoort niet bij dit team." }, { status: 403 });
        }
        if (body?.activityId !== undefined) {
          const activity = await prisma.activity.findFirst({ where: { id: Number(body.activityId), teamId: session.teamId }, select: { id: true } });
          if (!activity) return NextResponse.json({ error: "Activiteit hoort niet bij dit team." }, { status: 403 });
        }
        if (pathname === "/api/players/delete" && body?.id !== undefined) {
          const player = await prisma.player.findFirst({ where: { id: Number(body.id), teamId: session.teamId }, select: { id: true } });
          if (!player) return NextResponse.json({ error: "Speler hoort niet bij dit team." }, { status: 403 });
        }
        if (body?.playerId !== undefined) {
          const player = await prisma.player.findFirst({ where: { id: Number(body.playerId), teamId: session.teamId }, select: { id: true } });
          if (!player) return NextResponse.json({ error: "Speler hoort niet bij dit team." }, { status: 403 });
        }
      }
    } catch (error) {
      console.error("Team authorization check failed:", error);
      return NextResponse.json({ error: "Toegangscontrole kon niet worden uitgevoerd." }, { status: 500 });
    }
  }

  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set("x-voetbalapp-team-id", String(session.teamId));
  const response = NextResponse.next({ request: { headers: forwardedHeaders } });
  response.cookies.set(teamSessionCookieName, createTeamSession(session.teamId), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: teamSessionMaxAge,
  });
  return response;
}

export const config = {
  matcher: ["/team/:path*", "/api/:path*"],
};
