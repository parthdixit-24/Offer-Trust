import React from "react";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export default function AdminLoginPage() {
  return (
    <RoleLoginForm
      role="PLATFORM_ADMIN"
      title="Platform Administrator Login"
      subtitle="Restricted governance portal for organization verification, fraud investigations, and Trust Registry."
      demoEmail="admin@example.test"
      demoPassword="Admin@OfferTrust2026!"
    />
  );
}
