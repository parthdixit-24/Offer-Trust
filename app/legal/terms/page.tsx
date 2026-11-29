import React from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-3xl px-4 space-y-5 text-sm text-[var(--text-secondary)]">
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">
            Terms of Use
          </h1>
          <p>
            OfferTrust provides document analysis, cryptographic manifest verification, and consent-based compensation sharing tools.
          </p>
          <h2 className="text-lg font-bold text-[var(--text-primary)] pt-2">
            1. Heuristic Risk Scores
          </h2>
          <p>
            Risk scores (0–100) are deterministic heuristic indicators, not legally binding determinations or statistically validated fraud probabilities.
          </p>
          <h2 className="text-lg font-bold text-[var(--text-primary)] pt-2">
            2. Platform Digital Signatures
          </h2>
          <p>
            OfferTrust Ed25519 signatures verify manifest integrity within the OfferTrust platform and do not constitute government-certified digital signature certificates (DSC).
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
