import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { EcoLoopProvider } from "@/lib/ecoloopStore";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "EcoLoop — AI Waste Segregation & Hyperlocal Reuse",
  description:
    "Snap. Sort. Loop. AI-powered household waste segregation guidance and hyperlocal community reuse marketplace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F7F7F2] text-[#1C2420] font-sans antialiased selection:bg-[#D8F3DC] selection:text-[#1B4332]">
        <EcoLoopProvider>{children}</EcoLoopProvider>
      </body>
    </html>
  );
}
