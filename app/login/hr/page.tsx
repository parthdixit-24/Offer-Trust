import React from "react";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export default function HrLoginPage() {
  return (
    <RoleLoginForm
      role="HR"
      title="HR Professional Portal Login"
      subtitle="Issue cryptographically signed offers and request candidate-approved compensation checks."
      registerHref="/register/hr"
      demoEmail="hr@example.test"
      demoPassword="Demo@OfferTrust2026!"
    />
  );
}
