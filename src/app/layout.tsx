import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "How to Underwrite a Lawsuit — The Data Desk Video Studio",
  description:
    "The Chambers engine: renders the litigation-finance explainer frame by frame — a 3D presenter, parchment documents, an original chamber score and karaoke captions. Outputs a YouTube-ready MP4.",
  icons: {
    icon: "/logo.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased bg-background text-foreground font-sans">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
