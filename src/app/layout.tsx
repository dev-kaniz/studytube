import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Noto_Sans_Bengali } from "next/font/google";
import { Toaster } from "sonner";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { GlobalFocusTimerLoader } from "@/components/global-focus-timer-loader";

const bengaliFont = Noto_Sans_Bengali({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--font-noto-sans-bengali" });

export const metadata: Metadata = {
  title: "StudyTube — Learn without the noise",
  description: "A calmer home for focused video learning.",
  applicationName: "StudyTube",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "StudyTube",
    statusBarStyle: "black-translucent"
  },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon.svg", type: "image/svg+xml" }]
  }
};

export const viewport: Viewport = {
  themeColor: "#080B14",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={bengaliFont.variable}>
        {children}
        <PWAInstallPrompt />
        <GlobalFocusTimerLoader />
        <Toaster theme="dark" richColors position="top-right" />
      </body>
    </html>
  );
}
