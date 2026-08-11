import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Landing Diagnostic — Score your landing page",
  description:
    "Paste a URL and get a 0-100 score across ICP clarity, value prop, trust, and conversion — with visual evidence and prioritized fixes.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
