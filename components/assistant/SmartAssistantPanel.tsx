"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, RefreshCw, ArrowRight, X } from "lucide-react";

interface Recommendation {
  id: string;
  title: string;
  reason: string;
  severity: "INFO" | "REMINDER" | "WARNING" | "HIGH";
  suggestedAction: string;
  actionHref: string;
}

const SEVERITY_BADGE: Record<string, string> = {
  HIGH: "bg-red-50 text-[#DC2626] border-red-200",
  WARNING: "bg-amber-50 text-amber-800 border-amber-200",
  REMINDER: "bg-blue-50 text-[#2563EB] border-blue-200",
  INFO: "bg-slate-100 text-slate-700 border-slate-200",
};

export function SmartAssistantPanel() {
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/assistant");
      if (res.ok) {
        const d = await res.json();
        setRecs(d.recommendations || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const visible = recs.filter((r) => !dismissed.includes(r.id));

  return (
    <section
      aria-label="OfferTrust Smart Assistant"
      className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#2563EB]" />
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            OfferTrust Smart Assistant
          </h2>
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
            Rule-Driven Decision Support
          </span>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Refresh assistant recommendations"
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
      ) : visible.length === 0 ? (
        <p className="text-xs text-[var(--text-secondary)]">
          All caught up—no urgent contextual actions detected right now.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-3.5 flex flex-col justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${SEVERITY_BADGE[r.severity] || SEVERITY_BADGE.INFO}`}
                  >
                    {r.severity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDismissed((prev) => [...prev, r.id])}
                    aria-label={`Dismiss ${r.title}`}
                    className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mt-1.5 font-bold text-[var(--text-primary)]">{r.title}</p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">{r.reason}</p>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-[var(--border-color)]">
                <span className="text-[11px] text-[var(--text-secondary)] truncate pr-2">
                  {r.suggestedAction}
                </span>
                <Link
                  href={r.actionHref}
                  className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline shrink-0"
                >
                  Open <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
