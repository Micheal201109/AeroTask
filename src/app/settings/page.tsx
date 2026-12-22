"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  DEFAULT_TASK_DURATIONS,
  MODULE_IDS,
  SKY_THEMES,
  TIMELINE_INTERVALS,
  type AppSettings,
  type ModuleId,
} from "@/types";
import { MODULE_META } from "@/components/layout/ModuleNav";
import {
  downloadJson,
  parseExportFile,
  type ImportPayload,
} from "@/lib/data";
import { todayISO } from "@/lib/time";

const cardClass =
  "rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20";
const selectClass =
  "rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";
const inputClass =
  "w-24 rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-right text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";
const buttonClass =
  "rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900";
const ghostButtonClass =
  "rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70";
const dangerButtonClass =
  "rounded-lg border border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70";

/** One settings card with a heading. */
function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className={cardClass}>
      <h3 className="text-base font-semibold text-white">{title}</h3>
      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** Label + hint on the left, control on the right. */
function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-200">{label}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Accessible on/off switch. */
function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
        checked ? "bg-sky-500" : "bg-slate-700"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? "left-[22px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

/** Native select with string values (converted by the caller). */
function SelectControl({
  ariaLabel,
  value,
  options,
  onChange,
}: {
  ariaLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={selectClass}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** Whole-minute number field with commit-on-blur validation. */
function NumberSetting({
  label,
  hint,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => string | null;
}) {
  const [draft, setDraft] = useState(String(value));
  const [error, setError] = useState<string | null>(null);

  // Re-sync when the stored value changes elsewhere (imports, clear data).
  useEffect(() => {
    setDraft(String(value));
    setError(null);
  }, [value]);

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      setError(`Enter a whole number between ${min} and ${max}.`);
      return;
    }
    setError(onCommit(parsed));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-200">{label}</p>
          {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
        </div>
        <input
          type="number"
          min={min}
          max={max}
          step={1}
          aria-label={label}
          aria-invalid={error !== null}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
          }}
          className={inputClass}
        />
      </div>
      {error && (
        <p role="alert" className="mt-1 text-right text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

const DURATION_OPTIONS = DEFAULT_TASK_DURATIONS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}));

const INTERVAL_OPTIONS = TIMELINE_INTERVALS.map((minutes) => ({
  value: String(minutes),
  label: `${minutes} min`,
}));

const THEME_OPTIONS = [
  { value: "auto", label: "Auto (time of day)" },
  { value: "sky", label: "Blue sky" },
  { value: "sunrise", label: "Sunrise" },
  { value: "sunset", label: "Sunset" },
  { value: "night", label: "Night" },
].filter((option) => SKY_THEMES.includes(option.value as (typeof SKY_THEMES)[number]));

/**
 * Settings page: every preference in one place, each applied immediately
 * and persisted as a single IndexedDB row (no server, no accounts).
 */
export default function SettingsPage() {
  const {
    settings,
    settingsLoaded,
    updateSettings,
    exportData,
    importData,
    clearData,
  } = useWorkspace();

  const [status, setStatus] = useState<string | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<ImportPayload | null>(
    null,
  );
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const patch = (value: Partial<AppSettings>): string | null =>
    updateSettings(value);

  // ------------------------------------------------------- navigation ---
  // Shown modules keep the user's order; hidden ones fall back to the
  // default order. Settings can never be removed from the navigation.
  const shownModuleIds = settings.navModules;
  const moduleOrder: ModuleId[] = [
    ...shownModuleIds,
    ...MODULE_IDS.filter((id) => !shownModuleIds.includes(id)),
  ];

  const setModuleVisible = (id: ModuleId, visible: boolean) => {
    if (id === "settings") return;
    patch({
      navModules: visible
        ? [...shownModuleIds, id]
        : shownModuleIds.filter((value) => value !== id),
    });
  };

  const moveModule = (id: ModuleId, direction: -1 | 1) => {
    const list = [...shownModuleIds];
    const index = list.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    patch({ navModules: list });
  };

  // ------------------------------------------------------------- data ---

  const handleExport = async () => {
    setDataError(null);
    setPendingImport(null);
    try {
      const file = await exportData();
      downloadJson(`aerotask-export-${todayISO()}.json`, file);
      setStatus(
        `Exported ${file.tasks.length} task${file.tasks.length === 1 ? "" : "s"}, ${file.sessions.length} session${file.sessions.length === 1 ? "" : "s"}, ${file.goals.length} goal${file.goals.length === 1 ? "" : "s"}, and ${file.plans.length} plan${file.plans.length === 1 ? "" : "s"}.`,
      );
    } catch (err) {
      console.error("[aerotask] export failed:", err);
      setDataError("Export failed — local data could not be read.");
    }
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow choosing the same file again
    if (!file) return;
    setStatus(null);
    setDataError(null);
    setPendingImport(null);
    try {
      const text = await file.text();
      const result = parseExportFile(text);
      if (!result.ok) {
        setDataError(result.error);
        return;
      }
      setPendingImport(result.payload);
    } catch {
      setDataError("That file could not be read.");
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    const ok = await importData(pendingImport);
    if (ok) {
      setStatus(
        `Imported ${pendingImport.tasks.length} task${pendingImport.tasks.length === 1 ? "" : "s"}, ${pendingImport.sessions.length} session${pendingImport.sessions.length === 1 ? "" : "s"}, ${pendingImport.goals.length} goal${pendingImport.goals.length === 1 ? "" : "s"}, and ${pendingImport.plans.length} plan${pendingImport.plans.length === 1 ? "" : "s"}.`,
      );
      setPendingImport(null);
    }
  };

  const handleClear = async () => {
    const ok = await clearData();
    if (ok) {
      setStatus("All local data cleared — AeroTask is back to defaults.");
      setConfirmClear(false);
      setPendingImport(null);
    }
  };

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        <div className="mb-6">
          <h2 className="text-xl font-semibold text-white">Settings</h2>
          <p className="mt-1 text-sm text-sky-200/70">
            Everything is saved locally in this browser — nothing is uploaded.
          </p>
        </div>

        {!settingsLoaded && (
          <p role="status" className="mb-4 text-xs text-slate-500">
            Loading settings…
          </p>
        )}

        {status && (
          <p
            role="status"
            className="mb-4 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200"
          >
            {status}
          </p>
        )}
        {dataError && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-rose-400/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200"
          >
            {dataError}
          </p>
        )}

        <div className="space-y-6">
          {/* ------------------------------------------ Focus / Pomodoro */}
          <Section
            title="Focus / Pomodoro"
            description="Your default session lengths and how the timer behaves."
          >
            <NumberSetting
              label="Focus duration (min)"
              value={settings.focusMinutes}
              min={1}
              max={180}
              onCommit={(value) => patch({ focusMinutes: value })}
            />
            <NumberSetting
              label="Short break (min)"
              value={settings.breakMinutes}
              min={1}
              max={60}
              onCommit={(value) => patch({ breakMinutes: value })}
            />
            <NumberSetting
              label="Long break (min)"
              value={settings.longBreakMinutes}
              min={1}
              max={120}
              onCommit={(value) => patch({ longBreakMinutes: value })}
            />
            <NumberSetting
              label="Pomodoros before a long break"
              hint="A long break is offered after this many completed focus sessions."
              value={settings.pomodorosBeforeLongBreak}
              min={2}
              max={12}
              onCommit={(value) => patch({ pomodorosBeforeLongBreak: value })}
            />
            <div className="border-t border-white/10 pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Task Timer
              </p>
              <Row
                label="Use Active Task's Scheduled Duration"
                hint="Activating a scheduled task prepares the timer from its start–end time (e.g. 18:00–19:20 → 80:00). Never auto-starts, and your default focus duration stays untouched."
              >
                <Toggle
                  label="Use Active Task's Scheduled Duration"
                  checked={settings.useActiveTaskDuration}
                  onChange={(value) => patch({ useActiveTaskDuration: value })}
                />
              </Row>
            </div>
            <Row
              label="Sound when a session finishes"
              hint="A short chime when a focus or break ends."
            >
              <Toggle
                label="Sound when a session finishes"
                checked={settings.soundEnabled}
                onChange={(value) => patch({ soundEnabled: value })}
              />
            </Row>

            <div className="border-t border-white/10 pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Timer behaviour
              </p>
              <div className="space-y-4">
                <Row
                  label="When a focus session finishes"
                  hint="Default: wait for you to start the break."
                >
                  <SelectControl
                    ariaLabel="When a focus session finishes"
                    value={String(settings.autoStartBreak)}
                    options={[
                      { value: "false", label: "Wait for me to start the break" },
                      { value: "true", label: "Start the break automatically" },
                    ]}
                    onChange={(value) =>
                      patch({ autoStartBreak: value === "true" })
                    }
                  />
                </Row>
                <Row
                  label="When a break finishes"
                  hint="Default: wait for you to start the next focus session."
                >
                  <SelectControl
                    ariaLabel="When a break finishes"
                    value={String(settings.autoStartFocus)}
                    options={[
                      { value: "false", label: "Wait for me to start focus" },
                      { value: "true", label: "Start focus automatically" },
                    ]}
                    onChange={(value) =>
                      patch({ autoStartFocus: value === "true" })
                    }
                  />
                </Row>
              </div>
            </div>
          </Section>

          {/* ------------------------------------------------- Calendar */}
          <Section
            title="Calendar"
            description="How the daily and weekly views open and draw."
          >
            <Row label="Default calendar view">
              <SelectControl
                ariaLabel="Default calendar view"
                value={settings.defaultCalendarView}
                options={[
                  { value: "day", label: "Daily" },
                  { value: "week", label: "Weekly" },
                ]}
                onChange={(value) =>
                  patch({ defaultCalendarView: value as "day" | "week" })
                }
              />
            </Row>
            <Row label="Week starts on">
              <SelectControl
                ariaLabel="Week starts on"
                value={settings.weekStartsOn}
                options={[
                  { value: "monday", label: "Monday" },
                  { value: "sunday", label: "Sunday" },
                ]}
                onChange={(value) =>
                  patch({ weekStartsOn: value as "monday" | "sunday" })
                }
              />
            </Row>
            <Row
              label="Default task duration"
              hint="Prefilled when you create a scheduled task. Always editable."
            >
              <SelectControl
                ariaLabel="Default task duration"
                value={String(settings.defaultTaskDuration)}
                options={DURATION_OPTIONS}
                onChange={(value) => patch({ defaultTaskDuration: Number(value) })}
              />
            </Row>
            <Row
              label="Timeline interval"
              hint="Visual grid only — task times always stay precise to the minute."
            >
              <SelectControl
                ariaLabel="Timeline interval"
                value={String(settings.timelineInterval)}
                options={INTERVAL_OPTIONS}
                onChange={(value) =>
                  patch({ timelineInterval: Number(value) as 15 | 30 | 60 })
                }
              />
            </Row>
            <Row
              label="12/24-hour display"
              hint="Display only — stored dates and times never change."
            >
              <SelectControl
                ariaLabel="Time format"
                value={settings.clockFormat}
                options={[
                  { value: "24h", label: "24-hour" },
                  { value: "12h", label: "12-hour" },
                ]}
                onChange={(value) =>
                  patch({ clockFormat: value as "12h" | "24h" })
                }
              />
            </Row>
          </Section>

          {/* --------------------------------------------------- Tasks */}
          <Section
            title="Tasks"
            description="Defaults and safety rails for the task list."
          >
            <Row
              label="Default task duration"
              hint="Same setting as Calendar — shared by every view."
            >
              <SelectControl
                ariaLabel="Default task duration for tasks"
                value={String(settings.defaultTaskDuration)}
                options={DURATION_OPTIONS}
                onChange={(value) => patch({ defaultTaskDuration: Number(value) })}
              />
            </Row>
            <Row
              label="Confirm before deleting a task"
              hint="The delete button asks once more before removing a task."
            >
              <Toggle
                label="Confirm before deleting a task"
                checked={settings.confirmDelete}
                onChange={(value) => patch({ confirmDelete: value })}
              />
            </Row>
            <Row label="Show completed tasks">
              <Toggle
                label="Show completed tasks"
                checked={settings.showCompleted}
                onChange={(value) => patch({ showCompleted: value })}
              />
            </Row>
          </Section>

          {/* ---------------------------------------------- Appearance */}
          <Section
            title="Appearance"
            description="Theme and timeline look."
          >
            <Row label="Theme">
              <SelectControl
                ariaLabel="Theme"
                value={settings.theme}
                options={THEME_OPTIONS}
                onChange={(value) =>
                  patch({ theme: value as AppSettings["theme"] })
                }
              />
            </Row>
            <Row label="Timeline density">
              <SelectControl
                ariaLabel="Timeline density"
                value={settings.timelineDensity}
                options={[
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
                ]}
                onChange={(value) =>
                  patch({
                    timelineDensity: value as "comfortable" | "compact",
                  })
                }
              />
            </Row>
          </Section>

          {/* ----------------------------------------------- Navigation */}
          <Section
            title="Navigation"
            description="Pick the module navigation position for desktop and which modules appear. Mobile always uses the bottom bar."
          >
            <Row
              label="Desktop position"
              hint="The left sidebar appears on large screens; tablets fall back to the top bar."
            >
              <div
                role="radiogroup"
                aria-label="Desktop navigation position"
                className="flex gap-2"
              >
                {(["top", "sidebar"] as const).map((position) => (
                  <button
                    key={position}
                    type="button"
                    role="radio"
                    aria-checked={settings.navPosition === position}
                    onClick={() => patch({ navPosition: position })}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                      settings.navPosition === position
                        ? "bg-sky-500 text-white"
                        : "border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {position === "top" ? "Top bar" : "Left sidebar"}
                  </button>
                ))}
              </div>
            </Row>

            <div className="border-t border-white/10 pt-4">
              <p className="text-sm font-medium text-slate-200">
                Modules in your navigation
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Show or hide modules and reorder the ones that are shown.
                Settings always stays.
              </p>
              <ul className="mt-3 space-y-1.5">
                {moduleOrder.map((id) => {
                  const meta = MODULE_META[id];
                  const shownIndex = shownModuleIds.indexOf(id);
                  const isShown = shownIndex >= 0;
                  const isSettings = id === "settings";
                  return (
                    <li
                      key={id}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/40 px-2.5 py-2"
                    >
                      <span
                        aria-hidden="true"
                        className="text-slate-500 [&_svg]:h-4 [&_svg]:w-4"
                      >
                        {meta.icon}
                      </span>
                      <span
                        className={`min-w-0 flex-1 truncate text-sm ${
                          isShown ? "text-slate-200" : "text-slate-500"
                        }`}
                      >
                        {meta.label}
                      </span>
                      {isShown && (
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => moveModule(id, -1)}
                            disabled={shownIndex === 0}
                            aria-label={`Move ${meta.label} up`}
                            className="rounded-md border border-white/15 p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m18 15-6-6-6 6" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveModule(id, 1)}
                            disabled={shownIndex === shownModuleIds.length - 1}
                            aria-label={`Move ${meta.label} down`}
                            className="rounded-md border border-white/15 p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-3.5 w-3.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          </button>
                        </span>
                      )}
                      <label
                        className={`flex items-center gap-1.5 text-[11px] ${
                          isSettings
                            ? "cursor-not-allowed text-slate-600"
                            : "cursor-pointer text-slate-400"
                        }`}
                        title={
                          isSettings
                            ? "Settings must stay in the navigation"
                            : undefined
                        }
                      >
                        <input
                          type="checkbox"
                          checked={isShown}
                          disabled={isSettings}
                          onChange={(event) =>
                            setModuleVisible(id, event.target.checked)
                          }
                          aria-label={`Show ${meta.label} in the navigation`}
                          className="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        {isShown ? "Shown" : "Hidden"}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Section>

          {/* --------------------------------------------------- Data */}
          <Section
            title="Data"
            description="AeroTask stores everything in this browser. Keep your own backups."
          >
            <Row
              label="Export local data"
              hint="Download tasks, focus sessions, goals, plans, and settings as one JSON file."
            >
              <button
                type="button"
                onClick={() => void handleExport()}
                className={buttonClass}
              >
                Export
              </button>
            </Row>

            <Row
              label="Import local data"
              hint="Replace current data with a previously exported AeroTask file. The file is validated first."
            >
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={ghostButtonClass}
              >
                Choose file…
              </button>
            </Row>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => void handleFileSelected(event)}
            />

            {pendingImport && (
              <div className="rounded-lg border border-sky-400/40 bg-sky-500/10 p-3">
                <p className="text-xs text-sky-100">
                  Validated file:{" "}
                  <strong>{pendingImport.tasks.length}</strong> task
                  {pendingImport.tasks.length === 1 ? "" : "s"},{" "}
                  <strong>{pendingImport.sessions.length}</strong> focus session
                  {pendingImport.sessions.length === 1 ? "" : "s"},{" "}
                  <strong>{pendingImport.goals.length}</strong> goal
                  {pendingImport.goals.length === 1 ? "" : "s"},{" "}
                  <strong>{pendingImport.plans.length}</strong> plan
                  {pendingImport.plans.length === 1 ? "" : "s"}, plus saved
                  settings. Importing replaces everything currently stored.
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void confirmImport()}
                    className={buttonClass}
                  >
                    Import &amp; replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingImport(null)}
                    className={ghostButtonClass}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-white/10 pt-4">
              <Row
                label="Clear local data"
                hint="Permanently delete all tasks, focus sessions, goals, and settings from this browser."
              >
                <button
                  type="button"
                  onClick={() => {
                    setStatus(null);
                    setDataError(null);
                    setConfirmClear(true);
                  }}
                  className={dangerButtonClass}
                >
                  Clear data…
                </button>
              </Row>

              {confirmClear && (
                <div className="mt-3 rounded-lg border border-rose-400/40 bg-rose-950/60 p-3">
                  <p className="text-xs text-rose-100">
                    Delete <strong>all</strong> tasks, focus sessions, goals,
                    plans, and settings from this browser? This cannot be
                    undone.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleClear()}
                      className={dangerButtonClass}
                    >
                      Delete everything
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className={ghostButtonClass}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </Section>
        </div>
      </main>
    </div>
  );
}
