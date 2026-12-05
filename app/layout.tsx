import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Meridian | A clearer way forward",
  description: "A focused Kanban workspace. Bring clarity to your team's next great idea.",
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
