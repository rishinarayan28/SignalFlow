import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignalFlow | Product Intelligence",
  description: "Turn product signals into evidence-backed themes and review-ready PRDs.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
