"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { OfferTrustLogo } from "@/components/brand/OfferTrustLogo";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { RoleSelectionModal } from "@/components/navigation/RoleSelectionModal";

export function PublicNavbar() {
  const [open, setOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"login" | "register" | null>(null);
  const closeRoleModal = useCallback(() => setModalMode(null), []);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/#how-it-works", label: "How It Works" },
    { href: "/#features", label: "Features" },
    { href: "/verify", label: "Verify Offer" },
    { href: "/registry", label: "Trust Registry" },
    { href: "/security", label: "Security & Tech" },
    { href: "/#faq", label: "FAQ" },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-card)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="focus:outline-none focus:ring-2 focus:ring-[#2563EB] rounded-lg"
          >
            <OfferTrustLogo />
          </Link>

          <nav
            className="hidden lg:flex items-center gap-5"
            aria-label="Primary navigation"
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setModalMode("login")}
              className="rounded-lg border border-[var(--border-color)] px-3.5 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setModalMode("register")}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-sm"
            >
              Get Started
            </button>
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-label="Toggle mobile menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-color)] text-[var(--text-primary)]"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="lg:hidden border-t border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setModalMode("login");
                }}
                className="flex-1 text-center rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm font-medium"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setModalMode("register");
                }}
                className="flex-1 text-center rounded-lg bg-[#2563EB] px-3 py-2 text-sm font-semibold text-white"
              >
                Get Started
              </button>
            </div>
          </div>
        )}
      </header>

      <RoleSelectionModal mode={modalMode} onClose={closeRoleModal} />
    </>
  );
}
