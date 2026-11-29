import React from "react";
import { RoleLoginForm } from "@/components/auth/RoleLoginForm";

export default function CandidateLoginPage() {
  return (
    <RoleLoginForm
      role="CANDIDATE"
      title="Candidate Portal Login"
      subtitle="Verify offer letters, manage your Compensation Vault, and control HR consent."
      registerHref="/register/candidate"
      demoEmail="candidate@example.test"
      demoPassword="Demo@OfferTrust2026!"
    />
  );
}
