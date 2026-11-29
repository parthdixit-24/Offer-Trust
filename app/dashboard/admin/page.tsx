"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  FileWarning,
  Scale,
  History,
  CheckCircle2,
  ShieldCheck,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { SmartAssistantPanel } from "@/components/assistant/SmartAssistantPanel";
import { formatDateTime } from "@/lib/utils";

interface AdminOrg {
  id: string;
  name: string;
  primaryDomain: string;
  website: string;
  verificationStatus: string;
  createdAt: string;
}

interface AdminFraud {
  id: string;
  caseNumber: string;
  title: string;
  category: string;
  suspectedDomain: string | null;
  suspectedOrgName: string | null;
  fraudCase: { id: string; status: string; severity: string } | null;
}

interface AdminAppeal {
  id: string;
  reason: string;
  status: string;
  canReview: boolean;
  registryEntry: { entryCode: string; identifierValue: string; scamType: string };
  submittedBy: { email: string };
}

interface AuditItem {
  id: string;
  sequenceNumber: number;
  actorRole: string;
  action: string;
  resourceType: string;
  currentHash: string;
  createdAt: string;
}

export default function AdminDashboardPage() {
  const { pushToast } = useToast();
  const [orgs, setOrgs] = useState<AdminOrg[]>([]);
  const [reports, setReports] = useState<AdminFraud[]>([]);
  const [appeals, setAppeals] = useState<AdminAppeal[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [integrity, setIntegrity] = useState<{
    valid: boolean;
    totalEvents: number;
    details: string;
  } | null>(null);

  const loadAll = async () => {
    const [oRes, fRes, aRes, lRes] = await Promise.all([
      fetch("/api/organizations"),
      fetch("/api/fraud"),
      fetch("/api/appeals"),
      fetch("/api/audit"),
    ]);
    if (oRes.ok) setOrgs((await oRes.json()).organizations || []);
    if (fRes.ok) setReports((await fRes.json()).reports || []);
    if (aRes.ok) setAppeals((await aRes.json()).appeals || []);
    if (lRes.ok) {
      const l = await lRes.json();
      setLogs(l.logs || []);
      setIntegrity(l.integrity || null);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const reviewOrg = async (organizationId: string, status: "VERIFIED" | "REJECTED") => {
    const res = await fetch("/api/organizations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "REVIEW_ORG",
        organizationId,
        status,
        notes: `Manual admin review: ${status}`,
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Organization marked ${status}` });
      loadAll();
    }
  };

  const decideFraud = async (
    fraudCaseId: string,
    status: "CONFIRMED_FRAUD" | "RESOLVED_NO_VIOLATION"
  ) => {
    const justification = window.prompt(
      "Enter documented investigation justification (min 5 chars):"
    );
    if (!justification) return;
    const res = await fetch(`/api/fraud/${fraudCaseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, justification }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Fraud case updated to ${status}` });
      loadAll();
    }
  };

  const publishToRegistry = async (r: AdminFraud) => {
    if (!r.fraudCase) return;
    const identifierValue =
      r.suspectedDomain || r.suspectedOrgName || r.caseNumber;
    const justification = window.prompt(
      `Publish "${identifierValue}" to OfferTrust Registry? Enter justification (min 10 chars):`,
      "Confirmed recruitment scam based on reviewed evidence."
    );
    if (!justification) return;

    const res = await fetch("/api/registry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fraudCaseId: r.fraudCase.id,
        entityType: r.suspectedDomain ? "DOMAIN" : "ORGANIZATION",
        identifierValue,
        scamType: r.category.replace(/_/g, " "),
        severity: "HIGH",
        publicSummary: r.title,
        justification,
        isPublic: true,
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Published to Trust Registry" });
      loadAll();
    } else {
      const d = await res.json();
      pushToast({ type: "error", title: d.error || "Failed to publish" });
    }
  };

  const reviewAppeal = async (appealId: string, decision: "APPROVED" | "REJECTED") => {
    const reviewDecision = window.prompt("Explain the reason for this appeal decision.")?.trim();
    if (!reviewDecision) return;
    const res = await fetch("/api/appeals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appealId,
        decision,
        reviewDecision,
      }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: `Appeal ${decision.toLowerCase()}` });
      loadAll();
    } else {
      const data = await res.json();
      pushToast({ type: "error", title: data.error || "Appeal review failed." });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Platform Governance & Investigations
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Manual organization verification, evidence-backed fraud decisions, Trust Registry governance, and audit chain integrity.
        </p>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <span className="text-xs text-[var(--text-secondary)]">Organizations</span>
          <p className="mt-1 text-2xl font-bold">{orgs.length}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <span className="text-xs text-[var(--text-secondary)]">Fraud Reports</span>
          <p className="mt-1 text-2xl font-bold">{reports.length}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <span className="text-xs text-[var(--text-secondary)]">Registry Appeals</span>
          <p className="mt-1 text-2xl font-bold">{appeals.length}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <span className="text-xs text-[var(--text-secondary)]">Audit Chain</span>
          <p className={`mt-1 text-sm font-bold ${integrity?.valid ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
            {integrity?.valid ? `INTACT (${integrity.totalEvents} events)` : "Checking..."}
          </p>
        </div>
      </div>

      {/* Company Verification Queue */}
      <SmartAssistantPanel />
      <div id="orgs" className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Building2 className="h-5 w-5 text-[#2563EB]" /> Organization Verification Queue
        </h2>
        <div className="space-y-3">
          {orgs.map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{o.name}</span>
                  <StatusBadge status={o.verificationStatus} />
                </div>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  Domain: @{o.primaryDomain} • {o.website}
                </p>
              </div>
              {o.verificationStatus !== "VERIFIED" && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => reviewOrg(o.id, "VERIFIED")} className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-semibold text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button type="button" onClick={() => reviewOrg(o.id, "REJECTED")} className="inline-flex items-center gap-1 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white">
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Fraud Cases */}
      <div id="fraud" className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <FileWarning className="h-5 w-5 text-[#DC2626]" /> Fraud Investigation Cases
        </h2>
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#2563EB]">{r.caseNumber}</span>
                  {r.fraudCase && <StatusBadge status={r.fraudCase.status} />}
                </div>
                <p className="font-bold mt-1">{r.title}</p>
                <p className="text-[var(--text-secondary)]">
                  Target: {r.suspectedDomain || r.suspectedOrgName || "Unspecified"}
                </p>
              </div>
              {r.fraudCase && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => decideFraud(r.fraudCase!.id, "CONFIRMED_FRAUD")} className="rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white">
                    Confirm Fraud
                  </button>
                  <button type="button" onClick={() => decideFraud(r.fraudCase!.id, "RESOLVED_NO_VIOLATION")} className="rounded-lg border border-[var(--border-color)] px-3 py-1.5 font-semibold">
                    No Violation
                  </button>
                  <button type="button" onClick={() => publishToRegistry(r)} disabled={r.fraudCase.status !== "CONFIRMED_FRAUD"} title={r.fraudCase.status !== "CONFIRMED_FRAUD" ? "Confirm fraud before publishing" : undefined} className="rounded-lg bg-[#0F172A] dark:bg-[#2563EB] px-3 py-1.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    Publish to Registry
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Appeals */}
      <div id="registry" className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Scale className="h-5 w-5 text-[#F59E0B]" /> Trust Registry Appeals
        </h2>
        {appeals.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">No appeals submitted.</p>
        ) : (
          <div className="space-y-3">
            {appeals.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold">{a.registryEntry.entryCode}</span>
                    <StatusBadge status={a.status} />
                  </div>
                  <p className="mt-1 font-semibold">{a.registryEntry.identifierValue}</p>
                  <p className="text-[var(--text-secondary)]">Reason: {a.reason} (by {a.submittedBy.email})</p>
                </div>
                {a.canReview && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => reviewAppeal(a.id, "APPROVED")} className="rounded-lg bg-[#16A34A] px-3 py-1.5 font-semibold text-white">
                      Approve & Clear
                    </button>
                    <button type="button" onClick={() => reviewAppeal(a.id, "REJECTED")} className="rounded-lg bg-[#DC2626] px-3 py-1.5 font-semibold text-white">
                      Reject Appeal
                    </button>
                  </div>
                )}
                {!a.canReview && ["SUBMITTED", "UNDER_REVIEW"].includes(a.status) && (
                  <p className="text-[var(--text-secondary)]">Requires an independent administrator.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Trail Integrity */}
      <div id="audit" className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <History className="h-5 w-5 text-[#0D9488]" /> Tamper-Evident Audit Trail
          </h2>
          {integrity && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-[#16A34A]">
              <ShieldCheck className="h-4 w-4" /> {integrity.details}
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2 pr-3">SHA-256 Chain Hash</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {logs.slice(0, 20).map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 font-mono">{l.sequenceNumber}</td>
                  <td className="py-2 pr-3 font-semibold">{l.action}</td>
                  <td className="py-2 pr-3">{l.actorRole}</td>
                  <td className="py-2 pr-3">{l.resourceType}</td>
                  <td className="py-2 pr-3 font-mono text-[11px] text-[var(--text-secondary)]">
                    {l.currentHash.slice(0, 20)}...
                  </td>
                  <td className="py-2">{formatDateTime(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
