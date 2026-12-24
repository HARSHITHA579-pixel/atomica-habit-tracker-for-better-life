"use client";

import React, { useId } from "react";
import { cn } from "cn";

interface AtomicaLogoProps {
  className?: string;
  size?: number;
}

export function AtomicaLogo({ className, size = 32 }: AtomicaLogoProps) {
  const gradId = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="4"
          y1="4"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF6B6B" />
          <stop offset="100%" stopColor="#9B9BCC" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="12"
        fill={`url(#${gradId})`}
        fillOpacity="0.16"
        stroke={`url(#${gradId})`}
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="10.5"
        ry="4.8"
        transform="rotate(-32 18 18)"
        stroke={`url(#${gradId})`}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="10.5"
        ry="4.8"
        transform="rotate(32 18 18)"
        stroke="#C87983"
        strokeOpacity="0.8"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="3.1" fill={`url(#${gradId})`} />
      <circle cx="25.8" cy="12.2" r="1.4" fill="#9B9BCC" />
    </svg>
  );
}
