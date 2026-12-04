import { NextResponse } from "next/server";
import { parentCookieName } from "@/lib/parent-session";
export async function POST(){const r=NextResponse.json({ok:true});r.cookies.set(parentCookieName,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0});return r;}
