"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BedDouble,
  Briefcase,
  Coffee,
  Dumbbell,
  Info,
  MoonStar,
  Sparkles,
  Sun,
  Sunrise,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "cn";
import { AuthGuard } from "@/components/auth/auth-guard";
import { EnergyMeditationGauge } from "@/components/energy/energy-meditation-gauge";
import { useAtomica } from "@/context/atomica-context";
import { getUserTimeZone } from "@/lib/date-utils";
import { atomicaBackendClient } from "@/services/atomica-client";
import type { EnergyContributor, EnergyHistoryPoint } from "@/types/atomica";

type DayWindowFilter = "all" | "morning" | "afternoon" | "evening";
type TrendRangeFilter = "7d" | "14d" | "30d";

const CONTRIBUTOR_ICONS: Record<EnergyContributor["id"], React.ElementType> = {
  sleep: BedDouble,
  work: Briefcase,
  exercise: Dumbbell,
  rest: Coffee,
};

const PHASE_ICONS = {
  Morning: Sunrise,
  Afternoon: Sun,
  Evening: MoonStar,
} as const;

export default function EnergyPage() {
  return (
    <AuthGuard>
      <EnergyContent />
    </AuthGuard>
  );
}

function EnergyContent() {
  const { state, hydrated, updateContributorScore, handleUnauthorizedError } =
    useAtomica();
  const { energy } = state;

  const [dayWindow, setDayWindow] = useState<DayWindowFilter>("all");
  const [trendRange, setTrendRange] = useState<TrendRangeFilter>("14d");
  const [historicalPoints, setHistoricalPoints] = useState<EnergyHistoryPoint[]>(
    energy.historicalTrend
  );

  useEffect(() => {
    let active = true;
    const loadTrend = async () => {
      try {
        const res = await atomicaBackendClient.energy.getHistoricalTrend({
          range: trendRange,
          timezone: getUserTimeZone(),
        });
        if (active && res.data) {
          setHistoricalPoints(res.data.points);
        }
      } catch (err) {
        handleUnauthorizedError(err);
      }
    };
    void loadTrend();
    return () => {
      active = false;
    };
  }, [trendRange, energy.score, handleUnauthorizedError]);

  const filteredHourly = useMemo(() => {
    if (dayWindow === "morning") {
      return energy.hourly.filter((p) => ["6a", "8a", "10a", "12p"].includes(p.time));
    }
    if (dayWindow === "afternoon") {
      return energy.hourly.filter((p) => ["12p", "2p", "4p", "6p"].includes(p.time));
    }
    if (dayWindow === "evening") {
      return energy.hourly.filter((p) => ["6p", "8p", "10p"].includes(p.time));
    }
    return energy.hourly;
  }, [energy.hourly, dayWindow]);

  const filteredHistory = historicalPoints;

  const positiveFactors = energy.factors.filter((f) => f.kind === "positive");
  const negativeFactors = energy.factors.filter((f) => f.kind === "negative");

  return (
    <div className="space-y-6 pb-8">
      {/* Illustrative Estimate Notice */}
      <div
        role="note"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#9B9BCC]/30 bg-[#9B9BCC]/12 px-4 py-3 text-xs text-foreground/90"
      >
        <div className="flex items-center gap-2.5">
          <Info className="size-4 shrink-0 text-atomica-periwinkle" />
          <span>
            <strong>Illustrative estimate:</strong> Energy scores reflect your self-logged routines, sleep habits, and workload patterns — not medical or physiological measurements.
          </span>
        </div>
        <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground ring-1 ring-border">
          Engine-ready model
        </span>
      </div>

      {/* Hero: Large Energy Score + Daily Fluctuation Line Chart */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        aria-labelledby="energy-intel-heading"
        className="blush-gradient-card relative overflow-hidden p-5 sm:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -left-10 size-52 rounded-full bg-white/15 blur-2xl"
        />
        <div className="relative z-10 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
          {/* Large 3D Glass Meditation Energy Gauge */}
          <div className="flex flex-col items-center justify-center lg:col-span-4">
            <EnergyMeditationGauge
              score={energy.score}
              statusLabel={energy.status}
              eyebrow="Estimated"
              showZapInEyebrow
              surfaceTheme="blush-hero"
              sizeClassName="size-52 sm:size-56"
              ariaLabel={`Illustrative energy ${energy.score}% — ${energy.status}`}
            />

            <h2
              id="energy-intel-heading"
              className="mt-3 text-sm font-semibold text-white"
            >
              Peak Window: {energy.peakWindow}
            </h2>
            <p className="mt-1 max-w-[250px] text-center text-xs text-white/85">
              {energy.summary}
            </p>
          </div>

          {/* Daily Fluctuation Line Chart */}
          <div className="rounded-[22px] bg-card/95 p-4 text-card-foreground shadow-sm sm:p-5 lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="size-4 text-[#FF6B6B]" />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Daily Energy Fluctuation
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Hourly rhythm vs. your 7-day baseline
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex rounded-full bg-muted p-0.5">
                  {(
                    [
                      { id: "all", label: "Full day" },
                      { id: "morning", label: "Morning" },
                      { id: "afternoon", label: "Afternoon" },
                      { id: "evening", label: "Evening" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDayWindow(tab.id)}
                      className={cn(
                        "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                        dayWindow === tab.id
                          ? "bg-primary text-primary-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="hidden items-center gap-3 text-[11px] text-muted-foreground sm:flex">
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-3 bg-[#FF6B6B]" />
                    Today
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-3 border-b border-dashed border-muted-foreground" />
                    Baseline
                  </span>
                </div>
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
                  <LineChart
                    data={filteredHourly}
                    margin={{ top: 8, right: 10, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 4"
                      vertical={false}
                      stroke="var(--border)"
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
                          <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
                            <div className="font-semibold">{label}</div>
                            <div className="mt-1 flex gap-3 tabular-nums">
                              <span className="text-atomica-deep-rose">
                                Today: {pt.energy}
                              </span>
                              <span className="text-muted-foreground">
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
                    <Line
                      type="monotone"
                      dataKey="baseline"
                      stroke="var(--muted-foreground)"
                      strokeOpacity={0.45}
                      strokeDasharray="4 4"
                      strokeWidth={1.6}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="energy"
                      stroke="#FF6B6B"
                      strokeWidth={2.75}
                      dot={{
                        r: 3.5,
                        fill: "var(--card)",
                        stroke: "#FF6B6B",
                        strokeWidth: 2,
                      }}
                      activeDot={{
                        r: 5.5,
                        fill: "#9B9BCC",
                        stroke: "var(--card)",
                        strokeWidth: 2,
                      }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full w-full animate-pulse rounded-xl bg-muted/50" />
              )}
            </div>
          </div>
        </div>
      </motion.section>

      {/* Morning, Afternoon & Evening Breakdown */}
      <section aria-labelledby="day-phase-heading" className="space-y-3">
        <h2
          id="day-phase-heading"
          className="text-sm font-semibold tracking-wide text-foreground uppercase"
        >
          Morning, Afternoon &amp; Evening Breakdown
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {energy.phases.map((phase) => {
            const Icon = PHASE_ICONS[phase.phase];
            return (
              <div key={phase.phase} className="atomica-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-full bg-primary/14 text-[#FF6B6B]">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-foreground">
                        {phase.phase}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {phase.window}
                      </div>
                    </div>
                  </div>
                  <span className="text-xl font-bold text-foreground tabular-nums">
                    {phase.score}
                  </span>
                </div>
                <div className="mt-3 inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                  {phase.status}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {phase.note}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4 Core Contributions (Sleep, Workload, Physical Activity, Rest & Recovery) + Interactive Simulator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section
          aria-labelledby="energy-contributors-heading"
          className="atomica-card p-5 sm:p-6 lg:col-span-6"
        >
          <h2
            id="energy-contributors-heading"
            className="text-base font-semibold text-foreground"
          >
            Core Energy Contributions
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Adjust sliders to preview how sleep, workload, activity, and rest shift your estimated score.
          </p>

          <div className="mt-5 space-y-5">
            {energy.contributors.map((item) => {
              const Icon = CONTRIBUTOR_ICONS[item.id];
              const sliderId = `energy-slider-${item.id}`;
              const displayLabel =
                item.id === "work"
                  ? "Workload"
                  : item.id === "exercise"
                    ? "Physical activity"
                    : item.id === "rest"
                      ? "Rest & recovery"
                      : "Sleep";
              return (
                <div key={item.id} className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={sliderId}
                      className="flex items-center gap-2 font-medium text-foreground"
                    >
                      <Icon className="size-4 text-primary" />
                      <span>{displayLabel}</span>
                      <span className="text-muted-foreground">
                        ({item.metric})
                      </span>
                    </label>
                    <span className="font-semibold text-foreground tabular-nums">
                      {item.score}/100 ({item.impactDelta})
                    </span>
                  </div>
                  <input
                    id={sliderId}
                    type="range"
                    min={30}
                    max={100}
                    value={item.score}
                    onChange={(e) =>
                      updateContributorScore(item.id, Number(e.target.value))
                    }
                    className="h-2 w-full cursor-pointer rounded-lg bg-muted accent-primary"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Historical Energy Trends */}
        <section
          aria-labelledby="energy-history-heading"
          className="atomica-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-6"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="energy-history-heading"
                className="text-base font-semibold text-foreground"
              >
                Historical Energy Trends
              </h2>
              <p className="text-xs text-muted-foreground">
                {trendRange.toUpperCase()} estimated vitality &amp; recovery progression
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-muted p-0.5">
                {(["7d", "14d", "30d"] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setTrendRange(range)}
                    className={cn(
                      "rounded-full px-3 py-1 text-[11px] font-semibold uppercase transition-colors",
                      trendRange === range
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {range}
                  </button>
                ))}
              </div>
              <TrendingUp className="size-4 text-[#9B9BCC]" />
            </div>
          </div>

          <div className="h-56 w-full min-w-0">
            {hydrated ? (
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                initialDimension={{ width: 520, height: 224 }}
              >
                <AreaChart
                  data={filteredHistory}
                  margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="histEnergyGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#FF6B6B"
                        stopOpacity={0.35}
                      />
                      <stop
                        offset="95%"
                        stopColor="#9B9BCC"
                        stopOpacity={0.04}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 4"
                    vertical={false}
                    stroke="var(--border)"
                  />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    domain={[55, 100]}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <RechartsTooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0]?.payload as {
                        score: number;
                        sleepHours: number;
                        recovery: number;
                      };
                      return (
                        <div className="rounded-xl border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
                          <div className="font-semibold">{label}</div>
                          <div className="mt-1 space-y-0.5 tabular-nums">
                            <div className="text-primary">
                              Energy: ~{pt.score}
                            </div>
                            <div className="text-muted-foreground">
                              Sleep: {pt.sleepHours}h • Recovery: {pt.recovery}
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#FF6B6B"
                    strokeWidth={2.5}
                    fill="url(#histEnergyGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-muted/50" />
            )}
          </div>
        </section>
      </div>

      {/* What Affects Your Energy? (Positive & Negative Contributors) */}
      <section aria-labelledby="what-affects-heading" className="space-y-4">
        <div>
          <h2
            id="what-affects-heading"
            className="text-base font-semibold text-foreground sm:text-lg"
          >
            What affects your energy?
          </h2>
          <p className="text-xs text-muted-foreground">
            Positive boosters and gentle drains noticed across your recent routines
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Positive Contributors */}
          <div className="atomica-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-atomica-sage">
              <ArrowUpRight className="size-4" />
              Positive Contributors
            </div>
            <ul className="space-y-2.5">
              {positiveFactors.map((factor) => (
                <li
                  key={factor.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-atomica-sage/24 bg-atomica-sage/7 p-3.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      {factor.label}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {factor.detail}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-atomica-sage/15 px-2.5 py-0.5 text-xs font-semibold text-atomica-sage tabular-nums">
                    {factor.impact}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Negative Contributors */}
          <div className="atomica-card p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-atomica-deep-rose">
              <ArrowDownRight className="size-4" />
              Negative Contributors
            </div>
            <ul className="space-y-2.5">
              {negativeFactors.map((factor) => (
                <li
                  key={factor.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#FF6B6B]/22 bg-[#FF6B6B]/8 p-3.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      {factor.label}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {factor.detail}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-primary/14 px-2.5 py-0.5 text-xs font-semibold text-atomica-deep-rose tabular-nums">
                    {factor.impact}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* AI Observation Card */}
      <section
        aria-labelledby="energy-ai-observation-heading"
        className="atomica-card relative overflow-hidden p-5 sm:p-6"
      >
        <div className="relative z-10 flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white shadow-xs">
            <Sparkles className="size-4" />
          </span>
          <div className="space-y-1">
            <h2
              id="energy-ai-observation-heading"
              className="text-sm font-semibold text-atomica-deep-rose"
            >
              {state.user.companionName}&apos;s Energy Observation
            </h2>
            <p className="text-sm leading-relaxed text-foreground/90">
              {energy.aiObservation}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
