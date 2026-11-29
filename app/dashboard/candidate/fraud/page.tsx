"use client";

import React, { useEffect, useState } from "react";
import { AlertOctagon, Upload, Loader2 } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface FraudReportItem {
  id: string;
  caseNumber: string;
  title: string;
  category: string;
  description: string;
  suspectedOrgName: string | null;
  suspectedDomain: string | null;
  createdAt: string;
  fraudCase?: {
    status: string;
    severity: string;
    decisions: Array<{ outcome: string; justification: string; decidedAt: string }>;
  } | null;
  evidence: Array<{ id: string; originalFilename: string; sha256Hash: string }>;
}

export default function CandidateFraudPage() {
  const { pushToast } = useToast();
  const [reports, setReports] = useState<FraudReportItem[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("FAKE_OFFER_LETTER");
  const [suspectedOrgName, setSuspectedOrgName] = useState("");
  const [suspectedDomain, setSuspectedDomain] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadReports = async () => {
    const res = await fetch("/api/fraud");
    if (res.ok) {
      const d = await res.json();
      setReports(d.reports || []);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadReports();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("category", category);
      fd.append("description", description);
      if (suspectedOrgName) fd.append("suspectedOrgName", suspectedOrgName);
      if (suspectedDomain) fd.append("suspectedDomain", suspectedDomain);
      if (evidenceFile) fd.append("evidence", evidenceFile);

      const res = await fetch("/api/fraud", { method: "POST", body: fd });
      const d = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: d.error || "Submission failed" });
      } else {
        pushToast({
          type: "success",
          title: `Report ${d.report.caseNumber} submitted`,
          description: "Evidence hashed and logged for administrator review.",
        });
        setTitle("");
        setDescription("");
        setSuspectedOrgName("");
        setSuspectedDomain("");
        setEvidenceFile(null);
        loadReports();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <AlertOctagon className="h-6 w-6 text-[#DC2626]" />
          Report Recruitment Fraud
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Submit evidence-backed reports for fake offer letters, payment scams, or domain impersonation. Reporter identities are kept private.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4"
      >
        <h2 className="text-base font-bold">Submit New Fraud Report</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Report Title</label>
            <input type="text" required minLength={5} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Fake offer demanding ₹5,000 security deposit" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Fraud Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="FAKE_OFFER_LETTER">Fake Offer Letter</option>
              <option value="ALTERED_COMPENSATION">Altered Compensation</option>
              <option value="COMPANY_IMPERSONATION">Company Impersonation</option>
              <option value="UNAUTHORIZED_RECRUITER">Unauthorized Recruiter</option>
              <option value="RECRUITMENT_PAYMENT_SCAM">Recruitment Payment Scam</option>
              <option value="CONFLICTING_OFFER_RECORDS">Conflicting Offer Records</option>
              <option value="FORGED_SIGNATURES">Forged Signatures</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Suspected Organization (Optional)</label>
            <input type="text" value={suspectedOrgName} onChange={(e) => setSuspectedOrgName(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Suspected Domain / Email Domain (Optional)</label>
            <input type="text" value={suspectedDomain} onChange={(e) => setSuspectedDomain(e.target.value)} placeholder="e.g. careers-fake-corp.xyz" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Incident Description</label>
          <textarea required minLength={15} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what happened, including any payment requests or mismatched domains..." className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Supporting Evidence (PDF, PNG, JPG)</label>
          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-4 py-2 text-xs font-medium cursor-pointer">
            <Upload className="h-4 w-4 text-[#2563EB]" />
            <span>{evidenceFile ? evidenceFile.name : "Attach evidence file (optional)"}</span>
            <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)} />
          </label>
        </div>

        <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Submit Fraud Report
        </button>
      </form>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold">My Submitted Reports</h2>
        {reports.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No fraud reports submitted.</p>
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div key={r.id} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2563EB]">{r.caseNumber}</span>
                    {r.fraudCase && <StatusBadge status={r.fraudCase.status} />}
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">{formatDateTime(r.createdAt)}</span>
                </div>
                <p className="text-sm font-bold">{r.title}</p>
                <p className="text-xs text-[var(--text-secondary)]">{r.description}</p>
                {r.evidence.length > 0 && (
                  <p className="text-[11px] font-mono text-[var(--text-secondary)]">
                    Evidence SHA-256: {r.evidence[0].sha256Hash.slice(0, 24)}...
                  </p>
                )}
                {r.fraudCase?.decisions.map((d, i) => (
                  <div key={i} className="rounded-lg bg-[var(--bg-card)] p-2.5 text-xs border border-[var(--border-color)]">
                    <strong>Decision ({d.outcome.replace(/_/g, " ")}):</strong> {d.justification}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
