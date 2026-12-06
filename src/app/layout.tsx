import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "StudyTube — Learn without the noise",
  description: "A calmer home for focused video learning."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<Toaster theme="dark" richColors position="top-right" /></body></html>;
}