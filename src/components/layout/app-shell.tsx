"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ApiErrorBanner } from "@/components/layout/api-error-banner";
import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { useAtomica } from "@/context/atomica-context";

const PAGE_META: Record<string, { title?: string; subtitle?: string }> = {
  "/": {},
  "/journal": {
    title: "My Journal",
    subtitle: "Capture quiet moments, patterns, and honest reflections.",
  },
  "/companion": { title: "AI Companion" },
  "/habits": {
    title: "Atomic Habits",
    subtitle:
      "Design obvious cues and tiny repeatable routines that compound daily.",
  },
  "/energy": {
    title: "Personal Energy",
    subtitle:
      "Monitor recovery, circadian peaks, and the daily habits shaping your vitality.",
  },
  "/insights": {
    title: "Behavioral Insights",
    subtitle:
      "See how sleep, movement, and stillness interact across your weeks.",
  },
  "/settings": {
    title: "Settings & Preferences",
    subtitle: "Customize appearance, gentle reminders, and companion tone.",
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { authStatus, dataMode } = useAtomica();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthPage = pathname === "/signin" || pathname === "/signup";

  // Close mobile drawer on route change or Escape key
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  // Auth routes and unauthenticated API states omit the app chrome while ALWAYS
  // rendering `{children}` so Next.js Instant Navigation never sees a dropped segment.
  if (isAuthPage || (dataMode === "api" && authStatus !== "authenticated")) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-dvh w-full transition-colors duration-300">
          {children}
        </div>
      </MotionConfig>
    );
  }

  const meta = PAGE_META[pathname] ?? {};
  const isCompanion = pathname === "/companion";

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh w-full overflow-x-clip transition-colors duration-300">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        {/* Desktop persistent sidebar */}
        <aside
          aria-label="Sidebar navigation"
          className="sticky top-0 hidden h-dvh shrink-0 border-r border-sidebar-border lg:block"
        >
          <Sidebar
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((c) => !c)}
          />
        </aside>

        {/* Mobile / Tablet slide-out drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <div
              id="mobile-navigation-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              className="fixed inset-0 z-50 flex lg:hidden"
            >
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              />
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 360, damping: 34 }}
                className="relative z-10 h-dvh border-r border-sidebar-border shadow-2xl"
              >
                <Sidebar
                  collapsed={false}
                  onToggleCollapse={() => {}}
                  mobileOpen={mobileOpen}
                  onCloseMobile={() => setMobileOpen(false)}
                  isMobile
                />
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className={
              isCompanion
                ? "flex h-dvh w-full flex-col"
                : "mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9"
            }
          >
            <TopHeader
              onOpenMobileNav={() => setMobileOpen(true)}
              mobileNavOpen={mobileOpen}
              pageTitle={meta.title}
              pageSubtitle={meta.subtitle}
              compact={isCompanion}
            />
            <main
              id="main-content"
              tabIndex={-1}
              className={isCompanion ? "min-h-0 flex-1 outline-none" : "outline-none"}
            >
              <ApiErrorBanner />
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className={isCompanion ? "h-full" : undefined}
              >
                {children}
              </motion.div>
            </main>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
