import React from "react";

export function OfferTrustLogo({
  size = 34,
  showText = true,
  subtitle = false,
}: {
  size?: number;
  showText?: boolean;
  subtitle?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="offerTrustShieldGrad"
            x1="8"
            y1="6"
            x2="56"
            y2="58"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>
        <path
          d="M32 4L10 13V30C10 44.5 19.4 56.2 32 60C44.6 56.2 54 44.5 54 30V13L32 4Z"
          fill="url(#offerTrustShieldGrad)"
        />
        <path
          d="M22 18H36L42 24V44C42 45.1 41.1 46 40 46H22C20.9 46 20 45.1 20 44V20C20 18.9 20.9 18 22 18Z"
          fill="#FFFFFF"
          fillOpacity="0.14"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path
          d="M23 32.5L29 38.5L42 25.5"
          stroke="#2DD4BF"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Offer<span className="text-[#2563EB]">Trust</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              Verify Offers. Build Trust.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
