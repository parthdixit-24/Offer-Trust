"use client";

import React, { useEffect, useState } from "react";
import { Building2, Search, Globe, Info } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatDate } from "@/lib/utils";

interface CompanyDirectoryItem {
  id: string;
  name: string;
  industry: string;
  companySize: string;
  website: string;
  primaryDomain: string;
  verificationStatus: string;
  verifiedAt: string | null;
  domains: Array<{ domain: string }>;
  registryEntries: Array<{ entryCode: string; scamType: string; status: string }>;
}

export function VerifiedCompaniesPanel() {
  const [companies, setCompanies] = useState<CompanyDirectoryItem[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  const load = async (query = q, st = status) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (st) params.set("status", st);
      const res = await fetch(`/api/companies?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setCompanies(d.companies || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load("", ""));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Building2 className="h-6 w-6 text-[#2563EB]" />
          Verified Company Directory
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Inspect registered organizations, their official recruitment domains, and verification status.
        </p>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-3.5 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          A Verified badge means the organization completed OfferTrust&apos;s identity review. It does not guarantee that every external message claiming that company&apos;s name is authentic—always check the sender&apos;s domain.
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(q, status);
        }}
        className="flex flex-wrap gap-3"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search company name, industry, or domain..."
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void load(q, e.target.value);
          }}
          className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending Review</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <button type="submit" className="rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white">
          Search
        </button>
      </form>

      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {companies.map((c) => (
            <div key={c.id} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">{c.name}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {c.industry} • {c.companySize} employees
                  </p>
                </div>
                <StatusBadge status={c.verificationStatus} />
              </div>
              <div className="text-xs space-y-1">
                <p className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span className="font-mono">@{c.primaryDomain}</span>
                </p>
                <p className="text-[var(--text-secondary)]">
                  Website: {c.website}
                  {c.verifiedAt ? ` • Verified ${formatDate(c.verifiedAt)}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
