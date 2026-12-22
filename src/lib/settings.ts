import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_TASK_DURATIONS,
  MODULE_IDS,
  SKY_THEMES,
  TIMELINE_INTERVALS,
  type AppSettings,
  type ModuleId,
  type SettingsRecord,
} from "@/types";

/** Fixed primary key of the single settings row in IndexedDB. */
export const APP_SETTINGS_ID = "app";

/** Whole number inside [min, max], otherwise the fallback. */
function int(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
    ? (value as number)
    : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function oneOf<T extends string | number>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

/**
 * Sanitise the stored module list: known ids only, no duplicates, and
 * "settings" always present — Settings can never be hidden permanently.
 */
function navModules(value: unknown): ModuleId[] {
  if (!Array.isArray(value)) return [...DEFAULT_APP_SETTINGS.navModules];
  const seen = new Set<string>();
  const list: ModuleId[] = [];
  for (const item of value) {
    if (
      typeof item === "string" &&
      (MODULE_IDS as readonly string[]).includes(item) &&
      !seen.has(item)
    ) {
      seen.add(item);
      list.push(item as ModuleId);
    }
  }
  if (!seen.has("settings")) list.push("settings");
  return list;
}

/**
 * Coerce any stored/imported object into a complete, valid AppSettings.
 * Unknown fields are ignored; invalid or missing fields fall back to the
 * default. This is the single gate that keeps bad data out of the app.
 */
export function normalizeSettings(raw: Partial<SettingsRecord> | null | undefined): AppSettings {
  const d = DEFAULT_APP_SETTINGS;
  return {
    focusMinutes: int(raw?.focusMinutes, 1, 180, d.focusMinutes),
    breakMinutes: int(raw?.breakMinutes, 1, 60, d.breakMinutes),
    longBreakMinutes: int(raw?.longBreakMinutes, 1, 120, d.longBreakMinutes),
    pomodorosBeforeLongBreak: int(raw?.pomodorosBeforeLongBreak, 2, 12, d.pomodorosBeforeLongBreak),
    // Note: pre-rename records stored `autoPomodoro` (default OFF). The
    // spec makes "Use Active Task's Scheduled Duration" default ON, so the
    // old key is intentionally not migrated.
    useActiveTaskDuration: bool(raw?.useActiveTaskDuration, d.useActiveTaskDuration),
    soundEnabled: bool(raw?.soundEnabled, d.soundEnabled),
    autoStartBreak: bool(raw?.autoStartBreak, d.autoStartBreak),
    autoStartFocus: bool(raw?.autoStartFocus, d.autoStartFocus),
    defaultCalendarView: oneOf(raw?.defaultCalendarView, ["day", "week"], d.defaultCalendarView),
    weekStartsOn: oneOf(raw?.weekStartsOn, ["monday", "sunday"], d.weekStartsOn),
    defaultTaskDuration: oneOf(raw?.defaultTaskDuration, DEFAULT_TASK_DURATIONS, d.defaultTaskDuration),
    timelineInterval: oneOf(raw?.timelineInterval, TIMELINE_INTERVALS, d.timelineInterval),
    confirmDelete: bool(raw?.confirmDelete, d.confirmDelete),
    showCompleted: bool(raw?.showCompleted, d.showCompleted),
    theme: oneOf(raw?.theme, SKY_THEMES, d.theme),
    clockFormat: oneOf(raw?.clockFormat, ["12h", "24h"], d.clockFormat),
    timelineDensity: oneOf(raw?.timelineDensity, ["comfortable", "compact"], d.timelineDensity),
    navPosition: oneOf(raw?.navPosition, ["top", "sidebar"], d.navPosition),
    navModules: navModules(raw?.navModules),
  };
}

/**
 * Validate a user-edited settings object before it is persisted.
 * Returns a human-readable message, or null when everything is in range.
 */
export function validateSettings(next: AppSettings): string | null {
  const whole = (n: number) => Number.isInteger(n);
  if (!whole(next.focusMinutes) || next.focusMinutes < 1 || next.focusMinutes > 180) {
    return "Focus must be a whole number between 1 and 180 minutes.";
  }
  if (!whole(next.breakMinutes) || next.breakMinutes < 1 || next.breakMinutes > 60) {
    return "Short break must be a whole number between 1 and 60 minutes.";
  }
  if (!whole(next.longBreakMinutes) || next.longBreakMinutes < 1 || next.longBreakMinutes > 120) {
    return "Long break must be a whole number between 1 and 120 minutes.";
  }
  if (
    !whole(next.pomodorosBeforeLongBreak) ||
    next.pomodorosBeforeLongBreak < 2 ||
    next.pomodorosBeforeLongBreak > 12
  ) {
    return "Pomodoros before a long break must be between 2 and 12.";
  }
  if (!DEFAULT_TASK_DURATIONS.includes(next.defaultTaskDuration as 15)) {
    return "Default task duration must be 15, 30, 45, or 60 minutes.";
  }
  if (!TIMELINE_INTERVALS.includes(next.timelineInterval as 15)) {
    return "Timeline interval must be 15, 30, or 60 minutes.";
  }
  if (!SKY_THEMES.includes(next.theme)) {
    return "Unknown theme.";
  }
  if (next.clockFormat !== "12h" && next.clockFormat !== "24h") {
    return "Time format must be 12-hour or 24-hour.";
  }
  if (next.defaultCalendarView !== "day" && next.defaultCalendarView !== "week") {
    return "Default calendar view must be Daily or Weekly.";
  }
  if (next.weekStartsOn !== "monday" && next.weekStartsOn !== "sunday") {
    return "Week must start on Monday or Sunday.";
  }
  if (next.timelineDensity !== "comfortable" && next.timelineDensity !== "compact") {
    return "Timeline density must be comfortable or compact.";
  }
  if (next.navPosition !== "top" && next.navPosition !== "sidebar") {
    return "Navigation position must be the top bar or the left sidebar.";
  }
  if (
    !Array.isArray(next.navModules) ||
    next.navModules.length === 0 ||
    !next.navModules.includes("settings")
  ) {
    return "Settings must stay in the navigation.";
  }
  return null;
}

/** Legacy (pre-Settings-page) localStorage keys, read once for migration. */
const LEGACY_POMODORO_KEY = "skyline.pomodoroSettings";
const LEGACY_THEME_KEY = "skyline.theme";

/**
 * Read preferences saved by earlier versions of AeroTask so upgrading does
 * not reset the user's chosen durations or theme. Returns only valid,
 * recognised values; everything else falls back to defaults.
 */
export function readLegacySettings(): Partial<AppSettings> {
  const legacy: Partial<AppSettings> = {};
  try {
    const raw = window.localStorage.getItem(LEGACY_POMODORO_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      const focus = int(parsed.focusMinutes, 1, 180, -1);
      const brk = int(parsed.breakMinutes, 1, 60, -1);
      if (focus !== -1) legacy.focusMinutes = focus;
      if (brk !== -1) legacy.breakMinutes = brk;
    }
  } catch (err) {
    console.warn("[aerotask] could not read legacy pomodoro settings:", err);
  }
  try {
    const raw = window.localStorage.getItem(LEGACY_THEME_KEY);
    if (raw !== null && SKY_THEMES.includes(raw as AppSettings["theme"])) {
      legacy.theme = raw as AppSettings["theme"];
    }
  } catch (err) {
    console.warn("[aerotask] could not read legacy theme:", err);
  }
  return legacy;
}
