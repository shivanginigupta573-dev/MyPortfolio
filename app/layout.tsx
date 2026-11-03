
import type { Metadata } from "next";
import { Allura, Patrick_Hand, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

import { ThemeProvider } from "@/components/theme-provider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PaperTexture } from "@/components/illustrations/PaperTexture";
import { siteConfig, siteUrl } from "@/data/site";

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-site-sans",
  display: "swap",
});

const fontDisplay = Patrick_Hand({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-site-display",
  display: "swap",
});

const fontSignature = Allura({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-site-signature",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Shivangini | CS Student at NIT Durgapur",
    template: "%s | Shivangini",
  },
  description: siteConfig.bio,
  openGraph: {
    title: siteConfig.title,
    description: siteConfig.bio,
    url: siteUrl,
    siteName: siteConfig.name,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: siteConfig.title,
    description: siteConfig.bio,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fontSans.variable} ${fontDisplay.variable} ${fontSignature.variable}`}
    >
      <body className="min-h-screen bg-canvas font-sans text-ink transition-colors duration-300 dark:bg-dark-bg dark:text-dark-text">
        <ThemeProvider>
          <PaperTexture />

          <div className="relative z-10 flex min-h-screen flex-col">
            <Navbar />

            <main className="flex-1">{children}</main>

            <Footer />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
