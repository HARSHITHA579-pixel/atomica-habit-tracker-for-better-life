"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MessageCircleHeart, RotateCw, Sparkles } from "lucide-react";
import { useAtomica } from "@/context/atomica-context";

export function AiCompanionInsightCard() {
  const router = useRouter();
  const { state, setDraftCompanionPrompt, generateRecommendations } =
    useAtomica();
  const { insight, user, improvements } = state;
  const [refreshing, setRefreshing] = useState(false);
  const hasPendingImprovements = improvements.some((i) => i.status === "pending");

  const handleTalkToCompanion = () => {
    setDraftCompanionPrompt(insight.relatedPrompt || "Help me understand my day.");
    router.push("/companion");
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await generateRecommendations();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.08, ease: "easeOut" }}
      aria-labelledby="ai-insight-heading"
      className="blush-gradient-card relative overflow-hidden p-5 sm:p-6"
    >
      <div className="relative z-10 flex h-full flex-col justify-between gap-5">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-[#FFFDFC]/20 text-[#FFFDFC] ring-1 ring-[#FFFDFC]/35">
                <Sparkles className="size-4" />
              </span>
              <span className="text-xs font-semibold tracking-wide text-[#FFFDFC]/90 uppercase">
                {user.companionName} Companion Insight
              </span>
            </div>
            <span className="rounded-full bg-[#FFFDFC]/20 px-2.5 py-0.5 text-[11px] font-medium text-[#FFFDFC]">
              {insight.confidenceLabel}
            </span>
          </div>

          <h2
            id="ai-insight-heading"
            className="font-editorial text-lg leading-snug font-semibold tracking-tight text-[#FFFDFC]"
          >
            &ldquo;{insight.headline}&rdquo;
          </h2>

          <p className="text-sm leading-relaxed text-[#FFFDFC]/85">
            {insight.observation}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTalkToCompanion}
              className="blush-pill-btn inline-flex h-10 items-center gap-2 px-4 text-sm font-semibold"
            >
              <MessageCircleHeart className="size-4 text-[#FF6B6B]" />
              Talk to AI Companion
            </button>
            {!hasPendingImprovements && (
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleRefresh()}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/20 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/30"
              >
                <RotateCw className={refreshing ? "size-3.5 animate-spin" : "size-3.5"} />
                {refreshing ? "Refreshing..." : "Refresh insight"}
              </button>
            )}
          </div>
          <span className="text-xs text-[#FFFDFC]/80">
            Personalized to your weekly rhythm
          </span>
        </div>
      </div>
    </motion.section>
  );
}
