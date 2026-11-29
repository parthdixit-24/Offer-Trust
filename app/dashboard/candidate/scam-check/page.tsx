"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldAlert, Search, Loader2, AlertTriangle } from "lucide-react";

interface ScanResult {
  riskLevel: string;
  indicators: Array<{ code: string; severity: string; message: string }>;
  disclaimer: string;
}

export default function ScamCheckPage() {
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [claimedOrg, setClaimedOrg] = useState("");
  const [claimedWebsite, setClaimedWebsite] = useState("");
  const [messageText, setMessageText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const runScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/scam-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recruiterEmail,
          claimedOrg,
          claimedWebsite,
          messageText,
        }),
      });
      if (res.ok) setResult(await res.json());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <ShieldAlert className="h-6 w-6 text-[#F59E0B]" />
          Recruitment Email &amp; Domain Scam Check
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Check recruiter emails, lookalike domains, and suspicious payment requests against OfferTrust&apos;s verified organizations and Trust Registry.
        </p>
      </div>

      <form onSubmit={runScan} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold mb-1">Recruiter Email Address</label>
            <input type="email" value={recruiterEmail} onChange={(e) => setRecruiterEmail(e.target.value)} placeholder="hr@careers-aetherfintech-scam.example.test" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Claimed Organization</label>
            <input type="text" value={claimedOrg} onChange={(e) => setClaimedOrg(e.target.value)} placeholder="Aether FinTech Pvt Ltd" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block font-semibold mb-1">Claimed Official Website (Optional)</label>
          <input type="text" value={claimedWebsite} onChange={(e) => setClaimedWebsite(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block font-semibold mb-1">Recruitment Email / Message Text (Optional)</label>
          <textarea rows={3} value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Paste suspicious email or WhatsApp message..." className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
        </div>
        <button type="submit" disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-[#0F172A] dark:bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Analyze Recruitment Signal
        </button>
      </form>

      {result && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Scan Result</h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                result.riskLevel === "HIGH"
                  ? "bg-red-50 text-[#DC2626]"
                  : result.riskLevel === "MODERATE"
                  ? "bg-amber-50 text-[#F59E0B]"
                  : "bg-blue-50 text-[#2563EB]"
              }`}
            >
              {result.riskLevel} RISK SIGNAL
            </span>
          </div>
          <div className="space-y-2.5">
            {result.indicators.map((ind, i) => (
              <div key={i} className="rounded-xl bg-[var(--bg-page)] p-3.5 border border-[var(--border-color)] text-xs flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">{ind.code.replace(/_/g, " ")}</span>
                  <p className="text-[var(--text-secondary)] mt-0.5">{ind.message}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)] text-xs">
            <span className="text-[var(--text-secondary)]">{result.disclaimer}</span>
            <Link href="/dashboard/candidate/fraud" className="font-semibold text-[#DC2626] hover:underline">
              Convert to Fraud Report →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
