"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { formatINR } from "@/lib/utils";

export default function HrIssueOfferPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [employmentType, setEmploymentType] = useState("Full-Time");
  const [workLocation, setWorkLocation] = useState("Bengaluru, India");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [joiningDate, setJoiningDate] = useState("");
  const [annualFixed, setAnnualFixed] = useState("1200000");
  const [annualVariable, setAnnualVariable] = useState("150000");
  const [employerContributions, setEmployerContributions] = useState("72000");
  const [joiningBonus, setJoiningBonus] = useState("100000");
  const [esopDetails, setEsopDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fixedNum = Number(annualFixed) || 0;
  const varNum = Number(annualVariable) || 0;
  const empNum = Number(employerContributions) || 0;
  const jbNum = Number(joiningBonus) || 0;
  const recurringCtc = fixedNum + varNum + empNum;
  const firstYearTotal = recurringCtc + jbNum;

  const handleSubmit = async (action: "ISSUE" | "DRAFT") => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateName,
          candidateEmail,
          jobTitle,
          department,
          employmentType,
          workLocation,
          issueDate,
          joiningDate: joiningDate || undefined,
          annualFixed: fixedNum,
          annualVariable: varNum,
          employerContributions: empNum,
          joiningBonus: jbNum,
          esopDetails: esopDetails || undefined,
          action,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast({ type: "error", title: data.error || "Failed to create offer" });
      } else {
        pushToast({
          type: "success",
          title:
            action === "ISSUE"
              ? `Offer ${data.offer.offerRef} issued & signed!`
              : `Draft ${data.offer.offerRef} saved`,
        });
        router.push("/dashboard/hr");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <FilePlus2 className="h-6 w-6 text-[#0D9488]" />
          Issue Digitally Verifiable Offer Letter
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Generates a PDF offer letter with embedded QR verification link, SHA-256 manifest, and Ed25519 signature.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-6">
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#2563EB]">1. Candidate & Role Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Candidate Full Name</label>
              <input type="text" required value={candidateName} onChange={(e) => setCandidateName(e.target.value)} placeholder="Aarav Sharma" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Candidate Email</label>
              <input type="email" required value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} placeholder="candidate@example.test" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Job Title</label>
              <input type="text" required value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="Senior Backend Engineer" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Work Location</label>
              <input type="text" required value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Department</label>
              <input type="text" value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Employment Type</label>
              <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm">
                <option>Full-Time</option>
                <option>Internship</option>
                <option>Contract</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Issue Date</label>
              <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Joining Date</label>
              <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        <div className="space-y-3 border-t border-[var(--border-color)] pt-5">
          <h2 className="text-sm font-bold text-[#0D9488]">2. Compensation Breakdown (INR)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Annual Fixed (INR)</label>
              <input type="number" min={0} value={annualFixed} onChange={(e) => setAnnualFixed(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Annual Variable (INR)</label>
              <input type="number" min={0} value={annualVariable} onChange={(e) => setAnnualVariable(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Employer PF/Gratuity</label>
              <input type="number" min={0} value={employerContributions} onChange={(e) => setEmployerContributions(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">One-Time Joining Bonus</label>
              <input type="number" min={0} value={joiningBonus} onChange={(e) => setJoiningBonus(e.target.value)} className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">ESOP / Equity Details (Optional)</label>
            <input type="text" value={esopDetails} onChange={(e) => setEsopDetails(e.target.value)} placeholder="e.g. 2,000 ESOPs vesting over 4 years" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[var(--bg-page)] p-4 border border-[var(--border-color)]">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Annual Recurring CTC</span>
              <p className="text-lg font-bold text-[var(--text-primary)]">{formatINR(recurringCtc)}</p>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)]">First-Year Total Compensation</span>
              <p className="text-lg font-bold text-[#2563EB]">{formatINR(firstYearTotal)}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("DRAFT")}
            className="rounded-xl border border-[var(--border-color)] px-5 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("ISSUE")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-6 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            Sign & Issue Offer PDF
          </button>
        </div>
      </div>
    </div>
  );
}
