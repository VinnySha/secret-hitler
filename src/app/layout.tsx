import type { Metadata, Viewport } from "next";
import { theme } from "@/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: theme.title,
  description: theme.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the page use the whole screen on notched phones; the CSS pads for the safe areas.
  viewportFit: "cover",
  themeColor: "#11131b",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
