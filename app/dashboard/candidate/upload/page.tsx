"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload, FileText, Loader2, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { demoOffers, demoOfferUrl } from "@/lib/demo-offers";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const offerFields = [
  { key: "companyName", label: "Company name", type: "text" },
  { key: "jobTitle", label: "Job title", type: "text" },
  { key: "offerRef", label: "Offer reference number", type: "text" },
  { key: "recruiterEmail", label: "Recruiter email", type: "email" },
  { key: "annualCtc", label: "Annual CTC (INR)", type: "number" },
  { key: "fixedSalary", label: "Fixed salary (INR)", type: "number" },
] as const;
type OfferField = (typeof offerFields)[number]["key"];

export default function CandidateUploadPage() {
  const router = useRouter();
  const { pushToast } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [details, setDetails] = useState<Partial<Record<OfferField, string>>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = loading || loadingSample;

  const handleFileChange = (f: File | null) => {
    setError(null);
    if (!f) {
      setFile(null);
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setError("File exceeds the 10 MB maximum limit.");
      return;
    }
    setFile(f);
  };

  const loadSample = async (filename: (typeof demoOffers)[number]["file"]) => {
    setLoadingSample(true);
    setError(null);
    try {
      const response = await fetch(demoOfferUrl(filename));
      if (!response.ok) throw new Error("Sample unavailable");
      const blob = await response.blob();
      if (blob.type !== "application/pdf") throw new Error("Invalid sample format");
      if (fileInput.current) fileInput.current.value = "";
      setDetails({});
      handleFileChange(new File([blob], filename, { type: blob.type }));
    } catch {
      setError("The sample could not be loaded. Try again or choose a file from your device.");
    } finally {
      setLoadingSample(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!file) {
      setError("Please select a PDF, PNG, or JPEG offer document.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      for (const { key } of offerFields) {
        const value = details[key]?.trim();
        if (value) fd.append(key, value);
      }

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
          Choose an offer letter to check for a matching issuer record, signs of tampering, and other risk indicators.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-6"
      >
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
            {error}
          </div>
        )}

        <label
          htmlFor="offer-file"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (busy) return;
            handleFileChange(e.dataTransfer.files?.[0] || null);
          }}
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--border-color)] bg-[var(--bg-page)] p-8 text-center cursor-pointer hover:border-[#2563EB] focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-blue-600 transition-colors"
        >
          <input
            ref={fileInput}
            id="offer-file"
            type="file"
            aria-label="Choose offer letter"
            disabled={busy}
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="sr-only"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
          />
          {file ? (
            <div className="flex min-w-0 max-w-full items-center gap-3 text-sm">
              <FileText className="h-8 w-8 text-[#2563EB]" />
              <div className="min-w-0 text-left">
                <p className="font-semibold break-all text-[var(--text-primary)]">{file.name}</p>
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

        <p role="status" className="sr-only">
          {loadingSample ? "Loading sample offer." : loading ? "Analyzing offer." : file ? `Selected ${file.name}.` : ""}
        </p>

        {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
          <details className="rounded-xl border border-[var(--border-color)] p-3">
            <summary className="cursor-pointer text-sm font-semibold">Try a sample offer</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              {demoOffers.map((sample) => (
                <button
                  key={sample.file}
                  type="button"
                  disabled={busy}
                  onClick={() => void loadSample(sample.file)}
                  className="rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm hover:bg-[var(--bg-page)] disabled:opacity-60"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </details>
        )}

        {file && (
          <fieldset disabled={busy} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-bold">Optional offer details</legend>
            <p className="text-xs text-[var(--text-secondary)] sm:col-span-2">
              Leave fields blank to use the details extracted from the letter. Your entries are treated as claims.
            </p>
            {offerFields.map(({ key, label, type }) => (
              <label key={key} className="block text-sm font-semibold">
                {label}
                <input
                  type={type}
                  min={type === "number" ? 0 : undefined}
                  value={details[key] ?? ""}
                  onChange={(event) => setDetails({ ...details, [key]: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2 text-sm"
                />
              </label>
            ))}
          </fieldset>
        )}

        <button
          type="submit"
          disabled={busy}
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
