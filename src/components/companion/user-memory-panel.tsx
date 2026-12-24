"use client";

import React, { useMemo } from "react";
import { HeartHandshake, Repeat, Target } from "lucide-react";
import { useAtomica } from "@/context/atomica-context";

interface RememberItem {
  id: string;
  category: "Goal" | "Preference" | "Pattern";
  text: string;
  icon: React.ElementType;
}

export function UserMemoryPanel() {
  const { state } = useAtomica();
  const { memory, user } = state;

  const rememberItems = useMemo<RememberItem[]>(
    () => [
      ...memory.goals.slice(0, 2).map((text, i) => ({
        id: `goal-${i}-${text}`,
        category: "Goal" as const,
        text,
        icon: Target,
      })),
      ...memory.preferences.slice(0, 2).map((text, i) => ({
        id: `pref-${i}-${text}`,
        category: "Preference" as const,
        text,
        icon: HeartHandshake,
      })),
      ...memory.recurringPatterns.slice(0, 1).map((text, i) => ({
        id: `pat-${i}-${text}`,
        category: "Pattern" as const,
        text,
        icon: Repeat,
      })),
    ],
    [memory.goals, memory.preferences, memory.recurringPatterns]
  );

  if (rememberItems.length === 0) {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Nothing saved yet. As you talk, {user.companionName} will keep your
        goals, preferences and recurring patterns here.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border/70">
      {rememberItems.map((item) => {
        const Icon = item.icon;
        return (
          <li key={item.id} className="flex gap-3 py-3.5 first:pt-0 last:pb-0">
            <Icon
              className="mt-0.5 size-4 shrink-0 text-atomica-deep-rose"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                {item.category}
              </p>
              <p className="mt-0.5 text-sm leading-snug font-medium text-foreground">
                {item.text}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
