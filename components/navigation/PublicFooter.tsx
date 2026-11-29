import React from "react";
import Link from "next/link";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[var(--border-color)] bg-[var(--bg-card)] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3">
            <OfferTrustLogo subtitle />
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Secure recruitment starts with verified information. Built for Hack2Skill Prompt Wars 2026.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/verify" className="hover:text-[#2563EB]">Verify an Offer</Link></li>
              <li><Link href="/registry" className="hover:text-[#2563EB]">Trust Registry</Link></li>
              <li><Link href="/#how-it-works" className="hover:text-[#2563EB]">How It Works</Link></li>
              <li><Link href="/#features" className="hover:text-[#2563EB]">Capabilities</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
              Portals
            </h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/login/candidate" className="hover:text-[#2563EB]">Candidate Portal</Link></li>
              <li><Link href="/login/hr" className="hover:text-[#2563EB]">HR Professional Portal</Link></li>
              <li><Link href="/login/company" className="hover:text-[#2563EB]">Company Portal</Link></li>
              <li><Link href="/login/admin" className="hover:text-[#2563EB]">Administrator Portal</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3">
              Trust & Legal
            </h3>
            <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
              <li><Link href="/legal/privacy" className="hover:text-[#2563EB]">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-[#2563EB]">Terms of Use</Link></li>
              <li><Link href="/security" className="hover:text-[#2563EB]">Security &amp; Technology</Link></li>
              <li><Link href="/help" className="hover:text-[#2563EB]">Contact &amp; Scam Awareness</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[var(--border-color)] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <p>© {new Date().getFullYear()} OfferTrust. Synthetic demonstration data is used in local demo mode.</p>
        </div>
      </div>
    </footer>
  );
}
