"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Check, Compass, RotateCw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAtomica } from "@/context/atomica-context";
import { getActiveImprovement } from "@/lib/atomica-service";

export function TodaysImprovementCard() {
  const { state, respondToImprovement, generateRecommendations } = useAtomica();
  const [generating, setGenerating] = useState(false);
  const activeItem = getActiveImprovement(state.improvements);
  const hasPending = state.improvements.some((i) => i.status === "pending");
  const allDismissed =
    state.improvements.length === 0 ||
    state.improvements.every((i) => i.status === "dismissed");

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await generateRecommendations();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.12, ease: "easeOut" }}
      aria-labelledby="todays-improvement-heading"
      className="atomica-card relative overflow-hidden p-5 sm:p-6"
    >
      <div className="relative z-10 flex h-full flex-col justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-accent text-atomica-periwinkle">
              <Compass className="size-[18px]" />
            </span>
            <div>
              <h2
                id="todays-improvement-heading"
                className="font-editorial text-lg font-semibold tracking-tight text-foreground"
              >
                Today&apos;s One Improvement
              </h2>
              <p className="text-xs text-muted-foreground">
                1% Atomic shift suggested by {state.user.companionName}
              </p>
            </div>
          </div>

          {activeItem && !allDismissed && (
            <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold text-secondary-foreground">
              {activeItem.expectedLift}
            </span>
          )}
        </div>

        <AnimatePresence mode="wait">
          {allDismissed ? (
            <motion.div
              key="dismissed-all"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3 rounded-[20px] border border-dashed border-border/80 bg-muted/40 p-4 text-sm text-muted-foreground"
            >
              <p>
                You&apos;ve cleared today&apos;s micro-experiments. Focus on what&apos;s already working — or ask {state.user.companionName} for a fresh suggestion.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={generating}
                onClick={() => void handleGenerate()}
                className="rounded-full bg-[#FFFFFF] text-[#30202D] hover:bg-muted"
              >
                <RotateCw className={generating ? "size-3.5 animate-spin" : "size-3.5"} />
                {generating ? "Generating..." : "Refresh suggestions"}
              </Button>
            </motion.div>
          ) : activeItem ? (
            <motion.div
              key={activeItem.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              <div className="rounded-[20px] bg-muted/70 p-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
                  <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 font-semibold text-[#30202D] ring-1 ring-border/60">
                    {activeItem.estimatedTime}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ArrowRight className="size-3 text-atomica-deep-rose" />
                    {activeItem.cue}
                  </span>
                </div>

                <h3 className="mt-2.5 text-base font-semibold text-foreground">
                  {activeItem.title}
                </h3>

                <div className="mt-2.5 space-y-1">
                  <div className="text-[11px] font-semibold tracking-wider text-atomica-deep-rose uppercase">
                    Why it matters
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                    {activeItem.whyItMatters}
                  </p>
                </div>
              </div>

              {activeItem.status === "accepted" ? (
                <div className="space-y-2.5">
                  <div
                    role="status"
                    className="flex items-center justify-between gap-3 rounded-full bg-secondary px-4 py-2.5 text-xs font-semibold text-secondary-foreground"
                  >
                    <span className="flex items-center gap-2">
                      <Sparkles className="size-4 shrink-0" />
                      Committed for today — small steps count.
                    </span>
                    <Check className="size-4 shrink-0" />
                  </div>
                  {!hasPending && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={generating}
                      onClick={() => void handleGenerate()}
                      className="w-full rounded-full bg-[#FFFFFF] text-[#30202D] hover:bg-muted"
                    >
                      <RotateCw className={generating ? "size-3.5 animate-spin" : "size-3.5"} />
                      {generating ? "Generating..." : "Get next 1% suggestion"}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    onClick={() =>
                      respondToImprovement(activeItem.id, "accepted")
                    }
                    className="h-10 flex-1 rounded-full bg-gradient-to-r from-[#FF6B6B] to-[#9B9BCC] text-white shadow-xs hover:opacity-95"
                  >
                    <Check className="size-4" />
                    Accept 1% shift
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      respondToImprovement(activeItem.id, "dismissed")
                    }
                    className="h-10 rounded-full bg-[#FFFFFF] px-4 text-[#30202D] hover:bg-muted"
                  >
                    <X className="size-4" />
                    Dismiss
                  </Button>
                </div>
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
