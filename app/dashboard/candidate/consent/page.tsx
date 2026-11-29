"use client";

import React, { useEffect, useState } from "react";
import { UserCheck, ShieldOff, Check, X, History } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime } from "@/lib/utils";

interface ConsentItem {
  id: string;
  purpose: string;
  requestedFieldsJson: string;
  requestedDuration: string;
  status: string;
  createdAt: string;
  organization: { name: string; primaryDomain: string; verificationStatus: string };
  requester: { email: string; profile?: { fullName: string; designation?: string | null } | null };
  grant?: {
    id: string;
    isOneTime: boolean;
    maxAccesses: number | null;
    accessCount: number;
    expiresAt: string;
    revokedAt: string | null;
    fields: Array<{ fieldName: string; approved: boolean }>;
    accessLogs: Array<{ id: string; fieldsViewed: string; accessedAt: string }>;
  } | null;
}

const FIELD_LABELS: Record<string, string> = {
  annualCtc: "Annual Recurring CTC",
  fixedSalary: "Fixed Salary",
  variableCompensation: "Variable Compensation",
  joiningBonus: "Joining Bonus",
  currency: "Currency",
  verificationStatus: "Issuer Verification Status",
};

export default function CandidateConsentPage() {
  const { pushToast } = useToast();
  const [requests, setRequests] = useState<ConsentItem[]>([]);
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/consent");
      if (res.ok) {
        const d = await res.json();
        setRequests(d.requests || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadRequests();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const toggleField = (reqId: string, field: string) => {
    // Never pre-selected! User explicitly toggles fields.
    setSelectedMap((prev) => {
      const curr = prev[reqId] || [];
      const next = curr.includes(field)
        ? curr.filter((f) => f !== field)
        : [...curr, field];
      return { ...prev, [reqId]: next };
    });
  };

  const handleAction = async (
    reqId: string,
    action: "APPROVE" | "REJECT" | "REVOKE",
    approvedFields?: string[]
  ) => {
    const res = await fetch(`/api/consent/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, approvedFields }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Action failed" });
    } else {
      pushToast({
        type: "success",
        title:
          action === "APPROVE"
            ? "Consent approved"
            : action === "REJECT"
            ? "Consent rejected"
            : "Consent revoked immediately",
      });
      loadRequests();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <UserCheck className="h-6 w-6 text-[#2563EB]" />
          Compensation Consent Requests
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          You own your compensation data. Declining a request never triggers fraud flags or penalties. Revoking consent blocks future access immediately (though previously viewed data cannot be erased from a viewer&apos;s memory).
        </p>
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-xs text-[var(--text-secondary)]">
          No compensation consent requests received yet.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((cr) => {
            const requestedFields = JSON.parse(cr.requestedFieldsJson) as string[];
            const chosen = selectedMap[cr.id] || [];
            const isActive =
              cr.status === "APPROVED" || cr.status === "PARTIALLY_APPROVED";

            return (
              <div
                key={cr.id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {cr.organization.name}
                      </h2>
                      <StatusBadge status={cr.status} />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Requested by{" "}
                      <strong>
                        {cr.requester.profile?.fullName || cr.requester.email}
                      </strong>{" "}
                      ({cr.organization.primaryDomain}) • Duration:{" "}
                      <strong>{cr.requestedDuration.replace(/_/g, " ")}</strong>
                    </p>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {formatDateTime(cr.createdAt)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[var(--bg-page)] p-3.5 border border-[var(--border-color)]">
                    <span className="font-semibold text-[var(--text-primary)] block">Stated Purpose</span>
                    <span className="text-[var(--text-secondary)]">{cr.purpose}</span>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5 border border-[var(--border-color)]">
                    <span className="font-semibold text-[var(--text-primary)] block">Always Private</span>
                    <span className="text-[var(--text-secondary)]">
                      Unselected fields, other offers, phone number, and personal documents remain hidden.
                    </span>
                  </div>
                </div>

                {cr.status === "PENDING" && (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      Select exact fields you consent to share (none pre-selected):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {requestedFields.map((f) => (
                        <label
                          key={f}
                          className="flex items-center gap-2.5 rounded-xl border border-[var(--border-color)] p-3 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <input
                            type="checkbox"
                            checked={chosen.includes(f)}
                            onChange={() => toggleField(cr.id, f)}
                          />
                          <span className="font-medium">{FIELD_LABELS[f] || f}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleAction(cr.id, "APPROVE", requestedFields)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-green-700"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve All Requested
                      </button>
                      <button
                        type="button"
                        disabled={chosen.length === 0}
                        onClick={() => handleAction(cr.id, "APPROVE", chosen)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        Approve Selected ({chosen.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(cr.id, "REJECT")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-red-300 text-[#DC2626] px-4 py-2 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}

                {cr.grant && (
                  <div className="border-t border-[var(--border-color)] pt-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[var(--text-secondary)]">Approved Fields: </span>
                        <span className="font-semibold">
                          {cr.grant.fields
                            .filter((f) => f.approved)
                            .map((f) => FIELD_LABELS[f.fieldName] || f.fieldName)
                            .join(", ")}
                        </span>
                      </div>
                      {isActive && !cr.grant.revokedAt && (
                        <button
                          type="button"
                          onClick={() => handleAction(cr.id, "REVOKE")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          <ShieldOff className="h-3.5 w-3.5" /> Revoke Access Now
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Expires: {formatDateTime(cr.grant.expiresAt)} • Accesses:{" "}
                      {cr.grant.accessCount}
                      {cr.grant.maxAccesses ? ` / ${cr.grant.maxAccesses}` : ""}
                      {cr.grant.revokedAt && ` • Revoked at ${formatDateTime(cr.grant.revokedAt)}`}
                    </p>

                    {cr.grant.accessLogs.length > 0 && (
                      <div className="rounded-xl bg-[var(--bg-page)] p-3 space-y-1">
                        <p className="font-semibold flex items-center gap-1 text-[11px]">
                          <History className="h-3.5 w-3.5 text-[#2563EB]" /> Access Audit History
                        </p>
                        {cr.grant.accessLogs.map((log) => (
                          <p key={log.id} className="text-[11px] text-[var(--text-secondary)]">
                            Accessed {formatDateTime(log.accessedAt)} — Fields:{" "}
                            {JSON.parse(log.fieldsViewed).join(", ")}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
