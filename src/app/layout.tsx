import type { Metadata } from "next";
import { IM_Fell_Double_Pica, IM_Fell_English, Instrument_Sans } from "next/font/google";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { themeModeScript } from "@/ui/theme-mode";
import "./globals.css";
import themeColor from "./theme-color.json";

const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
/** Titles; the cover's is the one on the first page. */
const fellTitle = IM_Fell_Double_Pica({ weight: "400", subsets: ["latin"], variable: "--font-fell-title" });
const fellField = IM_Fell_English({
  weight: "400",
  style: "italic",
  subsets: ["latin"],
  variable: "--font-fell-field",
});

/** The application's name (DESIGN.md, Typography). */
const antonio = localFont({
  src: "../../assets/fonts/antonio-latin-700.woff2",
  weight: "700",
  variable: "--font-antonio",
});

const title = "Asterism | Digital Scrapbook";
const description =
  "A digital scrapbook: one book for writing, stickers, photos, and drawings, kept in your own browser.";

export const metadata: Metadata = {
  metadataBase: new URL("https://asterism.piloo.site"),
  title,
  description,
  applicationName: "Asterism",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: { title: "Asterism" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Asterism",
    title,
    description,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "The Asterism logo and name" }],
  },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Reading the request's nonce also makes every page render per request, which the
  // policy needs (src/proxy.ts).
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    // The inline script sets the theme before React arrives.
    <html
      lang="en"
      data-theme="dark"
      className={`${instrument.variable} ${fellTitle.variable} ${fellField.variable} ${antonio.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta
          name="theme-color"
          content={themeColor.dark}
          data-light={themeColor.light}
          data-dark={themeColor.dark}
          suppressHydrationWarning
        />
        {/* A constant of ours, never a visitor's text. Browsers hide the nonce from React. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: themeModeScript() }} />
      </head>
      <body className="bg-surface font-text text-body text-text antialiased">{children}</body>
    </html>
  );
}
