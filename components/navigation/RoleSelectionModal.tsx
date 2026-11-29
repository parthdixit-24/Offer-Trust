"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  X,
  UserCheck,
  Briefcase,
  Building2,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";

interface RoleSelectionModalProps {
  mode: "login" | "register" | null;
  onClose: () => void;
}

export function RoleSelectionModal({ mode, onClose }: RoleSelectionModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!mode) return;
    const previousFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const controls = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [mode, onClose]);

  if (!mode) return null;

  const isLogin = mode === "login";

  const roles = [
    {
      title: "Candidate",
      desc: "Verify offer letters, detect scams, and protect your salary privacy.",
      href: isLogin ? "/login/candidate" : "/register/candidate",
      icon: <UserCheck className="h-5 w-5 text-[#2563EB]" />,
    },
    {
      title: "HR Professional",
      desc: "Issue verifiable offer letters and request candidate-approved salary checks.",
      href: isLogin ? "/login/hr" : "/register/hr",
      icon: <Briefcase className="h-5 w-5 text-[#0D9488]" />,
    },
    {
      title: "Company Admin",
      desc: "Verify your organization domain and manage your HR recruitment team.",
      href: isLogin ? "/login/company" : "/register/company",
      icon: <Building2 className="h-5 w-5 text-[#0F172A] dark:text-blue-400" />,
    },
    ...(isLogin
      ? [
          {
            title: "Platform Administrator",
            desc: "Review organization verifications, fraud cases, and Trust Registry entries.",
            href: "/login/admin",
            icon: <ShieldAlert className="h-5 w-5 text-[#F59E0B]" />,
          },
        ]
      : []),
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-color)] pb-4">
          <div>
            <h2
              id="role-modal-title"
              className="text-lg font-bold text-[var(--text-primary)]"
            >
              {isLogin ? "Choose Your Login Portal" : "Create Your OfferTrust Account"}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isLogin
                ? "Select your role to sign in to the appropriate dashboard."
                : "Administrator accounts are provisioned internally and cannot be registered publicly."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {roles.map((r) => (
            <Link
              key={r.href}
              href={r.href}
              onClick={onClose}
              className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] p-4 hover:border-[#2563EB] hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
                  {r.icon}
                </div>
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    {r.title}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {r.desc}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--text-secondary)] shrink-0" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
