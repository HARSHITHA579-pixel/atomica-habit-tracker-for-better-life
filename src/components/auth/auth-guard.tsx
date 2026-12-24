"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, RotateCw } from "lucide-react";
import { AtomicaLogo } from "@/components/brand/atomica-logo";
import { Button } from "@/components/ui/button";
import { useAtomica } from "@/context/atomica-context";

/**
 * Page-level auth gate so RootLayout/AppShell always renders `{children}`
 * cleanly for Next.js 16 Instant Navigation validation, while preventing
 * protected page effects or demo state from mounting before session verification.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { authStatus, dataMode, apiError, retrySessionCheck } = useAtomica();

  if (dataMode === "api" && authStatus !== "authenticated") {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center gap-4 px-6 text-center">
        <AtomicaLogo size={44} />

        {authStatus === "error" ? (
          <div className="atomica-card max-w-md space-y-3 p-5 text-left">
            <div className="flex items-start gap-2.5 text-sm font-semibold text-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#FF6B6B]" />
              <span>Could not connect to Atomica backend</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {apiError ||
                "Make sure the FastAPI backend is running on port 8000 (uvicorn app.main:app --port 8000)."}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                onClick={retrySessionCheck}
                className="rounded-full px-4"
              >
                <RotateCw className="size-3.5" />
                Retry
              </Button>
              <Link
                href="/signin"
                className="rounded-full bg-muted px-4 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted/80"
              >
                Go to Sign in
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-sm font-medium text-muted-foreground">
            {authStatus === "checking"
              ? "Preparing your workspace..."
              : "Redirecting to sign in..."}
          </p>
        )}
      </div>
    );
  }

  return <>{children}</>;
}
