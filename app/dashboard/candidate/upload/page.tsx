"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Loader2, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";

export default function CandidateUploadPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [offerRef, setOfferRef] = useState("");
  const [recruiterEmail, setRecruiterEmail] = useState("");
  const [annualCtc, setAnnualCtc] = useState("");
  const [fixedSalary, setFixedSalary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (f: File | null) => {
    setError(null);
    if (!f) {
      setFile(null);
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("File exceeds the 10 MB maximum limit.");
      return;
    }
    setFile(f);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a PDF, PNG, or JPEG offer document.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (companyName) fd.append("companyName", companyName);
      if (jobTitle) fd.append("jobTitle", jobTitle);
      if (offerRef) fd.append("offerRef", offerRef);
      if (recruiterEmail) fd.append("recruiterEmail", recruiterEmail);
      if (annualCtc) fd.append("annualCtc", annualCtc);
      if (fixedSalary) fd.append("fixedSalary", fixedSalary);

      const res = await fetch("/api/offers/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
      } else {
        pushToast({
          type: "success",
          title: "Document analyzed",
          description: `Status: ${data.verificationResult.verificationStatus.replace(/_/g, " ")}`,
        });
        router.push(`/dashboard/candidate/offers/${data.document.id}`);
      }
    } catch {
      setError("Network error during upload.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">
          Upload & Verify Offer Letter
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Stage 1: Select PDF/Image (max 10 MB) • Stage 2: Optional manual details • Stage 3: View cryptographic, duplicate & risk analysis.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-6"
      >
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileChange(e.dataTransfer.files?.[0] || null);
          }}
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-color)] bg-[var(--bg-page)] p-8 text-center cursor-pointer hover:border-[#2563EB] transition-colors"
        >
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
          {file ? (
            <div className="flex items-center gap-3 text-sm">
              <FileText className="h-8 w-8 text-[#2563EB]" />
              <div className="text-left">
                <p className="font-semibold text-[var(--text-primary)]">{file.name}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {(file.size / 1024).toFixed(1)} KB • Ready for SHA-256 & text/OCR analysis
                </p>
              </div>
            </div>
          ) : (
            <>
              <Upload className="h-10 w-10 text-[#2563EB] mb-3" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Drag and drop your offer letter here, or click to browse
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Supports PDF, PNG, JPG, JPEG up to 10 MB
              </p>
            </>
          )}
        </label>

        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Optional Candidate-Entered Details (Auto-extracted if left blank)
          </h2>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Candidate-entered fields are clearly separated from issuer-verified records and never auto-verify an offer.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Company Name</label>
              <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="e.g. Aether FinTech Pvt Ltd" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Job Title</label>
              <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Software Engineer" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Offer Reference Number</label>
              <input type="text" value={offerRef} onChange={(e) => setOfferRef(e.target.value)} placeholder="e.g. OT-2026-..." className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Recruiter Email</label>
              <input type="email" value={recruiterEmail} onChange={(e) => setRecruiterEmail(e.target.value)} placeholder="hr@company.in" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Annual CTC (INR)</label>
              <input type="number" min={0} value={annualCtc} onChange={(e) => setAnnualCtc(e.target.value)} placeholder="1200000" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fixed Salary (INR)</label>
              <input type="number" min={0} value={fixedSalary} onChange={(e) => setFixedSalary(e.target.value)} placeholder="1000000" className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Running Extraction, Duplicate & Risk Pipeline...
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" /> Submit & Analyze Offer
            </>
          )}
        </button>
      </form>
    </div>
  );
}
