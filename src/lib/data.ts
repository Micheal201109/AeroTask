/**
 * Local data export / import helpers.
 *
 * Export produces one self-describing JSON file; import validates every
 * record BEFORE anything is written, so a bad file can never corrupt the
 * database. The actual writes happen in WorkspaceContext (the only module
 * that talks to Dexie).
 */

import type { AppSettings, FocusSession, Goal, Plan, PlanItem, Task } from "@/types";
import { parseISODate, parseTime, validateTimeBlock } from "@/lib/time";
import { normalizeSettings } from "@/lib/settings";

export const EXPORT_KIND = "aerotask-export";
export const EXPORT_VERSION = 1;

export interface ExportFile {
  app: "AeroTask";
  kind: typeof EXPORT_KIND;
  version: number;
  exportedAt: string;
  tasks: Task[];
  sessions: FocusSession[];
  goals: Goal[];
  plans: Plan[];
  settings: AppSettings;
}

/** Everything importData() needs to replace the database contents. */
export interface ImportPayload {
  tasks: Task[];
  sessions: FocusSession[];
  goals: Goal[];
  plans: Plan[];
  settings: AppSettings;
}

export type ParseResult =
  | { ok: true; payload: ImportPayload }
  | { ok: false; error: string };

export function buildExportFile(
  tasks: Task[],
  sessions: FocusSession[],
  goals: Goal[],
  plans: Plan[],
  settings: AppSettings,
): ExportFile {
  return {
    app: "AeroTask",
    kind: EXPORT_KIND,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    tasks,
    sessions,
    goals,
    plans,
    settings,
  };
}

/** Trigger a browser download of `payload` as pretty-printed JSON. */
export function downloadJson(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function fail(error: string): ParseResult {
  return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown, index: number, field: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`Task ${index}: "${field}" must be text.`);
  }
  return value;
}

function parseTask(raw: unknown, index: number): Task {
  if (!isRecord(raw)) throw new Error(`Task ${index} is not an object.`);
  const { id, title, completed, goalId, timeBlock, pomodoroCount, createdAt } = raw;

  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`Task ${index} is missing a valid id.`);
  }
  if (goalId !== undefined && goalId !== null && typeof goalId !== "string") {
    throw new Error(`Task ${index}: goal reference is invalid.`);
  }
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new Error(`Task ${index} is missing a title.`);
  }
  if (typeof completed !== "boolean") {
    throw new Error(`Task "${title}": completion status must be true or false.`);
  }

  let block: Task["timeBlock"] = null;
  if (timeBlock !== null && timeBlock !== undefined) {
    if (!isRecord(timeBlock)) {
      throw new Error(`Task "${title}": scheduled time is malformed.`);
    }
    const { date, start, end } = timeBlock;
    if (
      typeof date !== "string" ||
      typeof start !== "string" ||
      typeof end !== "string"
    ) {
      throw new Error(`Task "${title}": scheduled date/times are malformed.`);
    }
    const problem = validateTimeBlock(date, start, end);
    if (problem) {
      throw new Error(`Task "${title}": ${problem}`);
    }
    block = { date, start, end };
  }

  const count =
    pomodoroCount === undefined
      ? 0
      : typeof pomodoroCount === "number" &&
          Number.isInteger(pomodoroCount) &&
          pomodoroCount >= 0
        ? pomodoroCount
        : (() => {
            throw new Error(`Task "${title}": pomodoro count is invalid.`);
          })();

  if (createdAt !== undefined && typeof createdAt !== "string") {
    throw new Error(`Task "${title}": creation date is invalid.`);
  }

  return {
    id,
    title: title.trim(),
    completed,
    description: optionalString(raw.description, index, "description"),
    notes: optionalString(raw.notes, index, "notes"),
    location: optionalString(raw.location, index, "location"),
    people: optionalString(raw.people, index, "people"),
    goalId: typeof goalId === "string" && goalId.length > 0 ? goalId : null,
    timeBlock: block,
    pomodoroCount: count,
    createdAt: typeof createdAt === "string" ? createdAt : new Date().toISOString(),
  };
}

function parseSession(raw: unknown, index: number): FocusSession {
  if (!isRecord(raw)) throw new Error(`Session ${index} is not an object.`);
  const { id, taskId, duration, completedAt, date } = raw;
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`Session ${index} is missing a valid id.`);
  }
  if (taskId !== null && typeof taskId !== "string") {
    throw new Error(`Session ${index}: task reference is invalid.`);
  }
  if (
    typeof duration !== "number" ||
    !Number.isFinite(duration) ||
    duration < 0
  ) {
    throw new Error(`Session ${index}: duration is invalid.`);
  }
  if (typeof completedAt !== "string" || typeof date !== "string") {
    throw new Error(`Session ${index}: timestamps are invalid.`);
  }
  return { id, taskId, duration, completedAt, date };
}

function parseGoal(raw: unknown, index: number): Goal {
  if (!isRecord(raw)) throw new Error(`Goal ${index} is not an object.`);
  const { id, title, description, targetDate, relatedTaskIds, completed, createdAt } = raw;
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`Goal ${index} is missing a valid id.`);
  }
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new Error(`Goal ${index} is missing a title.`);
  }
  if (
    targetDate !== null &&
    targetDate !== undefined &&
    (typeof targetDate !== "string" || parseISODate(targetDate) === null)
  ) {
    throw new Error(`Goal "${title}": target date is invalid.`);
  }
  if (
    relatedTaskIds !== undefined &&
    (!Array.isArray(relatedTaskIds) ||
      relatedTaskIds.some((value) => typeof value !== "string"))
  ) {
    throw new Error(`Goal "${title}": related tasks are malformed.`);
  }
  if (completed !== undefined && typeof completed !== "boolean") {
    throw new Error(`Goal "${title}": completion status is invalid.`);
  }
  if (description !== undefined && description !== null && typeof description !== "string") {
    throw new Error(`Goal "${title}": description is malformed.`);
  }
  if (createdAt !== undefined && typeof createdAt !== "string") {
    throw new Error(`Goal "${title}": creation date is invalid.`);
  }
  return {
    id,
    title: title.trim(),
    description: description ? String(description) : null,
    targetDate: (targetDate as string | null | undefined) ?? null,
    relatedTaskIds: Array.isArray(relatedTaskIds)
      ? (relatedTaskIds as string[])
      : [],
    completed: completed === true,
    createdAt: typeof createdAt === "string" ? createdAt : new Date().toISOString(),
  };
}

function parsePlanItem(
  raw: unknown,
  planTitle: string,
  index: number,
): PlanItem {
  if (!isRecord(raw)) {
    throw new Error(`Plan "${planTitle}": task ${index + 1} is malformed.`);
  }
  const { day, start, end, title, description, location, people } = raw;
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new Error(`Plan "${planTitle}": task ${index + 1} needs a title.`);
  }
  if (
    typeof day !== "number" ||
    !Number.isInteger(day) ||
    day < 0 ||
    day > 6
  ) {
    throw new Error(`Plan "${planTitle}": "${title}" has an invalid day.`);
  }
  if (typeof start !== "string" || typeof end !== "string") {
    throw new Error(`Plan "${planTitle}": "${title}" has invalid times.`);
  }
  const startMin = parseTime(start);
  const endMin = parseTime(end);
  if (startMin === null || endMin === null || endMin <= startMin) {
    throw new Error(`Plan "${planTitle}": "${title}" has invalid times.`);
  }
  const optional = (value: unknown): string | null =>
    typeof value === "string" && value.length > 0 ? value : null;
  return {
    day,
    start,
    end,
    title: title.trim(),
    description: optional(description),
    location: optional(location),
    people: optional(people),
  };
}

function parsePlan(raw: unknown, index: number): Plan {
  if (!isRecord(raw)) throw new Error(`Plan ${index} is not an object.`);
  const { id, title, description, notes, goalId, items, createdAt, defaultWeekly, appliedCount, appliedWeeks } = raw;
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`Plan ${index} is missing a valid id.`);
  }
  if (typeof title !== "string" || title.trim().length === 0) {
    throw new Error(`Plan ${index} is missing a title.`);
  }
  if (goalId !== null && goalId !== undefined && typeof goalId !== "string") {
    throw new Error(`Plan "${title}": goal reference is invalid.`);
  }
  if (!Array.isArray(items)) {
    throw new Error(`Plan "${title}": its task list is malformed.`);
  }
  const optional = (value: unknown): string | null =>
    typeof value === "string" && value.length > 0 ? value : null;
  return {
    id,
    title: title.trim(),
    description: optional(description),
    notes: optional(notes),
    goalId: goalId ?? null,
    items: items.map((item, itemIndex) =>
      parsePlanItem(item, title.trim(), itemIndex),
    ),
    defaultWeekly: defaultWeekly === true,
    appliedCount:
      typeof appliedCount === "number" &&
      Number.isInteger(appliedCount) &&
      appliedCount >= 0
        ? appliedCount
        : 0,
    appliedWeeks: Array.isArray(appliedWeeks)
      ? [
          ...new Set(
            appliedWeeks.filter(
              (week): week is string =>
                typeof week === "string" && parseISODate(week) !== null,
            ),
          ),
        ]
      : [],
    createdAt:
      typeof createdAt === "string" ? createdAt : new Date().toISOString(),
  };
}

/**
 * Parse and fully validate an exported AeroTask file.
 * Nothing is written to the database until the caller applies the payload.
 */
export function parseExportFile(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("That file is not valid JSON.");
  }
  if (!isRecord(data)) return fail("That file is not an AeroTask export.");

  if (data.kind !== undefined && data.kind !== EXPORT_KIND) {
    return fail("That file is not an AeroTask export.");
  }
  if (!Array.isArray(data.tasks)) {
    return fail("That file has no task list.");
  }
  if (data.sessions !== undefined && !Array.isArray(data.sessions)) {
    return fail("That file's focus history is malformed.");
  }
  if (data.goals !== undefined && !Array.isArray(data.goals)) {
    return fail("That file's goals are malformed.");
  }
  if (data.plans !== undefined && !Array.isArray(data.plans)) {
    return fail("That file's plans are malformed.");
  }

  let tasks: Task[];
  try {
    tasks = data.tasks.map((raw, index) => parseTask(raw, index));
  } catch (err) {
    return fail(err instanceof Error ? err.message : "A task is malformed.");
  }

  let sessions: FocusSession[] = [];
  try {
    sessions = (data.sessions ?? []).map((raw, index) =>
      parseSession(raw, index),
    );
  } catch (err) {
    return fail(err instanceof Error ? err.message : "A session is malformed.");
  }

  let goals: Goal[] = [];
  try {
    goals = (data.goals ?? []).map((raw, index) => parseGoal(raw, index));
  } catch (err) {
    return fail(err instanceof Error ? err.message : "A goal is malformed.");
  }

  let plans: Plan[] = [];
  try {
    plans = (data.plans ?? []).map((raw, index) => parsePlan(raw, index));
  } catch (err) {
    return fail(err instanceof Error ? err.message : "A plan is malformed.");
  }

  // Settings are normalised (invalid fields fall back to defaults) so a
  // harmless preference mismatch can never block restoring real task data.
  const settings = normalizeSettings(
    isRecord(data.settings) ? (data.settings as Partial<AppSettings>) : undefined,
  );

  return { ok: true, payload: { tasks, sessions, goals, plans, settings } };
}
