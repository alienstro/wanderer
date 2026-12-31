import type { Metadata, Viewport } from "next";
import { Sofia_Sans, Sofia_Sans_Extra_Condensed } from "next/font/google";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { QueryProvider } from "@/lib/query-provider";
import "./globals.css";

const sofia = Sofia_Sans({ subsets: ["latin"], variable: "--font-sofia" });
// The condensed cut is for names and titles.
const sofiaCondensed = Sofia_Sans_Extra_Condensed({ subsets: ["latin"], variable: "--font-sofia-condensed" });

export const metadata: Metadata = {
  title: "Wanderer",
  description: "Text roleplay with AI characters.",
  icons: { icon: "/logo.webp" },
};

// resizes-content makes the phone keyboard shrink the page, so the chat message box stays on the screen.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sofia.variable} ${sofiaCondensed.variable}`}>
      <body>
        <QueryProvider>{children}</QueryProvider>
        <Toaster />
      </body>
    </html>
  );
}
