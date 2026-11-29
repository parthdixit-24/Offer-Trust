import React from "react";
import { PublicNavbar } from "@/components/navigation/PublicNavbar";
import { PublicFooter } from "@/components/navigation/PublicFooter";
import { VerifiedCompaniesPanel } from "@/components/companies/VerifiedCompaniesPanel";

export default function PublicCompaniesPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <VerifiedCompaniesPanel />
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
