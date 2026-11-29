import React from "react";
import Link from "next/link";
import {
  ShieldCheck,
  UserCheck,
  Briefcase,
  Building2,
  ShieldAlert,
  Upload,
  FileSearch,
  Lock,
  AlertOctagon,
  QrCode,
  FileCheck2,
  CopyCheck,
  History,
  CheckCircle2,
  ArrowRight,
  HelpCircle,
} from "lucide-react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { QuickVerifyWidget } from "@/components/landing/QuickVerifyWidget";

export default function LandingPage() {
  const portals = [
    {
      title: "Candidate Portal",
      desc: "Upload offer letters, verify authenticity, detect duplicates, and control your compensation privacy.",
      accent: "border-t-4 border-t-[#2563EB]",
      icon: <UserCheck className="h-6 w-6 text-[#2563EB]" />,
      benefits: [
        "Instant document & OCR risk analysis",
        "Encrypted Compensation Vault with consent",
        "Report recruitment scams with evidence",
      ],
      loginHref: "/login/candidate",
      registerHref: "/register/candidate",
    },
    {
      title: "HR Professional Portal",
      desc: "Issue digitally signed offer letters and request candidate-approved salary checks.",
      accent: "border-t-4 border-t-[#0D9488]",
      icon: <Briefcase className="h-6 w-6 text-[#0D9488]" />,
      benefits: [
        "Generate QR-verifiable PDF offer letters",
        "Verify candidate-uploaded company offers",
        "Request field-level compensation consent",
      ],
      loginHref: "/login/hr",
      registerHref: "/register/hr",
    },
    {
      title: "Company Portal",
      desc: "Manage verified corporate domains, approve HR recruiters, and monitor organization offer integrity.",
      accent: "border-t-4 border-t-[#0F172A]",
      icon: <Building2 className="h-6 w-6 text-[#0F172A] dark:text-blue-400" />,
      benefits: [
        "Verified organization & domain registry",
        "Recruiter invitation & suspension controls",
        "Organization-wide fraud & offer analytics",
      ],
      loginHref: "/login/company",
      registerHref: "/register/company",
    },
    {
      title: "Platform Administrator Portal",
      desc: "Review company verifications, investigate fraud cases, and govern the evidence-backed Trust Registry.",
      accent: "border-t-4 border-t-[#F59E0B]",
      icon: <ShieldAlert className="h-6 w-6 text-[#F59E0B]" />,
      benefits: [
        "Manual company verification workflow",
        "Evidence-backed Trust Registry & appeals",
        "Tamper-evident audit log verification",
      ],
      loginHref: "/login/admin",
      registerHref: null,
    },
  ];

  const steps = [
    {
      step: "01",
      title: "Upload or Issue Offer",
      desc: "Verified HR teams issue signed QR offers, or candidates upload PDF/image offer letters for inspection.",
      icon: <Upload className="h-5 w-5 text-[#2563EB]" />,
    },
    {
      step: "02",
      title: "Analyze & Verify",
      desc: "Our pipeline extracts text/OCR, checks SHA-256 manifests, detects duplicates, and scores heuristic risk.",
      icon: <FileSearch className="h-5 w-5 text-[#0D9488]" />,
    },
    {
      step: "03",
      title: "Share with Consent",
      desc: "Candidates store CTC in an encrypted vault and approve exact fields & durations for HR verification.",
      icon: <Lock className="h-5 w-5 text-[#16A34A]" />,
    },
    {
      step: "04",
      title: "Report Fraud & Protect",
      desc: "Suspicious offers are reported with evidence, reviewed by admins, and published to the Trust Registry.",
      icon: <AlertOctagon className="h-5 w-5 text-[#DC2626]" />,
    },
  ];

  const features = [
    {
      icon: <FileSearch className="h-5 w-5 text-[#2563EB]" />,
      title: "Smart Document Analysis",
      desc: "Reads PDF and scanned image offer letters locally to extract key role, date, and salary details.",
    },
    {
      icon: <ShieldCheck className="h-5 w-5 text-[#16A34A]" />,
      title: "Digital Offer Verification",
      desc: "Tamper-evident digital signatures confirm that an offer letter matches the verified employer's original record.",
    },
    {
      icon: <CopyCheck className="h-5 w-5 text-[#F59E0B]" />,
      title: "Duplicate & Conflict Detection",
      desc: "Detects exact duplicate uploads, similar templates, and conflicting salary claims on the same offer ID.",
    },
    {
      icon: <Lock className="h-5 w-5 text-[#0D9488]" />,
      title: "Consent-Based Compensation Vault",
      desc: "Encrypted salary vault where you choose the exact fields and duration an HR team is allowed to view.",
    },
    {
      icon: <Building2 className="h-5 w-5 text-[#2563EB]" />,
      title: "Verified Employer Accounts",
      desc: "Organizations undergo administrator review and domain verification before issuing official offers.",
    },
    {
      icon: <AlertOctagon className="h-5 w-5 text-[#DC2626]" />,
      title: "Evidence-Backed Fraud Reporting",
      desc: "Report suspicious offers or payment scams with supporting evidence and track investigation progress.",
    },
    {
      icon: <ShieldAlert className="h-5 w-5 text-[#F59E0B]" />,
      title: "OfferTrust Registry",
      desc: "Searchable, appealable public registry of confirmed scam domains and fraudulent offer identifiers.",
    },
    {
      icon: <History className="h-5 w-5 text-[#0F172A] dark:text-blue-400" />,
      title: "Tamper-Evident Audit Trails",
      desc: "Every verification, consent approval, and fraud decision is recorded in a verifiable audit log.",
    },
    {
      icon: <QrCode className="h-5 w-5 text-[#2563EB]" />,
      title: "QR-Based Public Verification",
      desc: "Anyone can scan an offer QR code to check authenticity without exposing candidate PII or salary.",
    },
    {
      icon: <FileCheck2 className="h-5 w-5 text-[#0D9488]" />,
      title: "Privacy-First Architecture",
      desc: "Strict access isolation, zero third-party AI data leakage, and instant consent revocation.",
    },
  ];

  const faqs = [
    {
      q: "Does OfferTrust prove an unregistered employer's offer is fake?",
      a: "No. An employer not yet registered on OfferTrust is marked as Unverified, not fraudulent. Only evidence-backed investigations or cryptographic mismatches trigger high-risk or Confirmed Fraud statuses.",
    },
    {
      q: "Are my salary and personal details visible in public QR verification?",
      a: "Never. Public QR verification only displays the Offer Reference, issuing organization name, role title, issue date, and cryptographic signature status. Candidate PII and compensation remain strictly private.",
    },
    {
      q: "Can HR professionals browse my Compensation Vault without asking?",
      a: "No. Candidates own all access permissions. HR must send a formal consent request specifying the purpose, exact fields, and duration. You can approve selected fields, reject, or revoke access at any time.",
    },
    {
      q: "How does OfferTrust handle duplicate offer uploads?",
      a: "Uploading your own document twice is safely categorized as an Existing Upload. Cross-account matches never expose third-party identities and are escalated for authorized review only when conflicting details exist.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />

      <main id="main-content" className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border-color)] bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-[#0B1120] py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-[#2563EB] dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                  <ShieldCheck className="h-4 w-4" />
                  Hack2Skill Prompt Wars 2026 • Built for India&apos;s Hiring Ecosystem
                </div>
                <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[var(--text-primary)] leading-[1.12]">
                  Trust Every Offer.{" "}
                  <span className="text-[#2563EB]">Secure Every Career.</span>
                </h1>
                <p className="text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                  Verify recruitment offers, detect fraud, protect compensation information and build a safer hiring ecosystem with OfferTrust.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/dashboard/candidate/upload"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm"
                  >
                    Upload &amp; Check Offer Letter
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Verify Offer Token
                  </Link>
                  <Link
                    href="/companies"
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    Verified Companies
                  </Link>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Secure recruitment starts with verified information. Supports INR (CTC / LPA) &amp;{" "}
                  <Link href="/security" className="text-[#2563EB] font-semibold hover:underline">
                    privacy-first verification
                  </Link>
                  .
                </p>
              </div>

              {/* Product Illustration Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 rounded-xl bg-[#0F172A] flex items-center justify-center text-white">
                        <ShieldCheck className="h-5 w-5 text-[#2DD4BF]" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          Digital Offer Passport
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Sample Synthetic Credential
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-[#16A34A] border border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-800">
                      SIGNATURE VERIFIED
                    </span>
                  </div>

                  <div className="mt-5 space-y-3 text-xs">
                    <div className="flex justify-between py-1.5 border-b border-dashed border-[var(--border-color)]">
                      <span className="text-[var(--text-secondary)]">Offer Reference</span>
                      <span className="font-mono font-semibold text-[var(--text-primary)]">OT-2026-DEMO01</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-dashed border-[var(--border-color)]">
                      <span className="text-[var(--text-secondary)]">Verified Issuer</span>
                      <span className="font-semibold text-[var(--text-primary)]">Aether FinTech Pvt Ltd</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-dashed border-[var(--border-color)]">
                      <span className="text-[var(--text-secondary)]">Manifest Integrity</span>
                      <span className="font-semibold text-[#16A34A]">SHA-256 + Ed25519 Match</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--text-secondary)]">Compensation Privacy</span>
                      <span className="font-semibold text-[#0D9488]">Consent-Protected Vault</span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between rounded-xl bg-[var(--bg-page)] p-3.5 border border-[var(--border-color)]">
                    <div className="flex items-center gap-3">
                      <QrCode className="h-10 w-10 text-[var(--text-primary)]" />
                      <div className="text-xs">
                        <p className="font-semibold text-[var(--text-primary)]">QR Verification Ready</p>
                        <p className="text-[var(--text-secondary)]">Zero PII exposed publicly</p>
                      </div>
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Verification Section */}
        <section className="py-12 border-b border-[var(--border-color)] bg-[var(--bg-page)]">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-6">
              <h2 className="text-2xl font-bold text-[var(--text-primary)]">
                Quick Offer Verification
              </h2>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Enter an OfferTrust Reference ID or public QR verification token to check authenticity instantly.
              </p>
            </div>
            <QuickVerifyWidget />
          </div>
        </section>

        {/* Unified Role-Based Portals */}
        <section id="portals" className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl font-bold text-[var(--text-primary)]">
                Dedicated Portals for Every Role
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Select your role to sign in or register. Platform Administrator accounts are provisioned securely without public registration.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {portals.map((p) => (
                <div
                  key={p.title}
                  className={`flex flex-col justify-between rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-sm ${p.accent}`}
                >
                  <div>
                    <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                      {p.icon}
                    </div>
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">
                      {p.title}
                    </h3>
                    <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                      {p.desc}
                    </p>
                    <ul className="mt-4 space-y-2">
                      {p.benefits.map((b) => (
                        <li
                          key={b}
                          className="flex items-start gap-2 text-xs text-[var(--text-primary)]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 flex flex-col gap-2">
                    <Link
                      href={p.loginHref}
                      className="w-full text-center rounded-xl bg-[#0F172A] dark:bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                      Login to Portal
                    </Link>
                    {p.registerHref ? (
                      <Link
                        href={p.registerHref}
                        className="w-full text-center rounded-xl border border-[var(--border-color)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        Register Account
                      </Link>
                    ) : (
                      <span className="w-full text-center py-2 text-[11px] font-medium text-[var(--text-secondary)]">
                        Invite / Seed Provisioned Only
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="py-16 border-y border-[var(--border-color)] bg-[var(--bg-card)]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl font-bold text-[var(--text-primary)]">
                How OfferTrust Works
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                A transparent, four-step verification and consent lifecycle.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {steps.map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-page)] p-6"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-[#2563EB]">STEP {s.step}</span>
                    <div className="h-9 w-9 rounded-lg bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center">
                      {s.icon}
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {s.title}
                  </h3>
                  <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-3xl font-bold text-[var(--text-primary)]">
                Core Platform Capabilities
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Engineered for cryptographic integrity, explainable risk analysis, and candidate data sovereignty.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {features.map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm"
                >
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800 border border-[var(--border-color)]">
                    {f.icon}
                  </div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="py-16 border-t border-[var(--border-color)] bg-[var(--bg-card)]"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-center gap-2 mb-8">
              <HelpCircle className="h-6 w-6 text-[#2563EB]" />
              <h2 className="text-2xl font-bold text-[var(--text-primary)]">
                Frequently Asked Questions
              </h2>
            </div>
            <div className="space-y-4">
              {faqs.map((item) => (
                <details
                  key={item.q}
                  className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-5"
                >
                  <summary className="cursor-pointer rounded text-sm font-bold text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600">
                    {item.q}
                  </summary>
                  <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 bg-[#0F172A] text-white">
          <div className="mx-auto max-w-4xl px-4 text-center space-y-5">
            <h2 className="text-3xl font-bold">
              Ready to Verify Your Next Offer?
            </h2>
            <p className="text-sm text-slate-300 max-w-xl mx-auto">
              Start with a free candidate account, issue cryptographically signed offers as an approved HR team, or search the public Trust Registry.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/register/candidate"
                className="rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Create Candidate Account
              </Link>
              <Link
                href="/registry"
                className="rounded-xl border border-slate-600 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Search Trust Registry
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
