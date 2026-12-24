"use client";

import React, { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import {
  Bell,
  Brain,
  Check,
  Database,
  Download,
  Laptop,
  Lock,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Target,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { cn } from "cn";
import { AuthGuard } from "@/components/auth/auth-guard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAtomica } from "@/context/atomica-context";
import { atomicaBackendClient } from "@/services/atomica-client";
import type { ThemePreference, UserGender } from "@/types/atomica";

export default function SettingsPage() {
  return (
    <AuthGuard>
      <SettingsContent />
    </AuthGuard>
  );
}

function SettingsContent() {
  const {
    state,
    hydrated,
    themePreference,
    resolvedTheme,
    setThemePreference,
    updateUser,
    updateMemory,
    updatePrivacy,
    resetDemoData,
    signOut,
    deleteAccount,
    dataMode,
    handleUnauthorizedError,
  } = useAtomica();

  const [fullName, setFullName] = useState(state.user.fullName);
  const [firstName, setFirstName] = useState(state.user.firstName);
  const [roleOrFocus, setRoleOrFocus] = useState(state.user.roleOrFocus);
  const [companionName, setCompanionName] = useState(state.user.companionName);
  const [gender, setGender] = useState<UserGender>(
    state.user.gender ?? "unspecified"
  );
  const [newGoal, setNewGoal] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    setFullName(state.user.fullName);
    setFirstName(state.user.firstName);
    setRoleOrFocus(state.user.roleOrFocus);
    setCompanionName(state.user.companionName);
    setGender(state.user.gender ?? "unspecified");
  }, [
    hydrated,
    state.user.fullName,
    state.user.firstName,
    state.user.roleOrFocus,
    state.user.companionName,
    state.user.gender,
  ]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const fullNameId = useId();
  const firstNameId = useId();
  const focusId = useId();
  const companionNameId = useId();
  const morningTimeId = useId();
  const eveningTimeId = useId();
  const newGoalId = useId();

  const handleSaveProfile = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    updateUser({
      fullName: fullName.trim() || state.user.fullName,
      firstName: firstName.trim() || state.user.firstName,
      roleOrFocus: roleOrFocus.trim() || state.user.roleOrFocus,
      companionName: companionName.trim() || state.user.companionName,
      gender,
    });
    setSavedBanner(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedBanner(false), 2600);
  };

  const handleAddGoal = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newGoal.trim()) return;
    updateMemory({ goals: [...state.memory.goals, newGoal.trim()] });
    setNewGoal("");
  };

  const handleRemoveGoal = (goalToRemove: string) => {
    updateMemory({
      goals: state.memory.goals.filter((g) => g !== goalToRemove),
    });
  };

  const handleExportJson = async () => {
    if (typeof window === "undefined") return;
    try {
      const res = await atomicaBackendClient.workspace.exportAll();
      const payload = res.data ?? state;
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `atomica-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      handleUnauthorizedError(err);
    }
  };

  const themeOptions: {
    id: ThemePreference;
    label: string;
    desc: string;
    icon: React.ElementType;
  }[] = [
    {
      id: "light",
      label: "Soft Blush",
      desc: "Default blush pink canvas with coral & lavender highlights",
      icon: Sun,
    },
    {
      id: "dark",
      label: "Dark Plum",
      desc: "Deep near-black backdrop with vibrant coral & lavender",
      icon: Moon,
    },
    {
      id: "system",
      label: `System (${resolvedTheme === "dark" ? "Currently dark" : "Currently light"})`,
      desc: "Matches your operating system appearance",
      icon: Laptop,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      {/* 1. Profile Settings */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="profile-heading">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar className="size-12 ring-2 ring-[#FF6B6B]/30">
              <AvatarFallback className="bg-gradient-to-br from-[#FF6B6B] to-[#9B9BCC] text-sm font-semibold text-white">
                {state.user.initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2
                id="profile-heading"
                className="flex items-center gap-2 text-base font-semibold text-foreground"
              >
                <UserCircle2 className="size-4 text-primary" />
                Profile Settings
              </h2>
              <p className="text-xs text-muted-foreground">
                Personalize your name, focus subtitle, and greeting
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={fullNameId} className="text-xs font-medium">
                Full name
              </label>
              <Input
                id={fullNameId}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={firstNameId} className="text-xs font-medium">
                Greeting first name
              </label>
              <Input
                id={firstNameId}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                autoComplete="given-name"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={focusId} className="text-xs font-medium">
                Current season / focus label
              </label>
              <Input
                id={focusId}
                value={roleOrFocus}
                onChange={(e) => setRoleOrFocus(e.target.value)}
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={companionNameId} className="text-xs font-medium">
                AI Companion name
              </label>
              <Input
                id={companionNameId}
                value={companionName}
                onChange={(e) => setCompanionName(e.target.value)}
                className="h-10 rounded-xl"
              />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-foreground">
              Gender (personalizes your 3D Energy figure)
            </legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "unspecified", label: "Not specified (Neutral)" },
                  { id: "female", label: "Female" },
                  { id: "male", label: "Male" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGender(opt.id);
                    updateUser({ gender: opt.id });
                  }}
                  aria-pressed={gender === opt.id}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                    gender === opt.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-between pt-1">
            <div className="text-xs font-medium text-atomica-sage" role="status">
              {savedBanner && "Profile preferences saved locally."}
            </div>
            <Button type="submit" className="rounded-full px-5">
              Save profile
            </Button>
          </div>
        </form>
      </section>

      {/* 2. Personal Goals */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="goals-heading">
        <div className="flex items-center gap-2">
          <Target className="size-4 text-primary" />
          <h2 id="goals-heading" className="text-base font-semibold text-foreground">
            Personal Goals
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          These goals shape your AI Companion&apos;s memory and daily suggestions. Keep them focused (2–4 ideal).
        </p>

        <ul className="mt-4 space-y-2">
          {state.memory.goals.map((goal) => (
            <li
              key={goal}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-muted/35 px-3.5 py-2.5 text-sm text-foreground"
            >
              <span>{goal}</span>
              <button
                type="button"
                onClick={() => handleRemoveGoal(goal)}
                aria-label={`Remove goal: ${goal}`}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={handleAddGoal} className="mt-3 flex gap-2">
          <label htmlFor={newGoalId} className="sr-only">
            Add a personal goal
          </label>
          <Input
            id={newGoalId}
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            placeholder="Add a calm personal goal..."
            className="h-10 flex-1 rounded-full px-4"
          />
          <Button type="submit" variant="secondary" className="h-10 rounded-full px-4">
            <Plus className="size-4" />
            Add
          </Button>
        </form>
      </section>

      {/* 3. Theme Preferences */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="text-base font-semibold text-foreground">
          Theme Preferences
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Light mode is enabled by default. Your choice persists locally across visits.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const selected = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemePreference(opt.id)}
                aria-pressed={selected}
                className={cn(
                  "flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all",
                  selected
                    ? "border-primary/50 bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-muted/30 hover:bg-muted/60"
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon
                    className={cn(
                      "size-4",
                      selected ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  {selected && <Check className="size-4 text-primary" />}
                </div>
                <div className="text-sm font-semibold text-foreground">
                  {opt.label}
                </div>
                <div className="text-xs text-muted-foreground">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Notification Preferences */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="reminders-heading">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-primary" />
          <h2 id="reminders-heading" className="text-base font-semibold text-foreground">
            Notification Preferences
          </h2>
        </div>

        <div className="mt-4 divide-y divide-border/70">
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
            <div>
              <label htmlFor={morningTimeId} className="text-sm font-medium text-foreground">
                Morning check-in reminder
              </label>
              <p className="text-xs text-muted-foreground">
                Gentle nudge to review today&apos;s one improvement
              </p>
            </div>
            <Input
              id={morningTimeId}
              type="time"
              value={state.user.dailyReminderTime}
              onChange={(e) => updateUser({ dailyReminderTime: e.target.value })}
              className="h-9 w-32 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
            <div>
              <label htmlFor={eveningTimeId} className="text-sm font-medium text-foreground">
                Evening reflection prompt
              </label>
              <p className="text-xs text-muted-foreground">
                Calm invitation to wind down and log a short note
              </p>
            </div>
            <Input
              id={eveningTimeId}
              type="time"
              value={state.user.eveningCheckInTime}
              onChange={(e) => updateUser({ eveningCheckInTime: e.target.value })}
              className="h-9 w-32 rounded-xl"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-foreground">
                Habit stack nudges
              </div>
              <p className="text-xs text-muted-foreground">
                Soft cues tied to your chosen time-of-day anchors
              </p>
            </div>
            <Switch
              checked={state.user.habitNudgesEnabled}
              onCheckedChange={(checked) =>
                updateUser({ habitNudgesEnabled: checked })
              }
              aria-label="Toggle habit stack nudges"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-foreground">
                Evening quiet hours
              </div>
              <p className="text-xs text-muted-foreground">
                Mute non-essential nudges after 9:30 PM
              </p>
            </div>
            <Switch
              checked={state.user.quietHoursEnabled}
              onCheckedChange={(checked) =>
                updateUser({ quietHoursEnabled: checked })
              }
              aria-label="Toggle evening quiet hours"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <div className="text-sm font-medium text-foreground">
                Weekly behavioral digest
              </div>
              <p className="text-xs text-muted-foreground">
                Sunday summary of energy trends and habit streaks
              </p>
            </div>
            <Switch
              checked={state.user.weeklyDigestEnabled}
              onCheckedChange={(checked) =>
                updateUser({ weeklyDigestEnabled: checked })
              }
              aria-label="Toggle weekly behavioral digest"
            />
          </div>
        </div>
      </section>

      {/* 5. AI Memory Preferences */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="ai-memory-heading">
        <div className="flex items-center gap-2">
          <Brain className="size-4 text-primary" />
          <h2 id="ai-memory-heading" className="text-base font-semibold text-foreground">
            AI Memory Preferences
          </h2>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Choose how {state.user.companionName} communicates and what context it uses during conversations.
        </p>

        <fieldset className="mt-4 space-y-2">
          <legend className="text-xs font-medium text-foreground">
            Companion communication tone
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(
              [
                {
                  id: "gentle",
                  title: "Gentle & Reflective",
                  desc: "Warm, empathetic encouragement with pattern awareness.",
                },
                {
                  id: "structured",
                  title: "Direct & Structured",
                  desc: "Concise habit cues, timing adjustments, and clear metrics.",
                },
              ] as const
            ).map((tone) => (
              <button
                key={tone.id}
                type="button"
                onClick={() => updateUser({ companionTone: tone.id })}
                aria-pressed={state.user.companionTone === tone.id}
                className={cn(
                  "rounded-2xl border p-3.5 text-left transition-colors",
                  state.user.companionTone === tone.id
                    ? "border-primary/50 bg-primary/10"
                    : "border-border bg-muted/30 hover:bg-muted/60"
                )}
              >
                <div className="text-sm font-semibold text-foreground">
                  {tone.title}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {tone.desc}
                </div>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-4 divide-y divide-border/70">
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Remember habit streaks &amp; cues
              </div>
              <p className="text-xs text-muted-foreground">
                Allows {state.user.companionName} to suggest 2-minute fallbacks
              </p>
            </div>
            <Switch
              checked={state.memory.rememberHabits}
              onCheckedChange={(checked) =>
                updateMemory({ rememberHabits: checked })
              }
              aria-label="Remember habit streaks and cues"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Remember journal themes
              </div>
              <p className="text-xs text-muted-foreground">
                Connects mood shifts with activities across weeks
              </p>
            </div>
            <Switch
              checked={state.memory.rememberJournalThemes}
              onCheckedChange={(checked) =>
                updateMemory({ rememberJournalThemes: checked })
              }
              aria-label="Remember journal themes"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Remember circadian energy peaks
              </div>
              <p className="text-xs text-muted-foreground">
                Aligns deep-work suggestions with your natural rhythm
              </p>
            </div>
            <Switch
              checked={state.memory.rememberEnergyRhythm}
              onCheckedChange={(checked) =>
                updateMemory({ rememberEnergyRhythm: checked })
              }
              aria-label="Remember circadian energy peaks"
            />
          </div>
        </div>
      </section>

      {/* 6. Privacy Settings */}
      <section className="atomica-card p-5 sm:p-6" aria-labelledby="privacy-heading">
        <div className="flex items-center gap-2">
          <Lock className="size-4 text-primary" />
          <h2 id="privacy-heading" className="text-base font-semibold text-foreground">
            Privacy Settings
          </h2>
        </div>

        <div className="mt-4 divide-y divide-border/70">
          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Limit what Aura can see
              </div>
              <p className="text-xs text-muted-foreground">
                Aura only uses your name, tone and goals.
              </p>
            </div>
            <Switch
              checked={state.privacy.localOnlyMode}
              onCheckedChange={(checked) =>
                updatePrivacy({ localOnlyMode: checked })
              }
              aria-label="Limit what Aura can see"
            />
          </div>

          <div className="flex items-center justify-between gap-4 py-3">
            <div>
              <div className="text-sm font-medium text-foreground">
                Blur journal previews in timeline
              </div>
              <p className="text-xs text-muted-foreground">
                Masks reflection body text in My Journal when sharing your screen
              </p>
            </div>
            <Switch
              checked={state.privacy.blurJournalPreviews}
              onCheckedChange={(checked) =>
                updatePrivacy({ blurJournalPreviews: checked })
              }
              aria-label="Toggle journal preview blur"
            />
          </div>
        </div>
      </section>

      {/* 7. Data Management & 8. Account Settings */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="atomica-card flex flex-col justify-between p-5 sm:p-6" aria-labelledby="data-heading">
          <div>
            <div className="flex items-center gap-2">
              <Database className="size-4 text-primary" />
              <h2 id="data-heading" className="text-base font-semibold text-foreground">
                Data Management
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Download your habits, energy logs, and reflections as JSON, or restore the sample workspace.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={handleExportJson}
              className="rounded-full px-4"
            >
              <Download className="size-4" />
              Export JSON
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={resetDemoData}
              className="rounded-full px-4"
            >
              <RotateCcw className="size-4" />
              Restore defaults
            </Button>
          </div>
        </section>

        <section className="atomica-card flex flex-col justify-between p-5 sm:p-6" aria-labelledby="account-heading">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-atomica-sage" />
              <h2 id="account-heading" className="text-base font-semibold text-foreground">
                Account Settings
              </h2>
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Workspace mode</dt>
                <dd className="font-semibold text-atomica-sage">
                  {dataMode === "api" ? "Connected" : "Local preview"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Account identifier</dt>
                <dd className="font-mono text-[11px] text-foreground">
                  {state.user.email}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {dataMode === "api" && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void signOut()}
                className="rounded-full px-4"
              >
                <LogOut className="size-4" />
                Sign out
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              onClick={() => setDeleteDialogOpen(true)}
              className="rounded-full px-4"
            >
              <Trash2 className="size-4" />
              Delete account
            </Button>
          </div>
        </section>
      </div>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="rounded-3xl p-6 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-editorial text-lg">
              Delete account permanently?
            </DialogTitle>
            <DialogDescription>
              This permanently removes your profile, habits, journal reflections, energy history, and Aura conversation memory. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2 bg-transparent border-0 p-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deletingAccount}
              className="rounded-full px-4"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingAccount}
              onClick={async () => {
                setDeletingAccount(true);
                try {
                  await deleteAccount();
                  setDeleteDialogOpen(false);
                } finally {
                  setDeletingAccount(false);
                }
              }}
              className="rounded-full px-4"
            >
              {deletingAccount ? "Deleting..." : "Confirm delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
