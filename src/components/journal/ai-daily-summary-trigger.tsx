"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Calendar, Sparkles, Zap } from "lucide-react";
import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAtomica } from "@/context/atomica-context";

interface AiDailySummaryTriggerProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function AiDailySummaryTrigger({
  collapsed = false,
  onNavigate,
}: AiDailySummaryTriggerProps) {
  const { state, dailySummary, refreshDailySummary } = useAtomica();
  const [open, setOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  const recentDates = useMemo(() => {
    const seen = new Set<string>();
    for (const entry of state.journalEntries) {
      if (!seen.has(entry.dateKey)) seen.add(entry.dateKey);
      if (seen.size >= 5) break;
    }
    return Array.from(seen);
  }, [state.journalEntries]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingSummary(true);
    void refreshDailySummary(selectedDate ?? undefined).finally(() => {
      if (active) setLoadingSummary(false);
    });
    return () => {
      active = false;
    };
  }, [open, selectedDate, refreshDailySummary]);

  const activeSummary = dailySummary ?? {
    heading: selectedDate ? `Summary for ${selectedDate}` : "AI Daily Summary",
    body: "Add a reflection and Aura will summarize your mood, energy, and standout themes here.",
    mood: "Quiet Day",
    energyAtTime: null as number | null,
    tags: [] as string[],
    entryCount: 0,
    generatedAt: "",
  };

  const triggerButton = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Open AI Daily Summary"
      className={cn(
        "group flex items-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        collapsed
          ? "mx-auto size-10 justify-center rounded-full bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white shadow-sm ring-2 ring-primary/25 hover:scale-105"
          : "w-full gap-3 rounded-full border border-border/75 bg-card/90 py-1.5 pr-3.5 pl-1.5 text-left shadow-xs hover:border-primary/35 hover:bg-muted/75"
      )}
    >
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full transition-transform group-hover:scale-105",
          collapsed
            ? "size-10 text-white"
            : "size-8 bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white shadow-xs"
        )}
      >
        <Sparkles className="size-4" />
      </span>

      {!collapsed && (
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
          AI Daily Summary
        </span>
      )}
    </button>
  );

  return (
    <>
      {collapsed ? (
        <Tooltip>
          <TooltipTrigger render={triggerButton} />
          <TooltipContent side="right">AI Daily Summary</TooltipContent>
        </Tooltip>
      ) : (
        triggerButton
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-3xl p-5 sm:max-w-lg sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-editorial flex items-center gap-2 text-lg">
              <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white">
                <Sparkles className="size-3.5" />
              </span>
              AI Daily Summary
            </DialogTitle>
            <DialogDescription>
              Synthesized reflections, emotional tone, and standout themes from your journal.
            </DialogDescription>
          </DialogHeader>

          {/* Date Scope Selector */}
          {recentDates.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Calendar className="size-3" />
                Day:
              </span>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                  selectedDate === null
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                Recent
              </button>
              {recentDates.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDate(d)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums transition-colors",
                    selectedDate === d
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {d.slice(5)}
                </button>
              ))}
            </div>
          )}

          {/* Coral-Lavender Summary Card */}
          <div className="blush-gradient-card relative overflow-hidden p-5">
            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#FFFDFC]/90">
                  <Sparkles className="size-3.5" />
                  <span>
                    {loadingSummary ? "Updating summary..." : activeSummary.heading}
                  </span>
                </div>
                <span className="blush-pill-btn px-3 py-1 text-[11px] font-semibold">
                  Tone: {activeSummary.mood}
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#FFFDFC]/95">
                {activeSummary.body}
              </p>

              {(activeSummary.energyAtTime !== null ||
                activeSummary.tags.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {activeSummary.energyAtTime !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                      <Zap className="size-3" />
                      ~{activeSummary.energyAtTime}% Energy
                    </span>
                  )}
                  {activeSummary.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-white/18 px-2.5 py-0.5 text-[11px] font-medium text-white"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-muted-foreground">
              {activeSummary.entryCount > 0
                ? `Based on ${activeSummary.entryCount} ${activeSummary.entryCount === 1 ? "entry" : "entries"}`
                : "Log a reflection in My Journal anytime"}
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/journal"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 font-semibold text-foreground transition-colors hover:bg-muted/80"
              >
                <BookOpen className="size-3.5 text-primary" />
                My Journal
              </Link>
              <Link
                href="/companion"
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90"
              >
                Ask {state.user.companionName}
                <ArrowUpRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
