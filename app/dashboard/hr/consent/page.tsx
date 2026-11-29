"use client";

import React, { useEffect, useState } from "react";
import { UserCheck, Send, Eye, Loader2 } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime, formatINR } from "@/lib/utils";

interface HrConsentItem {
  id: string;
  purpose: string;
  requestedFieldsJson: string;
  requestedDuration: string;
  status: string;
  createdAt: string;
  candidate: { email: string; profile?: { fullName: string } | null };
  grant?: { expiresAt: string; accessCount: number; maxAccesses: number | null } | null;
}

export default function HrConsentPage() {
  const { pushToast } = useToast();
  const [requests, setRequests] = useState<HrConsentItem[]>([]);
  const [candidateEmail, setCandidateEmail] = useState("");
  const [purpose, setPurpose] = useState("Pre-offer compensation verification");
  const [requestedDuration, setRequestedDuration] = useState("7_DAYS");
  const [fields, setFields] = useState<string[]>([
    "annualCtc",
    "fixedSalary",
    "verificationStatus",
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [viewedData, setViewedData] = useState<Record<string, unknown> | null>(null);

  const loadConsents = async () => {
    const res = await fetch("/api/consent");
    if (res.ok) {
      const d = await res.json();
      setRequests(d.requests || []);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadConsents();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const toggleField = (f: string) => {
    setFields((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]
    );
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateEmail,
          purpose,
          requestedFields: fields,
          requestedDuration,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: d.error || "Request failed" });
      } else {
        pushToast({ type: "success", title: "Consent request queued", description: d.message });
        setCandidateEmail("");
        loadConsents();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewAuthorized = async (id: string) => {
    const res = await fetch(`/api/consent/${id}`);
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Access denied" });
      setViewedData(null);
    } else {
      setViewedData(d);
      pushToast({
        type: "info",
        title: "Authorized compensation retrieved",
        description: "This access event has been logged in the audit trail.",
      });
      loadConsents();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <UserCheck className="h-6 w-6 text-[#0D9488]" />
          Compensation Verification Consent
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Request field-level, time-bound access to a candidate&apos;s encrypted Compensation Vault. Bulk export is disabled.
        </p>
      </div>

      <form
        onSubmit={handleRequest}
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4"
      >
        <h2 className="text-sm font-bold">Send New Consent Request</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Candidate Email</label>
            <input type="email" required value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} placeholder="candidate@example.test" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Access Duration</label>
            <select value={requestedDuration} onChange={(e) => setRequestedDuration(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm">
              <option value="ONE_TIME">One-Time Access</option>
              <option value="24_HOURS">24 Hours</option>
              <option value="7_DAYS">7 Days</option>
              <option value="30_DAYS">30 Days</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Purpose</label>
            <input type="text" required value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 text-xs">
          {["annualCtc", "fixedSalary", "variableCompensation", "joiningBonus", "verificationStatus"].map((f) => (
            <label key={f} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-1.5 cursor-pointer">
              <input type="checkbox" checked={fields.includes(f)} onChange={() => toggleField(f)} />
              <span>{f}</span>
            </label>
          ))}
        </div>

        <button type="submit" disabled={submitting} className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Send Consent Request
        </button>
      </form>

      {viewedData && (
        <div className="rounded-2xl border-2 border-[#0D9488] bg-[var(--bg-card)] p-5 shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0D9488]">
              Consent-Authorized Compensation View (Non-Exportable)
            </h3>
            <button type="button" onClick={() => setViewedData(null)} className="text-xs underline">
              Close
            </button>
          </div>
          <p className="text-xs">
            <strong>{String(viewedData.companyName)}</strong> — {String(viewedData.jobTitle)}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
            {Object.entries((viewedData.compensation as Record<string, unknown>) || {}).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-[var(--bg-page)] p-3 border border-[var(--border-color)]">
                <span className="text-[var(--text-secondary)] block">{k}</span>
                <span className="font-bold">
                  {typeof v === "number" ? formatINR(v) : String(v)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold">Sent Consent Requests</h2>
        {requests.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No consent requests sent yet.</p>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{r.candidate.profile?.fullName || r.candidate.email}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-[var(--text-secondary)] mt-1">
                    {r.purpose} • Duration: {r.requestedDuration.replace(/_/g, " ")} • {formatDateTime(r.createdAt)}
                  </p>
                </div>
                {(r.status === "APPROVED" || r.status === "PARTIALLY_APPROVED") && (
                  <button
                    type="button"
                    onClick={() => handleViewAuthorized(r.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Eye className="h-3.5 w-3.5" /> View Authorized Fields
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
