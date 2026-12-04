import "./globals.css";
import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Voetbalapp",
  description: "Teambeheer voor voetbalteams",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="nl"><body className="min-h-screen"><AppHeader />{children}</body></html>;
}
