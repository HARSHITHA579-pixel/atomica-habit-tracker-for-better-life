"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { getLocalDateKey } from "@/lib/date-utils";

interface JournalCalendarProps {
  year: number;
  month: number; // 0-indexed (11 = Dec)
  selectedDate: string | null;
  entryDates: Set<string>;
  onSelectDate: (dateKey: string | null) => void;
  onChangeMonth: (delta: number) => void;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function JournalCalendar({
  year,
  month,
  selectedDate,
  entryDates,
  onSelectDate,
  onChangeMonth,
}: JournalCalendarProps) {
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());

  useEffect(() => {
    setTodayKey(getLocalDateKey());
  }, []);

  const { monthLabel, cells } = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay();

    const label = new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(firstDay);

    const grid: ({ day: number; dateKey: string } | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      grid.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      grid.push({ day: d, dateKey: `${year}-${mm}-${dd}` });
    }
    return { monthLabel: label, cells: grid };
  }, [year, month]);

  return (
    <div className="atomica-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted text-atomica-deep-rose">
            <CalendarDays className="size-4" />
          </span>
          <h2 className="font-editorial text-base font-semibold text-foreground">
            {monthLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="mr-1 rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-secondary-foreground hover:opacity-90"
            >
              All dates
            </button>
          )}
          <button
            type="button"
            onClick={() => onChangeMonth(-1)}
            aria-label="Previous month"
            className="flex size-8 items-center justify-center rounded-full bg-[#FFFFFF] text-[#30202D] ring-1 ring-border transition-colors hover:bg-muted"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(1)}
            aria-label="Next month"
            className="flex size-8 items-center justify-center rounded-full bg-[#FFFFFF] text-[#30202D] ring-1 ring-border transition-colors hover:bg-muted"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="py-1 text-[11px] font-semibold text-muted-foreground"
          >
            {wd}
          </div>
        ))}

        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-9" />;
          }
          const hasEntry = entryDates.has(cell.dateKey);
          const isSelected = selectedDate === cell.dateKey;
          const isToday = cell.dateKey === todayKey;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() =>
                onSelectDate(isSelected ? null : cell.dateKey)
              }
              aria-pressed={isSelected}
              aria-label={`${cell.dateKey}${hasEntry ? ", has journal entry" : ""}`}
              className={cn(
                "relative flex h-9 flex-col items-center justify-center rounded-full text-xs font-semibold transition-all tabular-nums",
                isSelected
                  ? "bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-white shadow-xs"
                  : isToday
                    ? "bg-muted text-atomica-deep-rose ring-1 ring-primary"
                    : "text-foreground/85 hover:bg-muted/80"
              )}
            >
              <span>{cell.day}</span>
              {hasEntry && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 size-1 rounded-full",
                    isSelected ? "bg-white" : "bg-[#FF6B6B]"
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
