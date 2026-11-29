"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Upload,
  ShieldCheck,
  AlertTriangle,
  Lock,
  FileText,
  Download,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { SmartAssistantPanel } from "@/components/assistant/SmartAssistantPanel";
import { formatDate, formatINR } from "@/lib/utils";

interface UploadedDoc {
  id: string;
  originalFilename: string;
  claimedCompanyName: string | null;
  claimedJobTitle: string | null;
  claimedOfferRef: string | null;
  createdAt: string;
  verificationResults: Array<{
    verificationStatus: string;
    riskScore: number;
    riskLevel: string;
    duplicateCategory: string;
  }>;
}

interface IssuedOffer {
  id: string;
  offerRef: string;
  publicToken: string;
  claimedCompanyName: string;
  status: string;
  currentVersion: number;
  organization?: { name: string; verificationStatus: string } | null;
  versions: Array<{
    jobTitle: string;
    annualRecurringCtc: number;
    issueDate: string;
  }>;
}

export default function CandidateOverviewPage() {
  const { pushToast } = useToast();
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [offers, setOffers] = useState<IssuedOffer[]>([]);
  const [pendingConsents, setPendingConsents] = useState(0);
  const [activeConsents, setActiveConsents] = useState(0);
  const [claimRef, setClaimRef] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [offRes, conRes] = await Promise.all([
        fetch("/api/offers"),
        fetch("/api/consent"),
      ]);
      if (offRes.ok) {
        const d = await offRes.json();
        setDocs(d.documents || []);
        setOffers(d.offers || []);
      }
      if (conRes.ok) {
        const c = await conRes.json();
        const reqs = c.requests || [];
        setPendingConsents(reqs.filter((r: { status: string }) => r.status === "PENDING").length);
        setActiveConsents(
          reqs.filter(
            (r: { status: string }) =>
              r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED"
          ).length
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadData();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimRef.trim()) return;
    setClaiming(true);
    try {
      const res = await fetch("/api/offers/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerRef: claimRef }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: data.error || "Could not claim offer" });
      } else {
        pushToast({
          type: "success",
          title: `Offer ${data.offer.offerRef} claimed`,
          description: "Verified compensation added to your encrypted vault.",
        });
        setClaimRef("");
        loadData();
      }
    } finally {
      setClaiming(false);
    }
  };

  const verifiedCount = docs.filter((d) =>
    ["SIGNATURE_VERIFIED", "VERIFIED_BY_ISSUER"].includes(
      d.verificationResults[0]?.verificationStatus || ""
    )
  ).length + offers.length;

  const suspiciousCount = docs.filter((d) =>
    ["SUSPICIOUS", "CONFIRMED_FRAUD"].includes(
      d.verificationResults[0]?.verificationStatus || ""
    )
  ).length;

  const stats = [
    { label: "Uploaded Documents", value: docs.length, icon: <FileText className="h-5 w-5 text-[#2563EB]" /> },
    { label: "Verified Offers", value: verifiedCount, icon: <ShieldCheck className="h-5 w-5 text-[#16A34A]" /> },
    { label: "Suspicious Alerts", value: suspiciousCount, icon: <AlertTriangle className="h-5 w-5 text-[#DC2626]" /> },
    { label: "Pending Consent Reqs", value: pendingConsents, icon: <Lock className="h-5 w-5 text-[#F59E0B]" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Candidate Dashboard
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Upload offer letters for verification, claim issuer-signed offers, and manage compensation consent ({activeConsents} active grants).
          </p>
        </div>
        <Link
          href="/dashboard/candidate/upload"
          className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 shadow-sm"
        >
          <Upload className="h-4 w-4" /> Upload New Offer
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {s.label}
              </span>
              {s.icon}
            </div>
            <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
              {loading ? "—" : s.value}
            </p>
          </div>
        ))}
      </div>

      <SmartAssistantPanel />

      {/* Claim Issued Offer */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 flex items-center justify-center shrink-0">
              <KeyRound className="h-5 w-5 text-[#0D9488]" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                Claim a Digitally Issued Offer
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                If an employer issued an OfferTrust offer to your email, enter the Offer Reference (e.g. OT-2026-...) to claim it into your vault.
              </p>
            </div>
          </div>
          <form onSubmit={handleClaim} className="flex gap-2 w-full sm:w-auto">
            <input
              type="text"
              value={claimRef}
              onChange={(e) => setClaimRef(e.target.value)}
              placeholder="OT-2026-XXXXXX"
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-xs font-mono w-full sm:w-44"
            />
            <button
              type="submit"
              disabled={claiming}
              className="rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60 shrink-0"
            >
              {claiming ? "Claiming..." : "Claim Offer"}
            </button>
          </form>
        </div>
      </div>

      {/* Issued Offers */}
      {offers.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Digitally Issued Offers for Your Email
          </h2>
          <div className="space-y-3">
            {offers.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB]">
                      {o.offerRef}
                    </span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {o.versions[0]?.jobTitle || "Offer"} —{" "}
                    {o.organization?.name || o.claimedCompanyName}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Annual Recurring CTC: {formatINR(o.versions[0]?.annualRecurringCtc)} • Issued{" "}
                    {formatDate(o.versions[0]?.issueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/offers/${o.id}/download`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" /> Signed PDF
                  </a>
                  <Link
                    href={`/verify/${o.publicToken}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Passport <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Uploaded Offer Documents */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            My Uploaded Offer Letters
          </h2>
          <Link
            href="/dashboard/candidate/upload"
            className="text-xs font-semibold text-[#2563EB] hover:underline"
          >
            + Upload another
          </Link>
        </div>

        {loading ? (
          <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : docs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-color)] p-8 text-center text-xs text-[var(--text-secondary)]">
            No offer letters uploaded yet. Click <strong>Upload New Offer</strong> to run document & fraud analysis.
          </div>
        ) : (
          <div className="space-y-3">
            {docs.map((doc) => {
              const latest = doc.verificationResults[0];
              return (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {doc.originalFilename}
                      </span>
                      {latest && <StatusBadge status={latest.verificationStatus} />}
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {doc.claimedCompanyName || "Unknown Company"} •{" "}
                      {doc.claimedJobTitle || "Role not extracted"} •{" "}
                      {doc.claimedOfferRef || "No Ref"} • Uploaded {formatDate(doc.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {latest && (
                      <div className="text-right">
                        <span className="text-[11px] text-[var(--text-secondary)] block">
                          Heuristic Risk
                        </span>
                        <span
                          className={`text-sm font-bold ${
                            latest.riskScore >= 46
                              ? "text-[#DC2626]"
                              : latest.riskScore >= 21
                              ? "text-[#F59E0B]"
                              : "text-[#16A34A]"
                          }`}
                        >
                          {latest.riskScore}/100
                        </span>
                      </div>
                    )}
                    <Link
                      href={`/dashboard/candidate/offers/${doc.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      View Analysis <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
