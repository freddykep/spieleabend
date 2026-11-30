import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIPS TP2 – Spieleabend-Challenge",
  description: "Der Spieleabend-Wettbewerb des Teams MIPS TP2.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#EB002D" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>{children}</body>
    </html>
  );
}
