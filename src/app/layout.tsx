import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { GlobalFocusTimerLoader } from "@/components/global-focus-timer-loader";
import { CommandPalette } from "@/components/command-palette";
import { GlobalPinnedPlayer } from "@/components/global-pinned-player";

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
      <body>
        {children}
        <PWAInstallPrompt />
        <GlobalFocusTimerLoader />
        <CommandPalette />
        <GlobalPinnedPlayer />
        <Toaster theme="dark" richColors position="top-right" />
      </body>
    </html>
  );
}
