import React from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { QuickVerifyWidget } from "@/components/landing/QuickVerifyWidget";
import { ShieldCheck } from "lucide-react";

export default function PublicVerifyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)]">
              Verify an OfferTrust Credential
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Enter an OfferTrust Reference ID (e.g. <code className="font-mono">OT-2026-8F42A1</code>) or scan a QR verification token. Private candidate details and salary figures are never exposed publicly.
            </p>
          </div>
          <QuickVerifyWidget />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
