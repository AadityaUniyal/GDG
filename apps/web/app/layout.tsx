import type { Metadata, Viewport } from "next";
import { Google_Sans, Google_Sans_Code } from "next/font/google";
import "./globals.css";

// Brand typefaces (Brand Guide, "Typography"), self-hosted by next/font from Google Fonts.
const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin"],
  display: "swap",
  adjustFontFallback: false, // next/font has no metric overrides for Google Sans yet
  fallback: ["system-ui", "Segoe UI", "Roboto", "sans-serif"],
});
const googleSansCode = Google_Sans_Code({
  variable: "--font-google-sans-code",
  subsets: ["latin"],
  display: "swap",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "Menlo", "monospace"],
});

const siteUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "GDG on Campus Graphic Era University",
    template: "%s · GDG on Campus GEU",
  },
  description:
    "Google Developer Groups on Campus at Graphic Era University: workshops, study jams, hackathons and a community of student developers in Dehradun.",
  openGraph: { type: "website", siteName: "GDG on Campus Graphic Era University", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${googleSans.variable} ${googleSansCode.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
