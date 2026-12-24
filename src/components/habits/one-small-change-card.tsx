"use client";

import React from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Compass, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAtomica } from "@/context/atomica-context";
import { getActiveImprovement } from "@/lib/atomica-service";

export function OneSmallChangeCard() {
  const { state, respondToImprovement } = useAtomica();
  const active = getActiveImprovement(state.improvements);
  const allDismissed = state.improvements.every((i) => i.status === "dismissed");

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      aria-labelledby="one-small-change-heading"
      className="blush-gradient-card relative overflow-hidden p-5 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 size-44 rounded-full bg-white/15 blur-2xl"
      />
      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/22 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
              <Compass className="size-3.5" />
              One small change
            </span>
            <span className="text-xs text-white/85">
              Focus on one gentle shift at a time — never overwhelm your week
            </span>
          </div>

          {allDismissed || !active ? (
            <p className="text-sm text-white/90">
              You&apos;ve paused new micro-experiments for now. Keep tending your active routines calmly.
            </p>
          ) : (
            <>
              <h2
                id="one-small-change-heading"
                className="font-editorial text-lg font-semibold tracking-tight text-white sm:text-xl"
              >
                {active.title}
              </h2>
              <p className="text-sm leading-relaxed text-white/90">
                {active.whyItMatters}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs text-white/90">
                <span className="rounded-full bg-white/20 px-2.5 py-1 font-medium text-white">
                  {active.estimatedTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ArrowRight className="size-3.5 text-white" />
                  {active.cue}
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 font-medium text-white">
                  2-min start: {active.twoMinuteVersion}
                </span>
              </div>
            </>
          )}
        </div>

        {active && !allDismissed && (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {active.status === "accepted" ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-white/22 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs">
                <Sparkles className="size-4" />
                Active 1% focus
              </div>
            ) : (
              <>
                <Button
                  type="button"
                  onClick={() => respondToImprovement(active.id, "accepted")}
                  className="blush-pill-btn h-10 rounded-full px-5"
                >
                  <Check className="size-4 text-[#FF6B6B]" />
                  Adopt this change
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => respondToImprovement(active.id, "dismissed")}
                  className="h-10 rounded-full bg-white/15 px-4 text-white hover:bg-white/25 hover:text-white"
                >
                  <X className="size-4" />
                  Skip for now
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </motion.section>
  );
}
