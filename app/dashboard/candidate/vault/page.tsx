"use client";

import React, { useEffect, useState } from "react";
import { Lock, Plus, ShieldCheck, Scale, Loader2 } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDate, formatINR, formatLPA } from "@/lib/utils";

interface VaultRecord {
  id: string;
  companyName: string;
  jobTitle: string;
  currency: string;
  isIssuerVerified: boolean;
  verifiedAt: string | null;
  createdAt: string;
  annualCtc: number;
  fixedSalary: number;
  variableCompensation: number;
  joiningBonus: number;
  verificationStatus: string;
}

export default function CompensationVaultPage() {
  const { pushToast } = useToast();
  const [records, setRecords] = useState<VaultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [annualCtc, setAnnualCtc] = useState("");
  const [fixedSalary, setFixedSalary] = useState("");
  const [variableCompensation, setVariableCompensation] = useState("");
  const [joiningBonus, setJoiningBonus] = useState("");
  const [saving, setSaving] = useState(false);

  const loadVault = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/compensation");
      if (res.ok) {
        const d = await res.json();
        setRecords(d.records || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadVault();
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/compensation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName,
          jobTitle,
          annualCtc: Number(annualCtc),
          fixedSalary: Number(fixedSalary || 0),
          variableCompensation: Number(variableCompensation || 0),
          joiningBonus: Number(joiningBonus || 0),
        }),
      });
      if (res.ok) {
        pushToast({
          type: "success",
          title: "Encrypted record saved",
          description: "Stored as self-declared (unverified) in your AES-256-GCM vault.",
        });
        setShowAdd(false);
        setCompanyName("");
        setJobTitle("");
        setAnnualCtc("");
        setFixedSalary("");
        setVariableCompensation("");
        setJoiningBonus("");
        loadVault();
      } else {
        const d = await res.json();
        pushToast({ type: "error", title: d.error || "Failed to save" });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Lock className="h-6 w-6 text-[#0D9488]" />
            Encrypted Compensation Vault
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            AES-256-GCM encrypted at rest. HR professionals never have access unless you explicitly approve a consent request.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> Add Self-Declared Record
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-4"
        >
          <h2 className="text-sm font-bold">Add Unverified Compensation Record</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="text" required placeholder="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="number" required min={1} placeholder="Annual CTC (INR)" value={annualCtc} onChange={(e) => setAnnualCtc(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="number" min={0} placeholder="Fixed Salary (INR)" value={fixedSalary} onChange={(e) => setFixedSalary(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="number" min={0} placeholder="Variable Pay (INR)" value={variableCompensation} onChange={(e) => setVariableCompensation(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            <input type="number" min={0} placeholder="Joining Bonus (INR)" value={joiningBonus} onChange={(e) => setJoiningBonus(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-xs font-semibold">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save Encrypted Record
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-xs text-[var(--text-secondary)]">
          Your Compensation Vault is empty. Claim a digitally issued offer or add a self-declared record.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {records.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--text-primary)]">
                      {r.companyName}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)]">{r.jobTitle}</p>
                  </div>
                  <StatusBadge
                    status={r.isIssuerVerified ? "VERIFIED_BY_ISSUER" : "UNVERIFIED"}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--bg-page)] p-3.5 text-xs">
                  <div>
                    <span className="text-[var(--text-secondary)] block">Annual CTC</span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      {formatINR(r.annualCtc)}
                    </span>
                    <span className="block text-[11px] text-[#0D9488] font-medium">
                      {formatLPA(r.annualCtc)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Fixed Pay</span>
                    <span className="font-semibold">{formatINR(r.fixedSalary)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Variable Pay</span>
                    <span className="font-semibold">{formatINR(r.variableCompensation)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-secondary)] block">Joining Bonus</span>
                    <span className="font-semibold">{formatINR(r.joiningBonus)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A]" />
                    {r.isIssuerVerified ? `Verified ${formatDate(r.verifiedAt)}` : "Self-declared record"}
                  </span>
                  <span>AES-256-GCM Encrypted</span>
                </div>
              </div>
            ))}
          </div>

          {/* Private Offer Comparison Calculator */}
          {records.length >= 2 && (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Scale className="h-5 w-5 text-[#2563EB]" />
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Private Offer Comparison Calculator
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Private to your account only. Compares recurring CTC vs first-year total cash across your vault records.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                      <th className="py-2 pr-4">Company & Role</th>
                      <th className="py-2 pr-4">Fixed</th>
                      <th className="py-2 pr-4">Variable</th>
                      <th className="py-2 pr-4">Recurring CTC</th>
                      <th className="py-2 pr-4">Joining Bonus</th>
                      <th className="py-2">First-Year Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-color)]">
                    {records.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4 font-semibold">
                          {r.companyName} <span className="font-normal text-[var(--text-secondary)]">({r.jobTitle})</span>
                        </td>
                        <td className="py-2.5 pr-4">{formatINR(r.fixedSalary)}</td>
                        <td className="py-2.5 pr-4">{formatINR(r.variableCompensation)}</td>
                        <td className="py-2.5 pr-4 font-semibold">{formatINR(r.annualCtc)}</td>
                        <td className="py-2.5 pr-4">{formatINR(r.joiningBonus)}</td>
                        <td className="py-2.5 font-bold text-[#2563EB]">
                          {formatINR(r.annualCtc + r.joiningBonus)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
