import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/shared/ToastProvider";
import { DemoPanel } from "@/components/demo/DemoPanel";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "OfferTrust — Verify Offers. Build Trust.",
  description:
    "Secure recruitment offer verification, fraud detection, and consent-based compensation sharing platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] antialiased">
        <ToastProvider>
          {children}
          <DemoPanel />
        </ToastProvider>
      </body>
    </html>
  );
}
