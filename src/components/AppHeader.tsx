"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import TeamBadge from "@/components/TeamBadge";
import BackButton from "@/components/BackButton";

export default function AppHeader() {
  const pathname = usePathname();
  const routeTeamId = pathname.match(/^\/team\/(\d+)(?:\/|$)/)?.[1] ?? null;
  const [storedTeamId, setStoredTeamId] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      const queryTeamId = new URLSearchParams(window.location.search).get("teamId");
      const savedTeamId = queryTeamId && /^\d+$/.test(queryTeamId) ? queryTeamId : window.localStorage.getItem("voetbalapp-team-id");
      if (savedTeamId) window.localStorage.setItem("voetbalapp-team-id", savedTeamId);
      setStoredTeamId(savedTeamId);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const teamId = routeTeamId ?? storedTeamId;
  const homeHref = teamId ? `/team/${teamId}` : "/";
  if (pathname === "/") return null;
  return <header className="sticky top-0 z-50 border-b border-[var(--app-border)] bg-white/95 backdrop-blur">
    <div className="mx-auto flex min-h-[68px] w-full max-w-[1100px] items-center justify-between gap-3 px-4 sm:px-6">
      <Link href={homeHref} aria-label="Naar teamdashboard" className="min-w-0 transition hover:opacity-80"><TeamBadge /></Link>
      <div className="flex shrink-0 items-center gap-2"><BackButton /><Link href={homeHref} aria-label="Naar teamdashboard" className="app-home-button"><span aria-hidden="true" className="text-lg leading-none">⌂</span><span>Home</span></Link></div>
    </div>
  </header>;
}
