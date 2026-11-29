import React from "react";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export default function CompanyLoginPage() {
  return (
    <RoleLoginForm
      role="COMPANY_ADMIN"
      title="Company Portal Login"
      subtitle="Manage organization verification, corporate domains, and HR team permissions."
      registerHref="/register/company"
      demoEmail="company@example.test"
      demoPassword="Demo@OfferTrust2026!"
    />
  );
}
