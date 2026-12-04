import { createHmac, timingSafeEqual } from "node:crypto";
export const parentCookieName = "voetbalapp_parent_session";
const maxAge = 60 * 60 * 24 * 30;
function secret() {
  const value = process.env.TEAM_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("TEAM_SESSION_SECRET ontbreekt.");
  return value;
}
export function createParentSession(parentId: number) {
  const payload = Buffer.from(JSON.stringify({ parentId, exp: Math.floor(Date.now()/1000)+maxAge })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return payload + "." + sig;
}
export function verifyParentSession(token?: string | null): { parentId:number; exp:number } | null {
  if (!token) return null;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a=Buffer.from(supplied), b=Buffer.from(expected);
  if(a.length!==b.length || !timingSafeEqual(a,b)) return null;
  try { const data=JSON.parse(Buffer.from(payload,"base64url").toString("utf8")); return Number.isInteger(data.parentId)&&data.parentId>0&&data.exp>Date.now()/1000?data:null; } catch { return null; }
}
export const parentSessionMaxAge = maxAge;
