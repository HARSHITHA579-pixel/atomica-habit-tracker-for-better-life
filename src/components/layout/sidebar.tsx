"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { cn } from "cn";
import { AtomicaLogo } from "@/components/brand/atomica-logo";
import { AiDailySummaryTrigger } from "@/components/journal/ai-daily-summary-trigger";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/journal", label: "My Journal", icon: BookOpen },
  { href: "/companion", label: "AI Companion", icon: Sparkles },
  { href: "/habits", label: "Habits", icon: CheckCircle2 },
  { href: "/energy", label: "Energy", icon: Activity },
  { href: "/insights", label: "Insights", icon: TrendingUp },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  isMobile?: boolean;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  isMobile = false,
}: SidebarProps) {
  const pathname = usePathname();
  const effectiveCollapsed = isMobile ? false : collapsed;

  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground select-none",
        effectiveCollapsed ? "w-[72px] px-2.5 py-5" : "w-[240px] px-3.5 py-5"
      )}
    >
      {/* Top Brand + Collapse */}
      <div className="space-y-6">
        <div
          className={cn(
            "flex items-center",
            effectiveCollapsed ? "justify-center" : "justify-between px-1"
          )}
        >
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-3 rounded-xl focus-visible:outline-none"
          >
            <AtomicaLogo size={34} />
            {!effectiveCollapsed && (
              <div className="flex flex-col">
                <span className="text-base font-semibold tracking-tight text-foreground">
                  Atomica
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  1% better daily
                </span>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          ) : (
            !effectiveCollapsed && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      aria-label="Collapse sidebar"
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    />
                  }
                >
                  <PanelLeftClose className="size-4" />
                </TooltipTrigger>
                <TooltipContent side="right">Collapse sidebar</TooltipContent>
              </Tooltip>
            )
          )}
        </div>

        {!isMobile && effectiveCollapsed && (
          <div className="flex justify-center">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    aria-label="Expand sidebar"
                    className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  />
                }
              >
                <PanelLeftOpen className="size-4" />
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Navigation Links */}
        <nav aria-label="Primary" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;

            const linkEl = (
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={isMobile ? onCloseMobile : undefined}
                className={cn(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  effectiveCollapsed && "justify-center px-0",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={
                      isMobile ? "mobile-nav-pill" : "desktop-nav-pill"
                    }
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 32,
                    }}
                    className="absolute inset-0 rounded-xl bg-sidebar-accent"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={cn(
                    "relative z-10 size-[18px] shrink-0 transition-colors",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                {!effectiveCollapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </Link>
            );

            if (effectiveCollapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger render={linkEl} />
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              );
            }

            return <React.Fragment key={item.href}>{linkEl}</React.Fragment>;
          })}
        </nav>
      </div>

      {/* Bottom AI Daily Summary Trigger */}
      <div className="pt-4">
        <AiDailySummaryTrigger
          collapsed={effectiveCollapsed}
          onNavigate={isMobile ? onCloseMobile : undefined}
        />
      </div>
    </div>
  );
}
