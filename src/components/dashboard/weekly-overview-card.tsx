"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, BarChart3, Flame, TrendingUp } from "lucide-react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAtomica } from "@/context/atomica-context";

export function WeeklyOverviewCard() {
  const { state, hydrated } = useAtomica();
  const { weeklyOverview, habits } = state;

  const summary = useMemo(() => {
    const avgEnergy = Math.round(
      weeklyOverview.reduce((acc, d) => acc + d.energy, 0) /
        Math.max(1, weeklyOverview.length)
    );
    const avgConsistency = Math.round(
      weeklyOverview.reduce((acc, d) => acc + d.habitsPct, 0) /
        Math.max(1, weeklyOverview.length)
    );
    const totalCompleted = weeklyOverview.reduce(
      (acc, d) => acc + d.completedHabits,
      0
    );
    const topStreak = habits.reduce((max, h) => Math.max(max, h.streak), 0);
    const mid = Math.max(1, Math.floor(weeklyOverview.length / 2));
    const earlier = weeklyOverview.slice(0, mid);
    const recent = weeklyOverview.slice(mid);
    const earlierAvg =
      earlier.reduce((acc, d) => acc + d.habitsPct, 0) / Math.max(1, earlier.length);
    const recentAvg =
      recent.reduce((acc, d) => acc + d.habitsPct, 0) / Math.max(1, recent.length);
    const deltaNum =
      weeklyOverview.length >= 2 ? Math.round(recentAvg - earlierAvg) : 0;
    const consistencyDeltaLabel = `${deltaNum >= 0 ? "+" : ""}${deltaNum}%`;
    return {
      avgEnergy,
      avgConsistency,
      totalCompleted,
      topStreak,
      consistencyDeltaLabel,
    };
  }, [weeklyOverview, habits]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.2, ease: "easeOut" }}
      aria-labelledby="weekly-overview-heading"
      className="atomica-card p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-atomica-deep-rose">
            <BarChart3 className="size-[18px]" />
          </span>
          <div>
            <h2
              id="weekly-overview-heading"
              className="font-editorial text-lg font-semibold tracking-tight text-foreground"
            >
              Weekly Overview
            </h2>
            <p className="text-xs text-muted-foreground">
              Activity consistency, energy trends &amp; habit completion
            </p>
          </div>
        </div>

        <Link
          href="/insights"
          className="inline-flex items-center gap-1 rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#30202D] ring-1 ring-border transition-colors hover:bg-muted"
        >
          Deep insights
          <ArrowUpRight className="size-3.5" />
        </Link>
      </div>

      {/* Stat summary row */}
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[18px] bg-muted/75 p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Avg Consistency
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground tabular-nums">
              {summary.avgConsistency}%
            </span>
            <span className="text-[11px] font-semibold text-atomica-deep-rose">
              {summary.consistencyDeltaLabel}
            </span>
          </div>
        </div>

        <div className="rounded-[18px] bg-accent/85 p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Weekly Energy
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground tabular-nums">
              {summary.avgEnergy}
            </span>
            <span className="inline-flex items-center text-[11px] font-semibold text-atomica-periwinkle">
              <TrendingUp className="mr-0.5 size-3" />
              steady
            </span>
          </div>
        </div>

        <div className="rounded-[18px] bg-muted/75 p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Habits Completed
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground tabular-nums">
              {summary.totalCompleted}
            </span>
            <span className="text-[11px] text-muted-foreground">this wk</span>
          </div>
        </div>

        <div className="rounded-[18px] bg-accent/85 p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Longest Streak
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-foreground tabular-nums">
              {summary.topStreak}d
            </span>
            <Flame className="size-3.5 text-[#FF6B6B]" />
          </div>
        </div>
      </div>

      {/* Combined Bar (Habits %) + Line (Energy Trend) Chart */}
      <div className="rounded-[20px] bg-muted/55 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-foreground">
            7-Day Consistency vs Energy Trend
          </span>
          <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-[#FF6B6B]" />
              Habit Consistency (%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full bg-[#9B9BCC]" />
              Energy Score
            </span>
          </div>
        </div>

        <div className="h-52 w-full min-w-0">
          {hydrated ? (
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 520, height: 208 }}
            >
              <ComposedChart
                data={weeklyOverview}
                margin={{ top: 10, right: 8, left: -22, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="blushWeeklyBarGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#FF6B6B" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#C87983" stopOpacity={0.55} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  domain={[0, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                />
                <RechartsTooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload as {
                      energy: number;
                      habitsPct: number;
                      completedHabits: number;
                      totalHabits: number;
                    };
                    return (
                      <div className="rounded-2xl border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-lg">
                        <div className="font-semibold">{label}</div>
                        <div className="mt-1 space-y-0.5 tabular-nums">
                          <div className="font-semibold text-[#FF6B6B]">
                            Habits: {row.habitsPct}% ({row.completedHabits}/
                            {row.totalHabits})
                          </div>
                          <div className="text-atomica-periwinkle">
                            Energy: {row.energy}/100
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="habitsPct"
                  fill="url(#blushWeeklyBarGrad)"
                  radius={[10, 10, 4, 4]}
                  barSize={26}
                />
                <Line
                  type="monotone"
                  dataKey="energy"
                  stroke="#9B9BCC"
                  strokeWidth={2.5}
                  dot={{
                    r: 3.5,
                    fill: "#FFFFFF",
                    stroke: "#9B9BCC",
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 5,
                    fill: "#9B9BCC",
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full animate-pulse rounded-2xl bg-muted/50" />
          )}
        </div>
      </div>
    </motion.section>
  );
}
