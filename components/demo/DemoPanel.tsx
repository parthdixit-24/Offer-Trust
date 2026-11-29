"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Beaker, ChevronUp, ChevronDown, Download, ExternalLink, Loader2 } from "lucide-react";

export function DemoPanel() {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  if (
    process.env.NEXT_PUBLIC_DEMO_MODE !== "true" ||
    process.env.NODE_ENV === "production"
  ) {
    return null;
  }

  const samples = [
    { file: "01-authentic-offer.pdf", label: "01. Authentic Signed Offer (v1)" },
    { file: "02-exact-duplicate-offer.pdf", label: "02. Exact Duplicate Offer" },
    { file: "03-tampered-compensation-offer.pdf", label: "03. Tampered CTC Offer" },
    { file: "04-suspicious-payment-scam-offer.pdf", label: "04. Payment Scam Offer" },
    { file: "05-unregistered-employer-offer.pdf", label: "05. Unregistered Employer" },
    { file: "06-legitimate-revision-offer.pdf", label: "06. Legitimate Revision (v2)" },
  ];

  const switchRole = async (role: string) => {
    setSwitching(role);
    try {
      const res = await fetch("/api/demo/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const d = await res.json();
      if (res.ok && d.redirectTo) {
        window.location.assign(d.redirectTo);
      }
    } finally {
      setSwitching(null);
    }
  };

  return (
    <div className={open ? "fixed bottom-4 right-4 z-40 max-w-xs w-full" : "fixed bottom-4 right-4 z-40"}>
      <div className="rounded-2xl border border-blue-300 dark:border-blue-800 bg-[var(--bg-card)] shadow-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-[#0F172A] text-white text-xs font-semibold"
        >
          <span className="flex items-center gap-2">
            <Beaker className="h-4 w-4 text-[#2DD4BF]" />
            Guided Demo Mode (Dev)
          </span>
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>

        {open && (
          <div className="p-4 space-y-3 text-xs max-h-[28rem] overflow-y-auto">
            <div>
              <p className="font-bold text-[var(--text-primary)] mb-1.5">
                Quick Demo Role Switcher
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { role: "CANDIDATE", label: "Candidate" },
                  { role: "HR", label: "HR Pro" },
                  { role: "COMPANY_ADMIN", label: "Company" },
                  { role: "PLATFORM_ADMIN", label: "Admin" },
                ].map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    disabled={switching !== null}
                    onClick={() => switchRole(r.role)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-page)] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#2563EB] disabled:opacity-60"
                  >
                    {switching === r.role && <Loader2 className="h-3 w-3 animate-spin" />}
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-bold text-[var(--text-primary)] mb-1">
                Sample Synthetic PDFs
              </p>
              <div className="space-y-1">
                {samples.map((s) => (
                  <a
                    key={s.file}
                    href={`/demo-offers/${s.file}`}
                    download
                    className="flex items-center justify-between rounded-lg border border-[var(--border-color)] px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <span className="truncate">{s.label}</span>
                    <Download className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
                  </a>
                ))}
              </div>
            </div>

            <div className="pt-1 border-t border-[var(--border-color)] flex justify-between">
              <Link href="/verify/OT-2026-DEMO01" className="inline-flex items-center gap-1 text-[#2563EB] font-semibold hover:underline">
                Verify OT-2026-DEMO01 <ExternalLink className="h-3 w-3" />
              </Link>
              <Link href="/registry" className="text-[#0D9488] font-semibold hover:underline">
                Registry
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
