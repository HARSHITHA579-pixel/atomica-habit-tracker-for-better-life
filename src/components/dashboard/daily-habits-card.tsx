"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Check, CheckCircle2, Clock3, Flame } from "lucide-react";
import { cn } from "cn";
import { useAtomica } from "@/context/atomica-context";

type HabitFilter = "all" | "pending" | "completed";

export function DailyHabitsCard() {
  const { state, toggleHabit } = useAtomica();
  const [filter, setFilter] = useState<HabitFilter>("all");

  const stats = useMemo(() => {
    const total = state.habits.length;
    const completed = state.habits.filter((h) => h.completed).length;
    const pending = total - completed;
    const consistency = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pending, consistency };
  }, [state.habits]);

  const visibleHabits = useMemo(() => {
    if (filter === "pending") return state.habits.filter((h) => !h.completed);
    if (filter === "completed") return state.habits.filter((h) => h.completed);
    return state.habits;
  }, [state.habits, filter]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.06, ease: "easeOut" }}
      aria-labelledby="daily-habits-heading"
      className="atomica-card flex flex-col justify-between p-5 sm:p-6"
    >
      <div>
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-atomica-deep-rose">
              <CheckCircle2 className="size-[18px]" />
            </span>
            <div>
              <h2
                id="daily-habits-heading"
                className="font-editorial text-lg font-semibold tracking-tight text-foreground"
              >
                Daily Habits
              </h2>
              <p className="text-xs text-muted-foreground">
                {stats.completed} of {stats.total} completed today
              </p>
            </div>
          </div>

          <div className="rounded-full bg-secondary px-3.5 py-1.5 text-right text-secondary-foreground shadow-xs">
            <span className="text-base font-bold tracking-tight tabular-nums">
              {stats.consistency}%
            </span>
            <span className="ml-1.5 text-[11px] font-medium opacity-90">
              consistency
            </span>
          </div>
        </div>

        {/* Daily Consistency Progress Bar */}
        <div className="mt-4 space-y-3">
          <div
            role="progressbar"
            aria-valuenow={stats.consistency}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily habit consistency percentage"
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <motion.div
              animate={{ width: `${stats.consistency}%` }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-[#FF6B6B] via-[#C87983] to-[#9B9BCC]"
            />
          </div>

          {/* White Pill Filter Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="inline-flex rounded-full bg-muted p-1">
              {(
                [
                  { id: "all", label: `All (${stats.total})` },
                  { id: "pending", label: `Pending (${stats.pending})` },
                  { id: "completed", label: `Done (${stats.completed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-xs font-semibold transition-all",
                    filter === tab.id
                      ? "bg-[#FFFFFF] text-[#30202D] shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <Link
              href="/habits"
              className="inline-flex items-center gap-1 rounded-full bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#30202D] ring-1 ring-border transition-colors hover:bg-muted"
            >
              Manage
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* Habit List */}
        <ul className="mt-4 space-y-2.5">
          <AnimatePresence initial={false}>
            {visibleHabits.map((habit) => {
              const progressPct = habit.completed
                ? 100
                : Math.round(
                    (habit.completedMinutes / Math.max(1, habit.targetMinutes)) *
                      100
                  );

              return (
                <motion.li
                  layout
                  key={habit.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2 }}
                >
                  <button
                    type="button"
                    onClick={() => toggleHabit(habit.id)}
                    aria-pressed={habit.completed}
                    className={cn(
                      "group flex w-full items-center gap-3.5 rounded-[20px] border p-3.5 text-left transition-all",
                      habit.completed
                        ? "border-[#FF6B6B]/30 bg-muted/85 hover:bg-muted"
                        : "border-border/80 bg-muted/35 hover:border-[#FF6B6B]/45 hover:bg-muted/65"
                    )}
                  >
                    {/* Check indicator */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border transition-all",
                        habit.completed
                          ? "border-[#FF6B6B] bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white shadow-xs"
                          : "border-[#9B9BCC]/70 bg-[#FFFFFF] group-hover:border-[#FF6B6B] dark:bg-[#261D25]"
                      )}
                    >
                      {habit.completed && <Check className="size-3.5 stroke-[2.7]" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-sm font-semibold transition-colors",
                            habit.completed
                              ? "text-foreground/70 line-through decoration-[#C87983]"
                              : "text-foreground"
                          )}
                        >
                          {habit.title}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#30202D] ring-1 ring-border/70 tabular-nums">
                          <Flame className="size-3 text-[#FF6B6B]" />
                          {habit.streak}d
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-3">
                        <span className="truncate text-xs text-muted-foreground">
                          {habit.cue}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <Clock3 className="size-3" />
                          {habit.targetMinutes}m
                        </span>
                      </div>

                      {/* Mini per-habit progress bar */}
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            habit.completed
                              ? "bg-gradient-to-r from-[#FF6B6B] to-[#9B9BCC]"
                              : "bg-[#9B9BCC]/70"
                          )}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>

          {visibleHabits.length === 0 && (
            <li className="rounded-2xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              {filter === "pending"
                ? "Every active habit for today is complete. Rest easy."
                : "No habits marked complete yet — start with a 2-minute step."}
            </li>
          )}
        </ul>
      </div>
    </motion.section>
  );
}
