export function canPublishFraudCase(fraudCase: {
  status: string;
  decisions: Array<{ outcome: string }>;
}): boolean {
  return fraudCase.status === "CONFIRMED_FRAUD" &&
    fraudCase.decisions.some((decision) => decision.outcome === "CONFIRMED_FRAUD");
}
