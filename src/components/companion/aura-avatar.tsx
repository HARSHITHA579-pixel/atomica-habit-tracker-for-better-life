"use client";

import React from "react";
import { cn } from "cn";

export function AuraAvatar({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dim =
    size === "sm"
      ? "size-8 rounded-full"
      : size === "lg"
        ? "size-12 rounded-full"
        : "size-10 rounded-full";

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center bg-gradient-to-br from-atomica-rose via-atomica-deep-rose to-atomica-lavender text-white ring-1 ring-white/25",
        dim,
        className
      )}
    >
      <svg
        viewBox="0 0 28 28"
        fill="none"
        className="size-[60%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="14" cy="14" r="4" fill="currentColor" fillOpacity="0.95" />
        <ellipse
          cx="14"
          cy="14"
          rx="10"
          ry="4.4"
          transform="rotate(-28 14 14)"
          stroke="currentColor"
          strokeOpacity="0.88"
          strokeWidth="1.45"
        />
        <ellipse
          cx="14"
          cy="14"
          rx="10"
          ry="4.4"
          transform="rotate(34 14 14)"
          stroke="currentColor"
          strokeOpacity="0.58"
          strokeWidth="1.25"
        />
      </svg>
    </div>
  );
}
