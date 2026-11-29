import React from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { AlertTriangle, ShieldCheck, Lock } from "lucide-react";

export default function HelpScamAwarenessPage() {
  const tips = [
    {
      icon: <AlertTriangle className="h-5 w-5 text-[#DC2626]" />,
      title: "Never Pay Recruitment or Security Deposits",
      desc: "Legitimate employers do not ask candidates to pay refundable laptop deposits, training fees, or processing charges via UPI or wire transfer.",
    },
    {
      icon: <ShieldCheck className="h-5 w-5 text-[#2563EB]" />,
      title: "Verify Recruiter Email Domains",
      desc: "Compare the sender's email domain against the company's official corporate website. Be cautious of lookalike domains or free webmail accounts.",
    },
    {
      icon: <Lock className="h-5 w-5 text-[#0D9488]" />,
      title: "Protect Your Compensation Privacy",
      desc: "Share previous or current offer details only through field-level consent requests rather than forwarding full PDF offer letters over unencrypted chat.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-4xl px-4 space-y-8">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-[var(--text-primary)]">
              Recruitment Scam Awareness & Help Center
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Practical guidance for candidates, students, and recruiters to spot fake offer letters and protect sensitive information.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {tips.map((t) => (
              <div
                key={t.title}
                className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 space-y-3"
              >
                <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                  {t.icon}
                </div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {t.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
