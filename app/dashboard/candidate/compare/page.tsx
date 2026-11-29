"use client";

import React, { useEffect, useState } from "react";
import { Scale, Plus, Info } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { formatINR } from "@/lib/utils";
import { useToast } from "@/components/shared/ToastProvider";

interface CompItem {
  id: string;
  companyName: string;
  jobTitle: string;
  annualCtc: number;
  fixedSalary: number;
  variableCompensation: number;
  joiningBonus: number;
  isIssuerVerified: boolean;
}

export default function SmartOfferComparisonPage() {
  const { pushToast } = useToast();
  const [records, setRecords] = useState<CompItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [annualCtc, setAnnualCtc] = useState("");
  const [fixedSalary, setFixedSalary] = useState("");
  const [variableCompensation, setVariableCompensation] = useState("");
  const [joiningBonus, setJoiningBonus] = useState("");

  const load = async () => {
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
    const id = requestAnimationFrame(() => void load());
    return () => cancelAnimationFrame(id);
  }, []);

  const addSelfReported = async (e: React.FormEvent) => {
    e.preventDefault();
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
      pushToast({ type: "success", title: "Self-reported offer added to comparison" });
      setShowAdd(false);
      setCompanyName("");
      setJobTitle("");
      setAnnualCtc("");
      setFixedSalary("");
      setVariableCompensation("");
      setJoiningBonus("");
      void load();
    }
  };

  const chartData = records.map((r) => ({
    name: r.companyName.split(" ").slice(0, 2).join(" "),
    Fixed: r.fixedSalary,
    Variable: r.variableCompensation,
    "Joining Bonus": r.joiningBonus,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Scale className="h-6 w-6 text-[#2563EB]" />
            Smart Offer Comparison
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Compare your offers privately. Recurring CTC, one-time bonuses, and monthly gross equivalents are separated clearly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add Offer to Compare
        </button>
      </div>

      <div className="rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-3.5 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Calculation Note:</strong> Monthly Gross Equivalent = Fixed Annual Salary / 12 (before income tax, PF, and statutory deductions—this is <strong>not</strong> take-home in-hand salary). Comparison data stays strictly private.
        </span>
      </div>

      {showAdd && (
        <form onSubmit={addSelfReported} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <input type="text" required placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="text" required placeholder="Job Role" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="number" required min={1} placeholder="Annual Recurring CTC (INR)" value={annualCtc} onChange={(e) => setAnnualCtc(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="number" min={0} placeholder="Fixed Annual Salary (INR)" value={fixedSalary} onChange={(e) => setFixedSalary(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="number" min={0} placeholder="Variable Pay (INR)" value={variableCompensation} onChange={(e) => setVariableCompensation(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <input type="number" min={0} placeholder="Joining Bonus (INR)" value={joiningBonus} onChange={(e) => setJoiningBonus(e.target.value)} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2" />
          <button type="submit" className="sm:col-span-3 rounded-xl bg-[#0D9488] px-4 py-2 font-semibold text-white">
            Save Self-Reported Offer
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      ) : records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-color)] p-10 text-center text-xs text-[var(--text-secondary)]">
          No offers in your vault yet. Claim an offer or add a self-reported offer to compare.
        </div>
      ) : (
        <>
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm">
            <h2 className="text-sm font-bold mb-4">Compensation Breakdown Chart (INR)</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Fixed" stackId="a" fill="#2563EB" />
                  <Bar dataKey="Variable" stackId="a" fill="#0D9488" />
                  <Bar dataKey="Joining Bonus" stackId="a" fill="#F59E0B" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-4">Company &amp; Role</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2 pr-4">Fixed Annual</th>
                  <th className="py-2 pr-4">Monthly Gross (Pre-Tax)</th>
                  <th className="py-2 pr-4">Recurring CTC</th>
                  <th className="py-2 pr-4">Joining Bonus</th>
                  <th className="py-2">1st Year Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4">
                      <p className="font-bold">{r.companyName}</p>
                      <p className="text-[var(--text-secondary)]">{r.jobTitle}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={r.isIssuerVerified ? "VERIFIED_BY_ISSUER" : "UNVERIFIED"} />
                    </td>
                    <td className="py-3 pr-4">{formatINR(r.fixedSalary)}</td>
                    <td className="py-3 pr-4">{formatINR(Math.round(r.fixedSalary / 12))}</td>
                    <td className="py-3 pr-4 font-semibold">{formatINR(r.annualCtc)}</td>
                    <td className="py-3 pr-4">{formatINR(r.joiningBonus)}</td>
                    <td className="py-3 font-bold text-[#2563EB]">
                      {formatINR(r.annualCtc + r.joiningBonus)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
