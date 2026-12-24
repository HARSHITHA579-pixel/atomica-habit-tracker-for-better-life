"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  BedDouble,
  Briefcase,
  Coffee,
  Dumbbell,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";
import { EnergyMeditationGauge } from "@/components/energy/energy-meditation-gauge";
import { useAtomica } from "@/context/atomica-context";
import type { EnergyContributor } from "@/types/atomica";

const CONTRIBUTOR_ICONS: Record<EnergyContributor["id"], React.ElementType> = {
  sleep: BedDouble,
  work: Briefcase,
  exercise: Dumbbell,
  rest: Coffee,
};

const CONTRIBUTOR_COLORS: Record<EnergyContributor["id"], string> = {
  sleep: "#9B9BCC", // Soft lavender
  work: "#FF6B6B", // Coral
  exercise: "#C87983", // Dusty rose
  rest: "#777DA8", // Periwinkle
};

export function EnergyOverviewCard() {
  const { state, hydrated } = useAtomica();
  const { energy } = state;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      aria-labelledby="energy-overview-heading"
      className="blush-gradient-card relative overflow-hidden p-5 sm:p-7"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#FFFDFC]/20 text-[#FFFDFC] ring-1 ring-[#FFFDFC]/35">
            <Activity className="size-[18px]" />
          </span>
          <div>
            <h2
              id="energy-overview-heading"
              className="font-editorial text-lg font-semibold tracking-tight text-[#FFFDFC] sm:text-xl"
            >
              Energy Overview
            </h2>
            <p className="text-xs text-[#FFFDFC]/80">
              Real-time vitality balance &amp; daily curve
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDFC]/20 px-3 py-1.5 text-xs font-semibold text-[#FFFDFC] ring-1 ring-[#FFFDFC]/30">
            <Zap className="size-3.5" />
            {energy.status}
          </span>
          <Link
            href="/energy"
            className="blush-pill-btn inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold"
          >
            Details
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Prominent 3D Meditation Energy Gauge + Fluctuation Chart */}
      <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* 3D Glass Meditation Energy Gauge */}
        <div className="flex flex-col items-center justify-center lg:col-span-4">
          <EnergyMeditationGauge
            score={energy.score}
            statusLabel={`Peak ${energy.peakWindow.split("–")[0].trim()}`}
            surfaceTheme="blush-hero"
            sizeClassName="size-48 sm:size-52"
            ariaLabel={`Current energy ${energy.score}% — ${energy.status}`}
          />

          <p className="mt-2.5 max-w-[240px] text-center text-xs leading-relaxed text-[#FFFDFC]/85">
            {energy.summary}
          </p>
        </div>

        {/* Daily Energy Fluctuation Chart on clean warm-white surface */}
        <div className="flex flex-col justify-between rounded-[20px] bg-[#FFFDFC]/96 p-4 text-[#30202D] shadow-sm dark:bg-[#1B141A]/95 dark:text-[#FFFDFC] lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Today&apos;s Energy Rhythm
              </h3>
              <p className="text-xs text-[#665365] dark:text-[#D8C8D2]">
                Peak clarity window: {energy.peakWindow}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#665365] dark:text-[#D8C8D2]">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#FF6B6B]" />
                Today
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#9B9BCC]" />
                7-day baseline
              </span>
            </div>
          </div>

          <div className="h-44 w-full min-w-0">
            {hydrated ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 520, height: 176 }}
              >
                <AreaChart
                  data={energy.hourly}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="blushEnergyAreaGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#FF6B6B" stopOpacity={0.36} />
                      <stop offset="95%" stopColor="#E9C7CC" stopOpacity={0.04} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 4"
                    vertical={false}
                    stroke="rgba(155, 155, 204, 0.22)"
                  />
                  <XAxis
                    dataKey="time"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    domain={[45, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <RechartsTooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0]?.payload as {
                        energy: number;
                        baseline: number;
                        note?: string;
                      };
                      return (
                        <div className="rounded-2xl border border-border bg-popover px-3.5 py-2.5 text-xs text-popover-foreground shadow-lg">
                          <div className="font-semibold">{label}</div>
                          <div className="mt-1 flex items-center gap-3 tabular-nums">
                            <span className="font-semibold text-[#FF6B6B]">
                              Energy: {pt.energy}
                            </span>
                            <span className="text-atomica-periwinkle">
                              Base: {pt.baseline}
                            </span>
                          </div>
                          {pt.note && (
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {pt.note}
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="baseline"
                    stroke="#9B9BCC"
                    strokeOpacity={0.75}
                    strokeDasharray="4 4"
                    strokeWidth={1.6}
                    fill="none"
                  />
                  <Area
                    type="monotone"
                    dataKey="energy"
                    stroke="#FF6B6B"
                    strokeWidth={2.6}
                    fill="url(#blushEnergyAreaGrad)"
                    activeDot={{
                      r: 5,
                      fill: "#FF6B6B",
                      stroke: "#FFFFFF",
                      strokeWidth: 2,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-2xl bg-[#E9C7CC]/35" />
            )}
          </div>
        </div>
      </div>

      {/* Sleep, Work, Exercise, Rest Contributors */}
      <div className="relative z-10 mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {energy.contributors.map((item) => {
          const Icon = CONTRIBUTOR_ICONS[item.id];
          const color = CONTRIBUTOR_COLORS[item.id];
          return (
            <div
              key={item.id}
              className="rounded-[20px] bg-[#FFFDFC]/96 p-3.5 text-[#30202D] shadow-xs transition-transform hover:-translate-y-0.5 dark:bg-[#1B141A]/95 dark:text-[#FFFDFC]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex size-8 items-center justify-center rounded-full bg-[#F7ECEE] dark:bg-[#2A2029]"
                    style={{ color }}
                  >
                    <Icon className="size-4" />
                  </span>
                  <div>
                    <div className="text-xs font-medium text-[#665365] dark:text-[#D8C8D2]">
                      {item.label}
                    </div>
                    <div className="text-sm font-semibold tabular-nums">
                      {item.metric}
                    </div>
                  </div>
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums",
                    item.polarity === "positive" &&
                      "bg-[#9B9BCC] text-[#FFFFFF]",
                    item.polarity === "neutral" &&
                      "bg-[#F7ECEE] text-[#984D60] dark:bg-[#3A242D] dark:text-[#FF9499]",
                    item.polarity === "drain" &&
                      "bg-[#FF6B6B] text-[#FFFFFF]"
                  )}
                >
                  {item.impactDelta}
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E9C7CC]/45 dark:bg-[#342632]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${item.score}%` }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: color }}
                  />
                </div>
                <p className="text-[11px] text-[#665365] dark:text-[#D8C8D2]">
                  {item.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}
