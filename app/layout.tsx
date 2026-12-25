import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nightjar — a quiet room and a typewriter",
  description: "Sit down at a 1940s typewriter, choose the weather, and write a letter, a journal, a story.",
};
export const viewport: Viewport = { themeColor: "#050504", width: "device-width", initialScale: 1, interactiveWidget: "overlays-content" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
