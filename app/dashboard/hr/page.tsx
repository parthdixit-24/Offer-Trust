"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  Download,
  Search,
  Ban,
  RefreshCw,
  FileCheck2,
  UserCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { SmartAssistantPanel } from "@/components/assistant/SmartAssistantPanel";
import { formatDate, formatINR } from "@/lib/utils";

interface HrOffer {
  id: string;
  offerRef: string;
  publicToken: string;
  candidateName: string;
  candidateEmail: string;
  status: string;
  currentVersion: number;
  organization?: { name: string; verificationStatus: string } | null;
  versions: Array<{
    jobTitle: string;
    annualRecurringCtc: number;
    firstYearTotal: number;
    issueDate: string;
  }>;
}

export default function HrOverviewPage() {
  const { pushToast } = useToast();
  const [offers, setOffers] = useState<HrOffer[]>([]);
  const [consentCount, setConsentCount] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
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
        setOffers(d.offers || []);
      }
      if (conRes.ok) {
        const c = await conRes.json();
        setConsentCount(
          (c.requests || []).filter(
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

  const handleRevoke = async (offerId: string, offerRef: string) => {
    const reason = window.prompt(
      `Enter mandatory revocation reason for ${offerRef} (min 5 characters):`
    );
    if (!reason) return;
    const res = await fetch(`/api/offers/${offerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REVOKE", reason }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Revocation failed" });
    } else {
      pushToast({ type: "success", title: `Offer ${offerRef} revoked` });
      loadData();
    }
  };

  const handleRevise = async (offer: HrOffer) => {
    const newCtcStr = window.prompt(
      `Create Version ${offer.currentVersion + 1} for ${offer.offerRef}. Enter new Annual Fixed (INR):`,
      String(offer.versions[0]?.annualRecurringCtc || 1000000)
    );
    if (!newCtcStr) return;
    const annualFixed = parseInt(newCtcStr, 10);
    if (Number.isNaN(annualFixed) || annualFixed <= 0) return;

    const res = await fetch(`/api/offers/${offer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REVISE", annualFixed }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Revision failed" });
    } else {
      pushToast({
        type: "success",
        title: `Version ${offer.currentVersion + 1} issued`,
      });
      loadData();
    }
  };

  const filtered = offers.filter((o) => {
    const matchesStatus = statusFilter === "ALL" || o.status === statusFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      o.offerRef.toLowerCase().includes(q) ||
      o.candidateName.toLowerCase().includes(q) ||
      o.candidateEmail.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            HR Recruitment Operations
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Issue cryptographically signed offers, manage versions, and review candidate-approved compensation checks.
          </p>
        </div>
        <Link
          href="/dashboard/hr/issue"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 shadow-sm"
        >
          <FilePlus2 className="h-4 w-4" /> Issue New Offer
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>Total Offers</span>
            <FileCheck2 className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{offers.length}</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>Active Issued</span>
            <FileCheck2 className="h-4 w-4 text-[#16A34A]" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {offers.filter((o) => o.status === "ISSUED").length}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>Revoked</span>
            <Ban className="h-4 w-4 text-[#DC2626]" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {offers.filter((o) => o.status === "REVOKED").length}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm">
          <div className="flex justify-between text-xs text-[var(--text-secondary)]">
            <span>Approved Consents</span>
            <UserCheck className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-bold">{consentCount}</p>
        </div>
      </div>

      <SmartAssistantPanel />

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Offer Ref, candidate name, or email..."
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="ISSUED">Issued</option>
            <option value="DRAFT">Draft</option>
            <option value="REVOKED">Revoked</option>
          </select>
        </div>

        {loading ? (
          <div className="h-32 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No offers found matching your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-4">Offer Ref</th>
                  <th className="py-2.5 pr-4">Candidate</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Recurring CTC</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Issued</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {filtered.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-[#2563EB]">
                      {o.offerRef} <span className="text-[10px] text-[var(--text-secondary)]">v{o.currentVersion}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold">{o.candidateName}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">{o.candidateEmail}</p>
                    </td>
                    <td className="py-3 pr-4">{o.versions[0]?.jobTitle || "—"}</td>
                    <td className="py-3 pr-4 font-semibold">
                      {formatINR(o.versions[0]?.annualRecurringCtc)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-3 pr-4">{formatDate(o.versions[0]?.issueDate)}</td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      {o.status !== "DRAFT" && (
                        <a
                          href={`/api/offers/${o.id}/download`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2.5 py-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </a>
                      )}
                      {o.status === "ISSUED" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRevise(o)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2.5 py-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <RefreshCw className="h-3 w-3" /> Revise
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRevoke(o.id, o.offerRef)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 text-[#DC2626] px-2.5 py-1 hover:bg-red-50"
                          >
                            <Ban className="h-3 w-3" /> Revoke
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
