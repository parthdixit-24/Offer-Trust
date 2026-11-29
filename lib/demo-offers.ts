export const demoOffers = [
  { file: "01-authentic-offer.pdf", label: "Signed offer" },
  { file: "02-exact-duplicate-offer.pdf", label: "Exact duplicate" },
  { file: "03-tampered-compensation-offer.pdf", label: "Altered compensation" },
  { file: "04-suspicious-payment-scam-offer.pdf", label: "Upfront payment request" },
  { file: "05-unregistered-employer-offer.pdf", label: "Unregistered employer" },
  { file: "06-legitimate-revision-offer.pdf", label: "Signed revision" },
] as const;

export function demoOfferUrl(file: (typeof demoOffers)[number]["file"]) {
  return `/demo-offers/${file}`;
}
