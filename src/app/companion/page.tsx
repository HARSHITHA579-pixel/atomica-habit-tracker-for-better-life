"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type SubmitEvent,
} from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUp,
  ArrowUpRight,
  BrainCircuit,
  Mic,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthGuard } from "@/components/auth/auth-guard";
import { AuraAvatar } from "@/components/companion/aura-avatar";
import { UserMemoryPanel } from "@/components/companion/user-memory-panel";
import { Button } from "@/components/ui/button";
import { useAtomica } from "@/context/atomica-context";

const SUGGESTED_STARTERS = [
  "Help me understand my day.",
  "Why am I struggling with consistency?",
  "What should I improve tomorrow?",
  "I'm feeling unproductive today.",
];

export default function CompanionPage() {
  return (
    <AuthGuard>
      <CompanionContent />
    </AuthGuard>
  );
}

function CompanionContent() {
  const {
    state,
    dataMode,
    sendCompanionMessage,
    clearCompanionThread,
    isCompanionTyping,
    companionTimedOut,
    retryLastCompanionMessage,
    draftCompanionPrompt,
    setDraftCompanionPrompt,
  } = useAtomica();
  const [input, setInput] = useState(() => draftCompanionPrompt ?? "");
  const [voiceActive, setVoiceActive] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  // TODO: Wire companion message thumbs-up/down feedback to a future POST /v1/ai/feedback endpoint
  const [feedbackByMsgId, setFeedbackByMsgId] = useState<
    Record<string, "up" | "down">
  >({});
  const inputId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const didMountScrollRef = useRef(false);

  useEffect(() => {
    if (draftCompanionPrompt) {
      setDraftCompanionPrompt(null);
    }
  }, [draftCompanionPrompt, setDraftCompanionPrompt]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    if (!didMountScrollRef.current) {
      didMountScrollRef.current = true;
      el.scrollTop = el.scrollHeight;
      return;
    }
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [state.chatMessages.length, isCompanionTyping]);

  useEffect(() => {
    if (!memoryOpen) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setMemoryOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [memoryOpen]);

  const handleSend = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendCompanionMessage(input);
    setInput("");
    setVoiceActive(false);
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  const handleStarterClick = (starter: string) => {
    sendCompanionMessage(starter);
  };

  const toggleFeedback = (msgId: string, vote: "up" | "down") => {
    // TODO: Send feedback payload { messageId: msgId, vote } to future POST /v1/ai/feedback endpoint
    setFeedbackByMsgId((prev) => {
      if (prev[msgId] === vote) {
        const next = { ...prev };
        delete next[msgId];
        return next;
      }
      return { ...prev, [msgId]: vote };
    });
  };

  const isEmpty = state.chatMessages.length === 0;
  const companionName = state.user.companionName || "Aura";

  return (
    <section
      aria-label="Conversation with AI Companion"
      className="relative flex h-full min-h-0 flex-col"
    >
      {/* Slim identity bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <AuraAvatar size="sm" />
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-semibold text-foreground">
              {companionName}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              AI Companion ·{" "}
              {state.user.companionTone === "gentle"
                ? "Gentle & reflective"
                : "Direct & structured"}
              {dataMode !== "api" && " · Simulated preview"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {state.energy.contributors.length > 0 && (
            <span className="mr-1 hidden text-xs text-muted-foreground tabular-nums sm:inline">
              Energy {state.energy.score}/100
            </span>
          )}
          <button
            type="button"
            onClick={() => setMemoryOpen((v) => !v)}
            aria-expanded={memoryOpen}
            aria-label={`What ${companionName} remembers`}
            title={`What ${companionName} remembers`}
            className={cn(
              "flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              memoryOpen && "bg-muted text-foreground"
            )}
          >
            <BrainCircuit className="size-[18px]" />
          </button>
          <button
            type="button"
            onClick={clearCompanionThread}
            aria-label="Start fresh conversation"
            title="Start fresh conversation"
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
      </div>

      {/* Memory drawer */}
      <AnimatePresence>
        {memoryOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            aria-label={`What ${companionName} remembers`}
            className="absolute top-16 right-4 z-30 max-h-[calc(100%-9rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto rounded-3xl border border-border bg-popover p-5 text-popover-foreground shadow-xl sm:right-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">
                  What {companionName} remembers
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Goals, preferences and patterns shaping replies.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMemoryOpen(false)}
                aria-label="Close memory panel"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
            <UserMemoryPanel />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Conversation */}
      <div
        ref={messagesContainerRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
          {isEmpty ? (
            <div className="flex flex-1 flex-col justify-center py-10">
              <AuraAvatar size="lg" />
              <h3 className="font-editorial mt-6 text-3xl leading-tight font-medium tracking-tight text-balance text-foreground sm:text-4xl">
                {state.user.firstName
                  ? `Hello, ${state.user.firstName}.`
                  : "Hello."}{" "}
                <span className="text-muted-foreground">
                  What&apos;s on your mind?
                </span>
              </h3>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
                Talk through your day, a stuck habit, or tomorrow&apos;s one
                small step. {companionName} answers with your habits, energy
                and reflections in mind.
              </p>
              <div className="mt-8 grid gap-2 sm:grid-cols-2">
                {SUGGESTED_STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => handleStarterClick(starter)}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/60 px-4 py-3.5 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-card"
                  >
                    {starter}
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-7 py-6">
              <AnimatePresence initial={false}>
                {state.chatMessages.map((msg) => {
                  const isUser = msg.sender === "user";
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      className={cn(
                        "flex",
                        isUser ? "justify-end" : "justify-start gap-3"
                      )}
                    >
                      {!isUser && <AuraAvatar size="sm" className="mt-1" />}
                      <div
                        className={cn(
                          "flex flex-col gap-2",
                          isUser
                            ? "max-w-[85%] items-end sm:max-w-[75%]"
                            : "min-w-0 flex-1 items-start"
                        )}
                      >
                        {isUser ? (
                          <div className="rounded-3xl rounded-br-lg bg-muted px-4.5 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-foreground">
                            {msg.text}
                          </div>
                        ) : (
                          <div className="max-w-none pt-1 text-[15px] leading-relaxed whitespace-pre-wrap text-foreground">
                            {msg.text}
                          </div>
                        )}

                        {!isUser && msg.structuredCard && (
                          <div className="mt-1 w-full max-w-xl border-l-2 border-primary/50 pl-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                                <Sparkles className="size-3.5 text-primary" />
                                {msg.structuredCard.title}
                              </span>
                              <span className="text-xs font-medium text-muted-foreground">
                                {msg.structuredCard.badge}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                              {msg.structuredCard.summary}
                            </p>
                            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                              {msg.structuredCard.metrics.map((m) => (
                                <div key={m.label}>
                                  <dt className="text-[11px] tracking-wide text-muted-foreground uppercase">
                                    {m.label}
                                  </dt>
                                  <dd className="text-sm font-semibold text-foreground tabular-nums">
                                    {m.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                            {msg.structuredCard.actionLabel &&
                              msg.structuredCard.actionHref && (
                                <Link
                                  href={msg.structuredCard.actionHref}
                                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-atomica-deep-rose hover:underline"
                                >
                                  {msg.structuredCard.actionLabel}
                                  <ArrowUpRight className="size-3.5" />
                                </Link>
                              )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span>
                            {isUser ? state.user.firstName : companionName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{msg.timestamp}</span>
                          {!isUser && (
                            <span className="ml-1 inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => toggleFeedback(msg.id, "up")}
                                aria-pressed={feedbackByMsgId[msg.id] === "up"}
                                aria-label="Helpful response"
                                className={cn(
                                  "flex size-7 items-center justify-center rounded-full transition-colors",
                                  feedbackByMsgId[msg.id] === "up"
                                    ? "bg-atomica-sage/15 text-atomica-sage"
                                    : "text-muted-foreground/80 hover:bg-muted hover:text-foreground"
                                )}
                              >
                                <ThumbsUp className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleFeedback(msg.id, "down")}
                                aria-pressed={feedbackByMsgId[msg.id] === "down"}
                                aria-label="Unhelpful response"
                                className={cn(
                                  "flex size-7 items-center justify-center rounded-full transition-colors",
                                  feedbackByMsgId[msg.id] === "down"
                                    ? "bg-primary/15 text-atomica-deep-rose"
                                    : "text-muted-foreground/80 hover:bg-muted hover:text-foreground"
                                )}
                              >
                                <ThumbsDown className="size-3.5" />
                              </button>
                            </span>
                          )}
                        </div>

                        {!isUser && msg.suggestedFollowUp && (
                          <button
                            type="button"
                            onClick={() =>
                              handleStarterClick(msg.suggestedFollowUp!)
                            }
                            className="rounded-full border border-border px-3.5 py-1.5 text-[13px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-card"
                          >
                            {msg.suggestedFollowUp}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {isCompanionTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3"
                  aria-live="polite"
                >
                  <AuraAvatar size="sm" />
                  <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    {companionName} is reflecting
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-secondary [animation-delay:-0.1s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-primary" />
                    </span>
                  </span>
                </motion.div>
              )}

              {companionTimedOut && !isCompanionTyping && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-primary/60 py-1 pl-4 text-sm text-foreground"
                >
                  <span>
                    {companionName} took a little longer than usual while
                    warming up. Want to try sending that again?
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={retryLastCompanionMessage}
                    className="rounded-full"
                  >
                    <RotateCcw className="size-3.5" />
                    Try again
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="mx-auto w-full max-w-3xl">
          {voiceActive && (
            <div className="mb-2 flex items-center justify-between px-2 text-xs text-atomica-deep-rose">
              <span className="flex items-center gap-2 font-medium">
                <span className="size-2 animate-ping rounded-full bg-primary" />
                Voice input preview active (UI only)
              </span>
              <button
                type="button"
                onClick={() => setVoiceActive(false)}
                className="font-semibold underline"
              >
                Stop
              </button>
            </div>
          )}
          <form
            ref={formRef}
            onSubmit={handleSend}
            className="flex items-end gap-2 rounded-[28px] border border-border bg-card p-2 shadow-[0_12px_36px_-18px_rgba(48,32,45,0.35)] transition-colors focus-within:border-primary/50"
          >
            <label htmlFor={inputId} className="sr-only">
              Message {companionName}
            </label>
            <textarea
              id={inputId}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder={`Message ${companionName}…`}
              rows={1}
              className="max-h-36 min-h-11 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-[15px] leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
            />
            <button
              type="button"
              onClick={() => setVoiceActive((v) => !v)}
              aria-pressed={voiceActive}
              aria-label="Voice input (UI only)"
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-full transition-colors",
                voiceActive
                  ? "bg-primary/15 text-atomica-deep-rose"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Mic className={cn("size-5", voiceActive && "animate-pulse")} />
            </button>
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label="Send message"
              className="flex size-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity hover:opacity-85 disabled:opacity-30"
            >
              <ArrowUp className="size-5" />
            </button>
          </form>
          <p className="mt-2.5 text-center text-[11px] text-muted-foreground">
            Enter to send · Shift + Enter for a new line
          </p>
        </div>
      </div>
    </section>
  );
}
