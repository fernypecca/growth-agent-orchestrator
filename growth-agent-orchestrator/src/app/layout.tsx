import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Growth Agent Orchestrator",
  description:
    "Five parallel AI agents turn your brand, competitors and buyer persona into a full GTM package: ads, battlecards, coverage intel, ad creative and outbound sequences.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
