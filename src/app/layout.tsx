import type { Metadata, Viewport } from "next";
import { Google_Sans_Code, Google_Sans_Flex } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import "./globals.css";

const googleSans = Google_Sans_Flex({
  subsets: ["latin"],
  axes: ["ROND"],
  variable: "--font-google-sans",
  display: "swap",
  // Next.js has no metrics for this font yet, and warns on every request without this.
  adjustFontFallback: false,
});

const googleCode = Google_Sans_Code({
  subsets: ["latin"],
  variable: "--font-google-code",
  display: "swap",
  // Next.js has no metrics for this font yet, and warns on every request without this.
  adjustFontFallback: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8f1f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1516" },
  ],
};

const title = "Quill | Private Markdown notes";
const description =
  "A fast Markdown notes app with a live preview, diagrams, charts and linked notes. Your notes stay on your device.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  manifest: "/manifest.json",
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "Quill", type: "website" },
  twitter: { card: "summary", title, description },
  icons: { icon: "/favicon.svg", apple: "/favicon.svg" },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Quill" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn("h-full font-sans", googleSans.variable, googleCode.variable)}
      suppressHydrationWarning
    >
      <body className="h-full overflow-hidden">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TooltipProvider>
            {children}
            <Toaster position="bottom-right" />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
