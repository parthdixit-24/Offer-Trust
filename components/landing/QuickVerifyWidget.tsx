"use client";

import React, { useState } from "react";
import { Search, ShieldCheck, ShieldAlert, Loader2, ExternalLink } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDate } from "@/lib/utils";

interface PublicVerifyResponse {
  found: boolean;
  offerRef?: string;
  status?: string;
  currentVersion?: number;
  issuerName?: string;
  issuerDomain?: string | null;
  issuerVerificationStatus?: string;
  jobTitle?: string | null;
  issueDate?: string | null;
  signatureValid?: boolean;
  signatureKeyId?: string | null;
  revocationReason?: string | null;
  message?: string;
}

export function QuickVerifyWidget() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PublicVerifyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(
        `/api/verify/public?token=${encodeURIComponent(token.trim())}`
      );
      const data = await res.json();
      if (!res.ok && res.status !== 404) {
        setError(data.error || "Verification lookup failed.");
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error while verifying token.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 sm:p-8 shadow-sm">
      <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Enter OfferTrust Reference ID (e.g. OT-2026-...) or Verification Token"
            aria-label="OfferTrust Reference ID or Verification Token"
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] py-3 pl-11 pr-4 text-sm text-[var(--text-primary)] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying...
            </>
          ) : (
            "Verify Authenticity"
          )}
        </button>
      </form>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {result && !result.found && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">No Matching OfferTrust Record</p>
            <p className="mt-1 text-xs opacity-90">{result.message}</p>
          </div>
        </div>
      )}

      {result && result.found && (
        <div className="mt-5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-6 w-6 text-[#16A34A]" />
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {result.offerRef} (v{result.currentVersion})
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Issued by {result.issuerName} {result.issuerDomain ? `(${result.issuerDomain})` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {result.status && <StatusBadge status={result.status} />}
              {result.issuerVerificationStatus && (
                <StatusBadge status={result.issuerVerificationStatus} />
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[var(--text-secondary)] block">Role</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {result.jobTitle || "—"}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Issue Date</span>
              <span className="font-semibold text-[var(--text-primary)]">
                {formatDate(result.issueDate)}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Ed25519 Signature</span>
              <span
                className={`font-semibold ${
                  result.signatureValid ? "text-[#16A34A]" : "text-[#DC2626]"
                }`}
              >
                {result.signatureValid ? "Valid Manifest" : "Unverified"}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">Privacy Guard</span>
              <span className="font-medium text-[#0D9488]">
                PII & Salary Redacted
              </span>
            </div>
          </div>

          {result.revocationReason && (
            <div className="mt-3 rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
              <strong>Revocation Notice:</strong> {result.revocationReason}
            </div>
          )}

          <div className="mt-4 flex justify-end">
            <Link
              href={`/verify/${encodeURIComponent(result.offerRef || token)}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Open Full Verification Passport <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
