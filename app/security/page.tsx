import React from "react";
import Link from "next/link";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import {
  ShieldCheck,
  KeyRound,
  Lock,
  FileSearch,
  History,
  Server,
  ArrowRight,
} from "lucide-react";

export default function SecurityTechnologyPage() {
  const pillars = [
    {
      icon: <KeyRound className="h-5 w-5 text-[#2563EB]" />,
      title: "Ed25519 Cryptographic Offer Manifests",
      desc: "Every digitally issued offer generates a canonical JSON manifest (offer reference, version, issuer, candidate email, dates, and INR compensation) signed server-side using Ed25519 and bound to the generated PDF's SHA-256 hash.",
    },
    {
      icon: <Lock className="h-5 w-5 text-[#0D9488]" />,
      title: "AES-256-GCM Encrypted Compensation Vault",
      desc: "Candidate compensation records are encrypted at rest with AES-256-GCM using unique 12-byte random nonces. HR access requires field-level, time-bound, or atomic one-time consent grants enforced inside database transactions.",
    },
    {
      icon: <FileSearch className="h-5 w-5 text-[#F59E0B]" />,
      title: "Local Document Parsing, OCR & Deterministic Risk Engine",
      desc: "PDF text extraction (unpdf) and local image OCR (Tesseract.js) run entirely within the application without sending private documents to external AI APIs. Risk scores (0–100) are deterministic heuristic indicators, not opaque ML claims.",
    },
    {
      icon: <History className="h-5 w-5 text-[#16A34A]" />,
      title: "SHA-256 Hash-Chained Audit Trail",
      desc: "Security-sensitive actions (logins, offer issuance, revocations, consent grants/revocations, fraud decisions) append to a sequential SHA-256 hash chain with live integrity verification in the Administrator portal.",
    },
    {
      icon: <Server className="h-5 w-5 text-[#0F172A] dark:text-blue-400" />,
      title: "Upload Hardening & Tenant Isolation",
      desc: "Uploads are validated by actual file magic bytes (PDF, PNG, JPEG), capped at 10 MB, renamed randomly, and stored outside public/. Every API endpoint enforces server-side role, ownership, and organization isolation.",
    },
    {
      icon: <ShieldCheck className="h-5 w-5 text-[#DC2626]" />,
      title: "Honest Limitations & Transparency",
      desc: "OfferTrust platform signatures are not government-certified DSCs. Local demo mode uses SQLite as a zero-dependency fallback (PostgreSQL 16 + Docker Compose provided for production) and does not bundle ClamAV malware scanning.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
              <ShieldCheck className="h-4 w-4" /> Security & Technology Architecture
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--text-primary)]">
              How OfferTrust Protects Every Offer & Compensation Record
            </h1>
            <p className="text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
              Designed with privacy-by-design, deterministic explainability, and zero third-party AI data leakage. Below is the technical architecture powering OfferTrust.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {pillars.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  {p.icon}
                </div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {p.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {p.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                Try Live Verification
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Verify synthetic offer OT-2026-DEMO01 or search the public Trust Registry.
              </p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/verify/OT-2026-DEMO01"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Inspect Sample Passport <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/registry"
                className="rounded-xl border border-[var(--border-color)] px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Trust Registry
              </Link>
            </div>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
