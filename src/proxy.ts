import { NextRequest, NextResponse } from "next/server";
import { verifyTeamSession, teamSessionCookieName, teamSessionMaxAge, createTeamSession } from "@/lib/team-session";

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/api/teams" || pathname === "/api/team-access" || pathname === "/api/team-access/setup") return NextResponse.next();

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

  const queryTeamId = searchParams.get("teamId");
  if (queryTeamId && Number(queryTeamId) !== session.teamId) {
    return pathname.startsWith("/api/") ? NextResponse.json({ error: "Geen toegang tot dit team." }, { status: 403 }) : NextResponse.redirect(new URL(`/team/${session.teamId}`, request.url));
  }

  const response = NextResponse.next();
  response.cookies.set(teamSessionCookieName, createTeamSession(session.teamId), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    path: "/", maxAge: teamSessionMaxAge,
  });
  return response;
}

export const config = {
  matcher: ["/team/:path*", "/api/:path*"],
};
