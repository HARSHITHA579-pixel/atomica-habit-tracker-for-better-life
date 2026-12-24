"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { useAtomica } from "@/context/atomica-context";
import type { AtomicaState } from "@/types/atomica";

interface OverviewInsight {
  title: string;
  body: string;
  action: string;
  href: string;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function correlation(xs: number[], ys: number[]): number | null {
  if (xs.length < 4 || xs.length !== ys.length) return null;
  const meanX = average(xs);
  const meanY = average(ys);
  if (meanX === null || meanY === null) return null;
  let numerator = 0;
  let denomX = 0;
  let denomY = 0;
  xs.forEach((x, i) => {
    numerator += (x - meanX) * (ys[i] - meanY);
    denomX += (x - meanX) ** 2;
    denomY += (ys[i] - meanY) ** 2;
  });
  if (denomX === 0 || denomY === 0) return null;
  return numerator / Math.sqrt(denomX * denomY);
}

function buildInsights(state: AtomicaState): OverviewInsight[] {
  const insights: OverviewInsight[] = [];
  const { energy, habits, journalEntries, weeklyOverview } = state;
  const sleep = energy.contributors.find((c) => c.id === "sleep");
  const weakest = [...energy.contributors].sort((a, b) => a.score - b.score)[0];
  const strongest = [...energy.contributors].sort((a, b) => b.score - a.score)[0];

  const sleepEnergy = correlation(
    energy.historicalTrend.map((p) => p.sleepHours),
    energy.historicalTrend.map((p) => p.score)
  );
  if (sleepEnergy !== null && Math.abs(sleepEnergy) >= 0.45) {
    const bestSleep = [...energy.historicalTrend].sort(
      (a, b) => b.sleepHours - a.sleepHours
    )[0];
    insights.push({
      title:
        sleepEnergy > 0
          ? "Sleep is carrying your energy"
          : "Sleep and energy are moving apart",
      body:
        sleepEnergy > 0
          ? `Across ${energy.historicalTrend.length} recorded days, longer sleep tracks with higher energy. Your longest night (${bestSleep.sleepHours}h) sat alongside a score of ${bestSleep.score}. Protecting bedtime is likely your highest-leverage move.`
          : `Across ${energy.historicalTrend.length} recorded days, more sleep has not meant more energy — workload or recovery may be the real constraint. Worth a closer look before adding anything new.`,
      action: "Energy detail",
      href: "/energy",
    });
  } else if (sleep && sleep.score < 60) {
    insights.push({
      title: "Sleep is today's constraint",
      body: `Sleep is scoring ${sleep.score}/100 (${sleep.metric}). ${sleep.detail} A lighter evening will probably help more than pushing harder today.`,
      action: "Energy detail",
      href: "/energy",
    });
  }

  const habitEnergy = correlation(
    weeklyOverview.map((d) => d.habitsPct),
    weeklyOverview.map((d) => d.energy)
  );
  const weekHabits = average(weeklyOverview.map((d) => d.habitsPct));
  if (habitEnergy !== null && habitEnergy >= 0.45) {
    insights.push({
      title: "Finished habits, steadier days",
      body: `This week, days with higher habit completion also carried higher energy. Consistency is averaging ${Math.round(weekHabits ?? 0)}% — keeping the list small and finishable beats adding more.`,
      action: "Review habits",
      href: "/habits",
    });
  } else if (habits.length > 0) {
    const best = [...habits].sort((a, b) => b.streak - a.streak)[0];
    const done = habits.filter((h) => h.completed).length;
    if (best.streak >= 3) {
      insights.push({
        title: `${best.title} is becoming automatic`,
        body: `${best.streak} days in a row, and ${done} of ${habits.length} habits are done today. Anchor the next habit to this one's cue — “${best.cue}” — rather than starting a separate routine.`,
        action: "Review habits",
        href: "/habits",
      });
    }
  }

  if (
    weakest &&
    strongest &&
    weakest.id !== strongest.id &&
    weakest.score <= strongest.score - 12 &&
    insights.length < 3
  ) {
    insights.push({
      title: `${weakest.label} needs attention, not ${strongest.label.toLowerCase()}`,
      body: `${weakest.label} is at ${weakest.score}/100 while ${strongest.label.toLowerCase()} sits at ${strongest.score}. ${weakest.detail} One small ${weakest.label.toLowerCase()} win today should move the whole day.`,
      action: "Energy detail",
      href: "/energy",
    });
  }

  if (journalEntries.length >= 3 && insights.length < 3) {
    const recent = journalEntries.slice(0, 7);
    const counts = new Map<string, number>();
    recent.forEach((entry) =>
      counts.set(entry.mood, (counts.get(entry.mood) ?? 0) + 1)
    );
    const [mood, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (count >= 2) {
      insights.push({
        title: `“${mood}” keeps showing up`,
        body: `${count} of your last ${recent.length} reflections are tagged ${mood.toLowerCase()}. Naming what produced those days turns a mood into a repeatable setup.`,
        action: "Open journal",
        href: "/journal",
      });
    }
  }

  if (insights.length === 0 && state.insight.headline) {
    insights.push({
      title: state.insight.headline,
      body: state.insight.observation,
      action: "All insights",
      href: "/insights",
    });
  }
  return insights.slice(0, 3);
}

export default function OverviewPage() {
  return (
    <AuthGuard>
      <OverviewContent />
    </AuthGuard>
  );
}

function PreviewLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-1 text-sm font-medium text-atomica-deep-rose hover:underline"
    >
      {label}
      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function ProgressBar({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className: string;
}) {
  return (
    <div
      className="h-1.5 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${className}`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

function OverviewContent() {
  const { state, setDraftCompanionPrompt } = useAtomica();
  const { energy, habits, user, weeklyOverview } = state;
  const doneCount = habits.filter((h) => h.completed).length;
  const remaining = habits.filter((h) => !h.completed);
  const nextHabit = remaining[0];
  const habitPct =
    habits.length > 0 ? Math.round((doneCount / habits.length) * 100) : null;
  const weekConsistency = average(weeklyOverview.map((d) => d.habitsPct));
  const weakest = [...energy.contributors].sort((a, b) => a.score - b.score)[0];
  const insights = buildInsights(state);
  const improvement = state.improvements.find((i) => i.status === "pending");
  const hasData = habits.length > 0 || energy.contributors.length > 0;

  const headline = !hasData
    ? "A quiet page, ready when you are."
    : remaining.length === 0 && habits.length > 0
      ? "Everything for today is done. Let it compound."
      : energy.score >= 75
        ? "A strong day to spend deliberately."
        : energy.score >= 55
          ? "Steady energy. Small wins will carry today."
          : "Lower energy today. Protect the basics first.";

  const stats = [
    {
      label: "Energy",
      value: energy.contributors.length ? `${energy.score}` : "—",
      note: energy.status || "Not recorded yet",
    },
    {
      label: "Habits today",
      value: habits.length ? `${doneCount}/${habits.length}` : "—",
      note: habitPct === null ? "No habits yet" : `${habitPct}% complete`,
    },
    {
      label: "Streak",
      value: user.streakDays ? `${user.streakDays}d` : "—",
      note: user.compoundingScore
        ? `${user.compoundingScore} compounding`
        : "Start today",
    },
    {
      label: "This week",
      value: weekConsistency === null ? "—" : `${Math.round(weekConsistency)}%`,
      note: "Average consistency",
    },
  ];

  return (
    <div className="pb-10">
      <section aria-label="Today at a glance" className="pt-2 sm:pt-4">
        <p className="text-xs font-semibold tracking-[0.14em] text-atomica-deep-rose uppercase">
          Today at a glance
        </p>
        <h2 className="font-editorial mt-3 max-w-2xl text-3xl leading-tight font-medium tracking-tight text-balance text-foreground sm:text-4xl">
          {headline}
        </h2>
        {energy.summary && (
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            {energy.summary}
          </p>
        )}
      </section>

      <dl className="mt-10 grid grid-cols-2 border-y border-border lg:grid-cols-4">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className={
              "px-1 py-5 sm:px-5 " +
              (i % 2 === 1 ? "border-l border-border/70 " : "") +
              (i >= 2 ? "max-lg:border-t max-lg:border-border/70 " : "") +
              (i > 0 ? "lg:border-l lg:border-border/70" : "")
            }
          >
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {stat.label}
            </dt>
            <dd className="mt-1.5 text-3xl font-semibold tracking-tight text-foreground tabular-nums">
              {stat.value}
            </dd>
            <dd className="mt-1 truncate text-[13px] text-muted-foreground">
              {stat.note}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid gap-x-12 lg:grid-cols-2">
        <section aria-label="Energy preview" className="py-6">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-sm font-semibold tracking-wide text-foreground uppercase">
              Energy
            </h3>
            <PreviewLink href="/energy" label="Energy" />
          </div>
          {energy.contributors.length ? (
            <div className="mt-4 space-y-3 text-[15px] leading-relaxed">
              <p className="text-foreground">
                <span className="font-semibold tabular-nums">
                  {energy.score}/100
                </span>{" "}
                · {energy.status}
                {energy.peakWindow && (
                  <span className="text-muted-foreground">
                    {" "}
                    · peak {energy.peakWindow}
                  </span>
                )}
              </p>
              <ProgressBar
                value={energy.score}
                label={`Energy score ${energy.score} of 100`}
                className="bg-gradient-to-r from-atomica-rose to-primary"
              />
              {weakest && (
                <p className="text-muted-foreground">
                  Needs attention:{" "}
                  <span className="font-medium text-foreground">
                    {weakest.label} ({weakest.score})
                  </span>{" "}
                  — {weakest.metric.toLowerCase()}.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              No energy data yet. Log sleep, work, exercise and rest to see
              your rhythm here.
            </p>
          )}
        </section>

        <section
          aria-label="Habits preview"
          className="border-t border-border/70 py-6 lg:border-t-0"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-sm font-semibold tracking-wide text-foreground uppercase">
              Habits
            </h3>
            <PreviewLink href="/habits" label="Habits" />
          </div>
          {habits.length ? (
            <div className="mt-4 space-y-3 text-[15px] leading-relaxed">
              <p className="text-foreground">
                <span className="font-semibold tabular-nums">
                  {doneCount} of {habits.length}
                </span>{" "}
                done
                {remaining.length > 0 && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {remaining.length} to go
                  </span>
                )}
              </p>
              <ProgressBar
                value={habitPct ?? 0}
                label={`Habits ${habitPct ?? 0}% complete`}
                className="bg-atomica-sage"
              />
              {nextHabit ? (
                <p className="text-muted-foreground">
                  Next:{" "}
                  <span className="font-medium text-foreground">
                    {nextHabit.title}
                  </span>{" "}
                  · {nextHabit.targetLabel} · {nextHabit.timeOfDay}
                </p>
              ) : (
                <p className="text-muted-foreground">
                  Nothing left on today&apos;s list.
                </p>
              )}
            </div>
          ) : (
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              No habits yet. Start with one small, obvious cue you can repeat
              daily.
            </p>
          )}
        </section>
      </div>

      <section aria-label="Insights" className="mt-6 border-t border-border pt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-editorial text-xl font-medium tracking-tight text-foreground">
            What the pattern suggests
          </h3>
          <PreviewLink href="/insights" label="All insights" />
        </div>
        {insights.length ? (
          <ol className="mt-2 divide-y divide-border/70">
            {insights.map((insight, i) => (
              <li
                key={insight.title}
                className="grid gap-2 py-5 sm:grid-cols-[2.5rem_1fr_auto] sm:gap-4"
              >
                <span
                  aria-hidden="true"
                  className="font-editorial text-lg text-atomica-rose tabular-nums"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="max-w-2xl">
                  <h4 className="text-[15px] font-semibold text-foreground">
                    {insight.title}
                  </h4>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
                    {insight.body}
                  </p>
                </div>
                <Link
                  href={insight.href}
                  className="inline-flex items-center gap-1 self-start text-sm font-medium whitespace-nowrap text-atomica-deep-rose hover:underline"
                >
                  {insight.action}
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Not enough recorded yet to spot a trustworthy pattern. A few days
            of habits, energy and reflections will make this section specific
            to you — nothing here is guessed.
          </p>
        )}
      </section>

      {improvement && (
        <section
          aria-label="One small step"
          className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-8"
        >
          <div className="max-w-xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-atomica-deep-rose uppercase">
              One small step
            </p>
            <h3 className="font-editorial mt-2 text-xl font-medium tracking-tight text-foreground">
              {improvement.title}
            </h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
              {improvement.twoMinuteVersion} · {improvement.estimatedTime}
            </p>
          </div>
          <Link
            href="/companion"
            onClick={() =>
              setDraftCompanionPrompt(
                `Help me plan this small step: ${improvement.title}. ${improvement.twoMinuteVersion}`
              )
            }
            className="group inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-medium text-background transition-opacity hover:opacity-85"
          >
            Plan it with {user.companionName}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </section>
      )}
    </div>
  );
}
