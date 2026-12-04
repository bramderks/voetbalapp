import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "voetbalapp_team_session";
const SESSION_SECONDS = 30 * 60;

function secret() {
  const value = process.env.TEAM_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("TEAM_SESSION_SECRET ontbreekt of is te kort.");
  return value;
}

function signature(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function createTeamSession(teamId: number) {
  const payload = Buffer.from(JSON.stringify({ teamId, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function verifyTeamSession(token?: string | null): { teamId: number; exp: number } | null {
  if (!token) return null;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return null;
  const expected = signature(payload);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!Number.isInteger(parsed.teamId) || parsed.teamId <= 0 || !Number.isInteger(parsed.exp) || parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const teamSessionCookieName = COOKIE_NAME;
export const teamSessionMaxAge = SESSION_SECONDS;
