"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  ShieldCheck,
  AlertTriangle,
  CopyCheck,
  Send,
  AlertOctagon,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime, formatINR } from "@/lib/utils";
import { z } from "zod";

const extractionFields = z.object({
  companyName: z.string().nullish(),
  jobTitle: z.string().nullish(),
  offerRef: z.string().nullish(),
  recruiterEmail: z.string().nullish(),
  annualCtc: z.number().nullish(),
  fixedSalary: z.number().nullish(),
});

function readExtractedFields(json?: string) {
  try {
    return json ? extractionFields.parse(JSON.parse(json)) : null;
  } catch {
    return null;
  }
}

interface DocumentDetail {
  id: string;
  originalFilename: string;
  sha256Hash: string;
  extractionMethod: string;
  extractionConfidence: number;
  claimedCompanyName: string | null;
  claimedJobTitle: string | null;
  claimedOfferRef: string | null;
  claimedRecruiterEmail: string | null;
  claimedAnnualCtc: number | null;
  claimedFixedComp: number | null;
  createdAt: string;
  analysis?: { extractedFieldsJson: string } | null;
  verificationResults: Array<{
    verificationStatus: string;
    riskScore: number;
    riskLevel: string;
    documentIntegrityPass: boolean | null;
    issuerAuthStatus: string;
    signatureValid: boolean | null;
    duplicateCategory: string;
    summaryExplanation: string;
    recommendedActionsJson: string;
    analyzedAt: string;
    ruleResults: Array<{
      id: string;
      ruleCode: string;
      ruleName: string;
      weight: number;
      severity: string;
      explanation: string;
    }>;
  }>;
  duplicateSource: Array<{
    id: string;
    matchLevel: string;
    similarityScore: number;
    category: string;
    details: string;
  }>;
}

export default function CandidateOfferDetailPage() {
  const params = useParams<{ id: string }>();
  const { pushToast } = useToast();
  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/offers/${params.id}`);
        if (res.ok) {
          const data = await res.json();
          setDoc(data.document || null);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [params.id]);

  const requestIssuerVerification = async () => {
    if (!doc) return;
    setRequesting(true);
    try {
      const res = await fetch("/api/verification-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: doc.id,
          claimedCompany: doc.claimedCompanyName || "Unknown Company",
          note: `Candidate requested verification for ${doc.originalFilename}`,
        }),
      });
      if (res.ok) {
        pushToast({
          type: "success",
          title: "Issuer verification requested",
          description: "If the organization is registered, HR can review your request.",
        });
      } else {
        const d = await res.json();
        pushToast({ type: "error", title: d.error || "Request failed" });
      }
    } finally {
      setRequesting(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  if (!doc) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-8 text-center">
        <p className="text-sm text-[var(--text-secondary)]">Offer document not found or access denied.</p>
        <Link href="/dashboard/candidate" className="mt-3 inline-block text-xs font-semibold text-[#2563EB]">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const vr = doc.verificationResults[0];
  const extracted = readExtractedFields(doc.analysis?.extractedFieldsJson);
  const offerFields = [
    { label: "Company", used: doc.claimedCompanyName, extracted: extracted?.companyName },
    { label: "Job title", used: doc.claimedJobTitle, extracted: extracted?.jobTitle },
    { label: "Offer reference", used: doc.claimedOfferRef, extracted: extracted?.offerRef },
    { label: "Recruiter email", used: doc.claimedRecruiterEmail, extracted: extracted?.recruiterEmail },
    { label: "Annual CTC", used: formatINR(doc.claimedAnnualCtc), extracted: formatINR(extracted?.annualCtc) },
    { label: "Fixed salary", used: formatINR(doc.claimedFixedComp), extracted: formatINR(extracted?.fixedSalary) },
  ];
  const recommendedActions: string[] = vr
    ? JSON.parse(vr.recommendedActionsJson || "[]")
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/dashboard/candidate"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Overview
          </Link>
          <h1 className="break-all text-2xl font-bold text-[var(--text-primary)]">
            {doc.originalFilename}
          </h1>
          <p className="break-all text-xs text-[var(--text-secondary)] font-mono">
            SHA-256: {doc.sha256Hash}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/offers/${doc.id}/download`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Download File
          </a>
          <button
            type="button"
            onClick={requestIssuerVerification}
            disabled={requesting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" /> {requesting ? "Sending..." : "Request Issuer Verification"}
          </button>
          <Link
            href="/dashboard/candidate/fraud"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            <AlertOctagon className="h-4 w-4" /> Report Fraud
          </Link>
        </div>
      </div>

      {vr && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Risk Gauge & Status */}
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Verification Result
              </span>
              <StatusBadge status={vr.verificationStatus} />
            </div>

            <div className="py-4 text-center border-y border-[var(--border-color)] space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">Heuristic Risk Score</p>
              <p
                className={`text-4xl font-extrabold ${
                  vr.riskScore >= 46
                    ? "text-[#DC2626]"
                    : vr.riskScore >= 21
                    ? "text-[#F59E0B]"
                    : "text-[#16A34A]"
                }`}
              >
                {vr.riskScore}
                <span className="text-base font-normal text-[var(--text-secondary)]">/100</span>
              </p>
              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    vr.riskScore >= 46
                      ? "bg-[#DC2626]"
                      : vr.riskScore >= 21
                      ? "bg-[#F59E0B]"
                      : "bg-[#16A34A]"
                  }`}
                  style={{ width: `${Math.max(4, vr.riskScore)}%` }}
                />
              </div>
              <p className="text-xs font-semibold">{vr.riskLevel} DETECTED RISK</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Risk indicators and issuer verification are assessed separately.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Document Integrity</span>
                <span className="font-semibold">
                  {vr.documentIntegrityPass === true
                    ? "Exact Manifest Match"
                    : vr.documentIntegrityPass === false
                    ? "Hash Mismatch"
                    : "No Registered Manifest"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Ed25519 Signature</span>
                <span className="font-semibold">
                  {vr.signatureValid === true
                    ? "Valid"
                    : vr.signatureValid === false
                    ? "Invalid"
                    : "Not Applicable"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Issuer Auth</span>
                <span className="font-semibold">{vr.issuerAuthStatus.replace(/_/g, " ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Duplicate Check</span>
                <span className="font-semibold">{vr.duplicateCategory.replace(/_/g, " ")}</span>
              </div>
            </div>

            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--border-color)]">
              {vr.summaryExplanation}
            </p>
          </div>

          {/* Explainable Indicators & Extracted Fields */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-[#F59E0B]" />
                Risk findings ({vr.ruleResults.length})
              </h2>
              {vr.ruleResults.length === 0 ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  No risk indicators were found in the available information.
                </div>
              ) : (
                <div className="space-y-3">
                  {vr.ruleResults.map((rule) => (
                    <div
                      key={rule.id}
                      className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          {rule.ruleName}
                        </span>
                        <span className="rounded-full bg-red-50 dark:bg-red-950/40 px-2.5 py-0.5 text-xs font-bold text-[#DC2626]">
                          +{rule.weight} pts ({rule.severity})
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                        {rule.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {recommendedActions.length > 0 && (
                <div className="pt-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1.5">
                    What to do next
                  </h3>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--text-secondary)]">
                    {recommendedActions.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {doc.duplicateSource.length > 0 && (
              <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-3">
                <h2 className="text-base font-bold flex items-center gap-2">
                  <CopyCheck className="h-5 w-5 text-[#2563EB]" />
                  Duplicate Detection Results
                </h2>
                {doc.duplicateSource.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{d.category.replace(/_/g, " ")}</span>
                      <span>Similarity: {d.similarityScore}%</span>
                    </div>
                    <p className="mt-1 text-[var(--text-secondary)]">{d.details}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm">
              <h2 className="text-base font-bold mb-3">
                Offer details used in verification
              </h2>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Compare the values used in verification with the values read from the letter. Issuer verification is shown separately.
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {offerFields.map((field) => (
                  <div key={field.label} className="min-w-0 break-words">
                    <dt className="font-semibold">{field.label}</dt>
                    <dd>Used in verification: {field.used || "—"}</dd>
                    <dd className="text-[var(--text-secondary)]">
                      Read from letter: {extracted ? field.extracted || "—" : "Unavailable"}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-[11px] text-[var(--text-secondary)]">
                {doc.extractionMethod} ({doc.extractionConfidence}%) · Analyzed at {formatDateTime(vr.analyzedAt)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
