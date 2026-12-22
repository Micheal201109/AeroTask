/** Small, dependency-free time helpers shared by the timeline and the timer. */

import type { ClockFormat, WeekStartsOn } from "@/types";

/** Timeline window: full 24 hours (00:00–24:00), in minutes since midnight. */
export const DAY_START_MIN = 0;
export const DAY_END_MIN = 24 * 60;

/**
 * How times are displayed. Storage and parsing are ALWAYS 24h "HH:mm" —
 * this only affects labels. Synchronised from app settings by the workspace
 * context; the default matches DEFAULT_APP_SETTINGS so server and first
 * client render agree.
 */
let clockFormat: ClockFormat = "24h";

export function setClockFormat(next: ClockFormat): void {
  clockFormat = next;
}

/** Parse a 24h "HH:mm" value into minutes since midnight, or null if invalid. */
export function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Format minutes since midnight as a 24h "HH:mm" value. */
export function toTimeValue(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Format minutes since midnight as a display label honouring the clock setting. */
export function formatTimeLabel(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  if (clockFormat === "24h") {
    return `${String(h24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Format a "HH:mm" value as a display label, or fall back to the raw value. */
export function formatTimeValue(value: string): string {
  const minutes = parseTime(value);
  return minutes === null ? value : formatTimeLabel(minutes);
}

/** Format seconds as MM:SS for the countdown display. */
export function formatClock(totalSeconds: number): string {
  const total = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Format a Date as a local "YYYY-MM-DD" string (never UTC-shifted). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Today's local date as "YYYY-MM-DD". */
export function todayISO(): string {
  return toISODate(new Date());
}

/** Parse "YYYY-MM-DD" as a local date; null for malformed/impossible dates. */
export function parseISODate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null; // e.g. 2026-02-31
  }
  return date;
}

/** Shift a "YYYY-MM-DD" string by a number of days. */
export function addDaysISO(value: string, days: number): string {
  const date = parseISODate(value);
  if (date === null) return todayISO();
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Human-readable date label, e.g. "Sun, 4 Oct". Built from fixed tables so
 * server and browser always render the same text (no locale mismatch).
 */
export function formatDateLabel(value: string): string {
  const date = parseISODate(value);
  if (date === null) return value;
  return `${WEEKDAY_SHORT[date.getDay()]}, ${date.getDate()} ${MONTH_SHORT[date.getMonth()]}`;
}

/** Day-of-week offsets for the week containing `value`, as "YYYY-MM-DD". */
export function startOfWeekISO(
  value: string,
  weekStartsOn: WeekStartsOn = "monday",
): string {
  const date = parseISODate(value);
  if (date === null) return todayISO();
  const daysSinceStart =
    weekStartsOn === "sunday" ? date.getDay() : (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceStart);
  return toISODate(date);
}

/**
 * Scheduled duration of a time block in whole minutes (end − start),
 * or null when the block is malformed. Pure arithmetic — no scheduling
 * logic, no AI.
 */
export function blockDurationMinutes(block: {
  start: string;
  end: string;
}): number | null {
  const start = parseTime(block.start);
  const end = parseTime(block.end);
  if (start === null || end === null || end <= start) return null;
  return end - start;
}

/**
 * Validate a time block before it touches IndexedDB.
 * parseTime() only yields values inside the same 24-hour day, so any
 * formatted "HH:mm" pair is in range — only ordering can fail.
 * Returns a human-readable error message, or null when the block is valid.
 */
export function validateTimeBlock(
  date: string,
  start: string,
  end: string,
): string | null {
  if (parseISODate(date) === null) {
    return "Choose a valid date.";
  }
  const startMin = parseTime(start);
  const endMin = parseTime(end);
  if (startMin === null || endMin === null) {
    return "Enter a valid start and end time.";
  }
  if (endMin <= startMin) {
    return "End time must be after start time.";
  }
  return null;
}
