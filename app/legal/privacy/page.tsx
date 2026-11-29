import React from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-3xl px-4 space-y-5 text-sm text-[var(--text-secondary)]">
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">
            Privacy Policy
          </h1>
          <p>
            OfferTrust is designed around data minimization, candidate ownership of compensation records, and explicit consent.
          </p>
          <h2 className="text-lg font-bold text-[var(--text-primary)] pt-2">
            1. Compensation Vault & Consent
          </h2>
          <p>
            Candidate compensation records are encrypted at rest using AES-256-GCM. HR professionals can access only the specific fields and duration explicitly approved by the candidate. Revoking consent immediately blocks future access.
          </p>
          <h2 className="text-lg font-bold text-[var(--text-primary)] pt-2">
            2. Public Verification Redaction
          </h2>
          <p>
            Public QR and token verification endpoints never expose candidate names, email addresses, phone numbers, or salary figures.
          </p>
          <h2 className="text-lg font-bold text-[var(--text-primary)] pt-2">
            3. Local Demonstration Notice
          </h2>
          <p>
            In local demonstration mode, OfferTrust uses synthetic demonstration data and does not transmit uploaded documents to third-party AI APIs.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
