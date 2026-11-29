"use client";

import React, { useEffect, useState } from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Search, ShieldAlert, Info } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface PublicRegistryEntry {
  id: string;
  entryCode: string;
  entityType: string;
  identifierValue: string;
  scamType: string;
  severity: string;
  status: string;
  publicSummary: string;
  decidedAt: string;
  organization?: { name: string } | null;
}

export default function PublicRegistryPage() {
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<PublicRegistryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadEntries = async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/registry?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setEntries(data.entries || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/registry?q=")
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setEntries(data.entries || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadEntries(query);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
              <ShieldAlert className="h-4 w-4" />
              Evidence-Backed Fraud Intelligence
            </div>
            <h1 className="text-3xl font-bold text-[var(--text-primary)]">
              OfferTrust Public Registry
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
              Search confirmed fraudulent recruitment domains, scam websites, and revoked fraudulent offer identifiers. Entries are published only after evidence-backed administrator review and remain subject to formal appeal.
            </p>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-4 flex items-start gap-3 text-xs text-blue-800 dark:text-blue-200">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Fairness Notice:</strong> Absence from this registry does not guarantee an employer is legitimate, and unregistered employers are never listed here merely for being unregistered. Private individual identities are never exposed.
            </span>
          </div>

          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by domain, offer reference, scam type, or registry code..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#0F172A] dark:bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              Search
            </button>
          </form>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center text-sm text-[var(--text-secondary)]">
              No public Trust Registry entries matched your search.
            </div>
          ) : (
            <div className="space-y-4">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold text-[#2563EB]">
                        {entry.entryCode}
                      </span>
                      <span className="text-xs rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-medium">
                        {entry.entityType.replace(/_/g, " ")}
                      </span>
                      <StatusBadge status={entry.status} />
                    </div>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Decided: {formatDate(entry.decidedAt)}
                    </span>
                  </div>

                  <h2 className="mt-2 text-base font-bold text-[var(--text-primary)] font-mono">
                    {entry.identifierValue}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-[#DC2626]">
                    {entry.scamType} • Severity: {entry.severity}
                  </p>
                  <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {entry.publicSummary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
