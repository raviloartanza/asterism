import type { Metadata } from "next";
import { Bagel_Fat_One, Hanken_Grotesk } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { themeModeScript } from "@/ui/theme-mode";
import { arrivalScript } from "./arrival";
import "./globals.css";
import themeColor from "./theme-color.json";

// The name's typeface is a file in the repository: scripts/derive-icons.mts draws the
// link preview with the same one.
const antonio = localFont({
  src: "../../assets/fonts/antonio-latin-700.woff2",
  weight: "700",
  variable: "--font-antonio",
  fallback: ["Arial Narrow", "sans-serif"],
});

const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

// Room titles come with a later part, so the first page does not fetch it ahead.
const bagel = Bagel_Fat_One({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bagel",
  preload: false,
});

const title = "Foldlore | Digital Scrapbook";
const description =
  "A digital scrapbook in a room made of folded paper. Take a blank book and fill it with writing, stickers, photos, and drawings.";

export const metadata: Metadata = {
  metadataBase: new URL("https://foldlore.piloo.site"),
  title,
  description,
  applicationName: "Foldlore",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { title: "Foldlore" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Foldlore",
    title,
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "The Foldlore logo and name" }],
  },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reading the request's nonce also makes every page render per request, which the
  // policy needs (src/proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    // The inline script sets the theme, and where the visitor arrives, before React arrives.
    <html
      lang="en"
      data-theme="light"
      className={`${antonio.variable} ${hanken.variable} ${bagel.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta
          name="theme-color"
          content={themeColor.light}
          data-light={themeColor.light}
          data-dark={themeColor.dark}
          suppressHydrationWarning
        />
        {/* Constants of ours, never a visitor's text. Browsers hide the nonce from React. */}
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: `${themeModeScript()};${arrivalScript()}` }}
        />
      </head>
      <body className="bg-backdrop font-text text-body text-text antialiased">{children}</body>
    </html>
  );
}
