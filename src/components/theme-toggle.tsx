"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "cn";
import { useAtomica } from "@/context/atomica-context";

interface ThemeToggleProps {
  collapsed?: boolean;
  variant?: "full" | "icon";
  className?: string;
}

export function ThemeToggle({
  collapsed = false,
  variant = "full",
  className,
}: ThemeToggleProps) {
  const { resolvedTheme, toggleTheme, hydrated } = useAtomica();
  const isDark = hydrated && resolvedTheme === "dark";

  const iconNode = (
    <span className="relative flex size-5 shrink-0 items-center justify-center overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="moon"
            initial={{ y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 6, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center text-[#9B9BCC]"
          >
            <Moon className="size-4" />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={{ y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 6, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex items-center justify-center text-[#FF6B6B]"
          >
            <Sun className="size-4" />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        aria-pressed={!isDark}
        title={isDark ? "Switch to light theme" : "Switch to dark theme"}
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card shadow-xs transition-colors hover:bg-muted/75",
          className
        )}
      >
        {iconNode}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={!isDark}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-full border border-border/80 bg-muted/75 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted",
        collapsed && "justify-center px-0",
        className
      )}
    >
      {iconNode}
      {!collapsed && (
        <>
          <span className="flex-1 text-left">
            {isDark ? "Dark Plum" : "Soft Blush"}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors",
              isDark ? "justify-end bg-secondary/40" : "justify-start bg-primary/25"
            )}
          >
            <span
              className={cn(
                "size-4 rounded-full shadow-xs transition-transform",
                isDark ? "bg-secondary" : "bg-primary"
              )}
            />
          </span>
        </>
      )}
    </button>
  );
}
