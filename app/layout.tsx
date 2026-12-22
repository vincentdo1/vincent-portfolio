import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import { site } from "@/lib/content";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

// Big Shoulders at weight 800 and optical size 72, the display cut. It's a
// local file because next/font/google can't pin the optical size without
// downloading the whole variable font (58 KB instead of 14).
const bigShoulders = localFont({
  src: "./fonts/big-shoulders-800.woff2",
  variable: "--font-big-shoulders",
  weight: "800",
  display: "swap",
});

const title = "Vincent Do // Software Engineer";
const description =
  "Software engineer in Chicago focused on embedded, real-time, and ML systems. C++ at Northrop Grumman, formerly Boeing and Expedia. UIUC CS & Chemistry alum.";

export const metadata: Metadata = {
  metadataBase: new URL(site.home),
  title,
  description,
  alternates: {
    canonical: "./",
  },
  // These live in public/, not app/, so they're served without waking the
  // Worker. scripts/render-share.mjs makes all but icon.svg.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title,
    description,
    url: "./",
    siteName: "Vincent Do",
    type: "website",
    images: {
      url: "/card.jpg",
      width: 1200,
      height: 630,
      alt: "Vincent Do, software engineer in Chicago, beside a globe drawn in green dots with flight routes across it",
    },
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  // matches --background in globals.css
  themeColor: "#060b07",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The font variables go on <html>, not <body>: globals.css reads them from
    // :root, and a variable set further down the tree is undefined there.
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`scroll-smooth ${spaceGrotesk.variable} ${jetBrainsMono.variable} ${bigShoulders.variable}`}
    >
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
