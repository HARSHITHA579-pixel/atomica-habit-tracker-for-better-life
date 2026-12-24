"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAtomica } from "@/context/atomica-context";

export function ApiErrorBanner() {
  const { apiError, apiErrorRetryable, clearApiError, retryLastFailed, isSyncing } =
    useAtomica();

  return (
    <AnimatePresence>
      {apiError && (
        <motion.div
          role="alert"
          aria-live="assertive"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FF6B6B]/40 bg-card/95 px-4 py-3 text-xs text-foreground shadow-sm"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#FF6B6B]" />
            <span className="leading-relaxed">{apiError}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {apiErrorRetryable && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={isSyncing}
                onClick={retryLastFailed}
                className="rounded-full px-3"
              >
                <RotateCw className="size-3" />
                Retry
              </Button>
            )}
            <button
              type="button"
              onClick={clearApiError}
              aria-label="Dismiss error"
              className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
