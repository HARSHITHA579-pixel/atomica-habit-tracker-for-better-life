"use client";

import { useEffect, useId, useMemo, useState, type SubmitEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen,
  Maximize2,
  Mic,
  Minimize2,
  Search,
  Send,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthGuard } from "@/components/auth/auth-guard";
import { JournalCalendar } from "@/components/journal/journal-calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAtomica } from "@/context/atomica-context";
import { getLocalDateKey } from "@/lib/date-utils";
import { normalizeUnknownError } from "@/services/api-client";
import { atomicaBackendClient } from "@/services/atomica-client";
import type { JournalEntry, MoodTag } from "@/types/atomica";

const MOODS: ("All" | MoodTag)[] = [
  "All",
  "Calm",
  "Focused",
  "Energized",
  "Stretched",
  "Grateful",
  "Restless",
];

const ACTIVITY_TAGS = [
  "Deep Work",
  "Morning Walk",
  "Reading",
  "Breathwork",
  "Rest",
  "Social",
  "Digital Sunset",
];

export default function JournalPage() {
  return (
    <AuthGuard>
      <JournalContent />
    </AuthGuard>
  );
}

function JournalContent() {
  const { state, addJournalEntry, deleteJournalEntry, handleUnauthorizedError } =
    useAtomica();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<"All" | MoodTag>("All");
  const [tagFilter, setTagFilter] = useState<string>("All");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calYear, setCalYear] = useState<number>(() =>
    Number(getLocalDateKey().split("-")[0])
  );
  const [calMonth, setCalMonth] = useState<number>(
    () => Number(getLocalDateKey().split("-")[1]) - 1
  );

  const [entries, setEntries] = useState<JournalEntry[]>(state.journalEntries);
  const [totalCount, setTotalCount] = useState<number>(state.journalEntries.length);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [draft, setDraft] = useState("");
  const [draftMood, setDraftMood] = useState<MoodTag>("Calm");
  const [selectedTags, setSelectedTags] = useState<string[]>(["Rest"]);
  const [voicePreview, setVoicePreview] = useState(false);
  const [focusWriting, setFocusWriting] = useState(false);

  const searchId = useId();
  const entryId = useId();

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let active = true;
    const fetchPage = async () => {
      setLoadingEntries(true);
      try {
        const res = await atomicaBackendClient.journal.listEntries({
          dateKey: selectedDate ?? undefined,
          mood: moodFilter === "All" ? undefined : moodFilter,
          tag: tagFilter === "All" ? undefined : tagFilter,
          query: debouncedQuery || undefined,
          limit: 10,
        });
        if (active && res.data) {
          setEntries(res.data.items);
          setNextCursor(res.data.nextCursor);
          setTotalCount(res.data.totalCount ?? res.data.items.length);
        }
      } catch (err) {
        handleUnauthorizedError(err);
      } finally {
        if (active) setLoadingEntries(false);
      }
    };

    void fetchPage();
    return () => {
      active = false;
    };
  }, [
    selectedDate,
    moodFilter,
    tagFilter,
    debouncedQuery,
    state.journalEntries.length,
    handleUnauthorizedError,
  ]);

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await atomicaBackendClient.journal.listEntries({
        dateKey: selectedDate ?? undefined,
        mood: moodFilter === "All" ? undefined : moodFilter,
        tag: tagFilter === "All" ? undefined : tagFilter,
        query: debouncedQuery || undefined,
        cursor: nextCursor,
        limit: 10,
      });
      if (res.data) {
        const data = res.data;
        setEntries((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.items.filter((i) => !seen.has(i.id))];
        });
        setNextCursor(data.nextCursor);
      }
    } catch (err) {
      if (!handleUnauthorizedError(err)) {
        void normalizeUnknownError(err);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  const entryDates = useMemo(
    () => new Set(state.journalEntries.map((e) => e.dateKey)),
    [state.journalEntries]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>(ACTIVITY_TAGS);
    state.journalEntries.forEach((e) => e.tags.forEach((t) => set.add(t)));
    return ["All", ...Array.from(set)];
  }, [state.journalEntries]);

  const handleChangeMonth = (delta: number) => {
    const next = new Date(calYear, calMonth + delta, 1);
    setCalYear(next.getFullYear());
    setCalMonth(next.getMonth());
  };

  const toggleDraftTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!draft.trim()) return;
    addJournalEntry(draft, draftMood, voicePreview, selectedTags);
    setDraft("");
    setVoicePreview(false);
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Distraction-free Composer + Calendar */}
        <div
          className={cn(
            "space-y-5",
            focusWriting ? "lg:col-span-12" : "lg:col-span-5"
          )}
        >
          <motion.section
            layout
            className="atomica-card p-5 sm:p-6"
            aria-labelledby="journal-compose-title"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-muted text-atomica-deep-rose">
                  <BookOpen className="size-[18px]" />
                </span>
                <div>
                  <h2
                    id="journal-compose-title"
                    className="font-editorial text-lg font-semibold text-foreground"
                  >
                    Today&apos;s Space
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Quiet, unhurried reflection
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFocusWriting((f) => !f)}
                aria-pressed={focusWriting}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#30202D] ring-1 ring-border transition-colors hover:bg-muted"
              >
                {focusWriting ? (
                  <>
                    <Minimize2 className="size-3.5" />
                    Exit focus
                  </>
                ) : (
                  <>
                    <Maximize2 className="size-3.5" />
                    Focus mode
                  </>
                )}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Mood Selection */}
              <fieldset className="space-y-1.5">
                <legend className="text-xs font-medium text-muted-foreground">
                  Mood
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {MOODS.filter((m): m is MoodTag => m !== "All").map((mood) => (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => setDraftMood(mood)}
                      aria-pressed={draftMood === mood}
                      className={cn(
                        "rounded-full border px-3.5 py-1 text-xs font-semibold transition-all",
                        draftMood === mood
                          ? "border-primary bg-primary text-primary-foreground shadow-xs"
                          : "border-border bg-muted text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {mood}
                    </button>
                  ))}
                </div>
              </fieldset>

              {/* Activity Tags */}
              <fieldset className="space-y-1.5">
                <legend className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Tag className="size-3" />
                  Activity tags
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  {ACTIVITY_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleDraftTag(tag)}
                        aria-pressed={active}
                        className={cn(
                          "rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
                          active
                            ? "border-secondary bg-secondary text-secondary-foreground"
                            : "border-border/70 bg-muted/65 text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <label htmlFor={entryId} className="sr-only">
                  Write a journal entry
                </label>
                <Textarea
                  id={entryId}
                  rows={focusWriting ? 11 : 6}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="How was your day? Tell me anything..."
                  className={cn(
                    "rounded-[20px] border-border/80 bg-muted/50 px-4 py-3.5 text-sm leading-relaxed",
                    focusWriting ? "min-h-[260px]" : "min-h-[144px]"
                  )}
                />
              </div>

              <AnimatePresence>
                {voicePreview && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="flex items-center justify-between rounded-2xl border border-[#FF6B6B]/30 bg-[#FF6B6B]/12 px-3.5 py-2 text-xs text-atomica-deep-rose"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <span className="flex h-3 items-end gap-0.5">
                        <span className="h-2 w-0.5 animate-pulse rounded-full bg-[#FF6B6B]" />
                        <span className="h-3 w-0.5 animate-pulse rounded-full bg-[#FF6B6B]" />
                        <span className="h-1.5 w-0.5 animate-pulse rounded-full bg-[#FF6B6B]" />
                      </span>
                      Voice entry preview (UI only)
                    </span>
                    <button
                      type="button"
                      onClick={() => setVoicePreview(false)}
                      className="font-semibold underline"
                    >
                      Done
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setVoicePreview((v) => !v)}
                  aria-pressed={voicePreview}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-colors",
                    voicePreview
                      ? "border-primary bg-primary/15 text-atomica-deep-rose"
                      : "border-border bg-[#FFFFFF] text-[#30202D] hover:bg-muted"
                  )}
                >
                  <Mic className={cn("size-4", voicePreview && "animate-pulse")} />
                  {voicePreview ? "Listening UI" : "Voice entry"}
                </button>

                <Button
                  type="submit"
                  disabled={!draft.trim()}
                  className="h-10 rounded-full bg-gradient-to-r from-[#FF6B6B] to-[#9B9BCC] px-5 text-sm font-semibold text-white shadow-xs hover:opacity-95"
                >
                  <Send className="size-3.5" />
                  Save reflection
                </Button>
              </div>
            </form>
          </motion.section>

          {!focusWriting && (
            <JournalCalendar
              year={calYear}
              month={calMonth}
              selectedDate={selectedDate}
              entryDates={entryDates}
              onSelectDate={setSelectedDate}
              onChangeMonth={handleChangeMonth}
            />
          )}
        </div>

        {/* Right: Search, Filters & Date-Based History */}
        {!focusWriting && (
          <section
            className="space-y-4 lg:col-span-7"
            aria-labelledby="journal-timeline-title"
          >
            <div className="atomica-card space-y-3 p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2
                    id="journal-timeline-title"
                    className="font-editorial text-base font-semibold text-foreground"
                  >
                    {selectedDate
                      ? `Entries on ${selectedDate}`
                      : "Journal History"}{" "}
                    ({totalCount})
                  </h2>
                </div>

                <search className="relative w-full sm:w-64">
                  <label htmlFor={searchId} className="sr-only">
                    Search journal entries
                  </label>
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id={searchId}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search text, mood, or tag..."
                    className="h-9 rounded-full bg-muted/50 pl-9 text-sm"
                  />
                </search>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((mood) => (
                  <button
                    key={mood}
                    type="button"
                    onClick={() => setMoodFilter(mood)}
                    className={cn(
                      "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors",
                      moodFilter === mood
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                    )}
                  >
                    {mood}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2.5">
                <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                  Tag:
                </span>
                {allTags.slice(0, 7).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setTagFilter(tag)}
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors",
                      tagFilter === tag
                        ? "bg-secondary text-secondary-foreground shadow-xs"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <ul className="space-y-3.5">
              {entries.map((entry, idx) => (
                <motion.li
                  key={entry.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="atomica-card p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-muted-foreground">
                      {entry.displayTime} • {entry.dateKey}
                    </span>
                    <div className="flex items-center gap-2">
                      {entry.voiceCaptured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/14 px-2.5 py-0.5 text-[11px] font-semibold text-atomica-deep-rose">
                          <Mic className="size-3" />
                          Voice
                        </span>
                      )}
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-atomica-deep-rose">
                        {entry.mood}
                      </span>
                      <span className="rounded-full bg-secondary/20 px-2.5 py-0.5 text-[11px] font-semibold text-atomica-periwinkle tabular-nums">
                        Energy ~{entry.energyAtTime}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteJournalEntry(entry.id)}
                        aria-label={`Delete journal entry from ${entry.dateKey}`}
                        className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-foreground/95">
                    {state.privacy.blurJournalPreviews
                      ? "Preview blurred for privacy — toggle in Settings."
                      : entry.content}
                  </p>

                  {entry.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {entry.tags.map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {entry.aiReflection && (
                    <div className="mt-3.5 flex items-start gap-2.5 rounded-[18px] bg-muted/75 px-3.5 py-3 text-xs leading-relaxed text-foreground/85">
                      <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#FF6B6B]" />
                      <span>{entry.aiReflection}</span>
                    </div>
                  )}
                </motion.li>
              ))}

              {!loadingEntries && entries.length === 0 && (
                <li className="atomica-card flex flex-col items-center gap-3 p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    No reflections match the selected date or filters.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setMoodFilter("All");
                      setTagFilter("All");
                      setSelectedDate(null);
                    }}
                    className="blush-pill-btn rounded-full px-4 py-1.5 text-xs font-semibold"
                  >
                    Clear all filters
                  </button>
                </li>
              )}
            </ul>

            {nextCursor && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="blush-pill-btn rounded-full px-5 text-xs font-semibold"
                >
                  {loadingMore ? "Loading..." : "Load more"}
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
