/**
 * Shared domain types for AeroTask.
 * Kept UI-agnostic so the database and components can both import them.
 */

/**
 * A scheduled slice of a day, stored as a local calendar date plus 24h
 * "HH:mm" strings: { date: "2026-10-04", start: "10:00", end: "11:00" }.
 */
export interface TimeBlock {
  /** Local calendar date the block belongs to, "YYYY-MM-DD". */
  date: string;
  start: string;
  end: string;
}

export interface Task {
  /** UUID v4 */
  id: string;
  title: string;
  completed: boolean;
  /** Optional detail fields — never required, always persisted when set. */
  description: string | null;
  notes: string | null;
  location: string | null;
  /** People involved, stored as a comma-separated string. */
  people: string | null;
  /** Optional related goal, referenced by id (kept in sync with the goal). */
  goalId: string | null;
  /** One optional time block per task, or null. */
  timeBlock: TimeBlock | null;
  /** Completed focus sessions logged against this task (persists). */
  pomodoroCount: number;
  /** ISO timestamp; used for newest-first ordering. */
  createdAt: string;
}

/**
 * What a form submits when creating or editing a task. Detail fields and
 * the time block are optional; an empty/absent time block means the task is
 * unscheduled (it then lives only in the Task List).
 */
export interface TaskDraft {
  title: string;
  completed?: boolean;
  description?: string | null;
  notes?: string | null;
  location?: string | null;
  people?: string | null;
  goalId?: string | null;
  timeBlock?: TimeBlock | null;
}

/**
 * The task dialog's current request, held in workspace context so any view
 * (task list, daily timeline, weekly timetable) can open the same editor.
 * `task === null` means create mode.
 */
export interface TaskDialogState {
  task: Task | null;
  /** Pre-filled schedule for calendar-created tasks. */
  prefill: TimeBlock | null;
}

export type PomodoroMode = "focus" | "break";
export type PomodoroStatus = "idle" | "running" | "paused";

/**
 * In-memory timer state. The active task association lives in the workspace
 * context (`activeTaskId`) so it is not duplicated here.
 * `endsAt` is an epoch-ms deadline so the countdown stays correct even when
 * React rendering or the browser tab is throttled.
 */
export interface PomodoroState {
  mode: PomodoroMode;
  status: PomodoroStatus;
  /** Whole seconds left in the current session. */
  secondsLeft: number;
  /** Epoch ms when the running session ends; null unless running. */
  endsAt: number | null;
  /**
   * Task captured when the current focus run first started. The completed
   * session is credited to it even if the user selects another task
   * mid-session. Undefined until a focus run starts, and cleared on reset
   * and after the session is recorded.
   */
  focusTaskId?: string | null;
  /**
   * Length in seconds of the session this timer is currently showing.
   * Needed for the progress ring because the effective session length can
   * differ from the default (the active-task duration prepares a schedule's
   * duration; long breaks are longer than short ones).
   */
  sessionTotal: number;
  /** True when the current (or next) break is the long one of the cycle. */
  longBreak: boolean;
}

export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;

/**
 * A completed focus session — the source of truth for all statistics.
 * One row is written to IndexedDB each time a focus timer finishes.
 */
export interface FocusSession {
  /** UUID v4 */
  id: string;
  /** Task the session was linked to when it completed (null = unassigned). */
  taskId: string | null;
  /** Session length in seconds, as configured when it completed. */
  duration: number;
  /** ISO timestamp of completion. */
  completedAt: string;
  /** Local calendar date of completion, "YYYY-MM-DD". */
  date: string;
}

/**
 * Timestamp-based stopwatch. Elapsed time is always derived from
 * `accumulatedMs` + (now − startedAt), never from tick counts, so throttled
 * rendering cannot skew it. Not persisted (session-only by design).
 */
export interface StopwatchState {
  running: boolean;
  /** Milliseconds already banked from finished run segments. */
  accumulatedMs: number;
  /** Epoch ms when the current segment started; null unless running. */
  startedAt: number | null;
}

/** ------------------------------------------------------- app settings ---
 *
 * Every user preference in one record, persisted as a single IndexedDB row
 * (separate from task records). Nothing here ever stores task data.
 */

/** How the clock and time labels are rendered. Storage always stays 24h. */
export type ClockFormat = "12h" | "24h";

/** First day of the week in the weekly view. */
export type WeekStartsOn = "monday" | "sunday";

/** Visual grid granularity of the daily timeline (never task precision). */
export type TimelineInterval = 15 | 30 | 60;

/** Row height of the daily timeline. */
export type TimelineDensity = "comfortable" | "compact";

/** Which calendar view opens by default. */
export type DefaultCalendarView = "day" | "week";

/** Desktop placement of the main module navigation. Mobile always uses
 * the bottom bar — the setting only picks between top bar and left
 * sidebar for larger screens. */
export type NavPosition = "top" | "sidebar";

/** Stable ids of the navigable modules, in their default order. */
export const MODULE_IDS = [
  "task",
  "calendar",
  "focus",
  "goals",
  "plans",
  "settings",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];

/** Default durations offered when creating a new scheduled task. */
export const DEFAULT_TASK_DURATIONS = [15, 30, 45, 60] as const;
/** Grid intervals offered for the daily timeline. */
export const TIMELINE_INTERVALS = [15, 30, 60] as const;

/** All local user preferences (see section headers on the Settings page). */
export interface AppSettings {
  /* Focus / Pomodoro */
  /** Default focus session length in minutes (1–180). */
  focusMinutes: number;
  /** Short break length in minutes (1–60). */
  breakMinutes: number;
  /** Long break length in minutes (1–120). */
  longBreakMinutes: number;
  /** Focus sessions before a long break is offered (2–12). */
  pomodorosBeforeLongBreak: number;
  /**
   * Use the Active Task's scheduled start–end duration when it becomes the
   * Active Task (default ON). When off, activation keeps the default
   * focus duration.
   */
  useActiveTaskDuration: boolean;
  /** Play a soft chime when a session finishes. */
  soundEnabled: boolean;
  /** Start the break automatically when a focus session finishes. */
  autoStartBreak: boolean;
  /** Start the next focus automatically when a break finishes. */
  autoStartFocus: boolean;

  /* Calendar */
  defaultCalendarView: DefaultCalendarView;
  weekStartsOn: WeekStartsOn;
  /** Length prefilled for newly created scheduled tasks. */
  defaultTaskDuration: number;
  /** Visual grid interval of the daily timeline. */
  timelineInterval: TimelineInterval;

  /* Tasks */
  /** Ask before deleting a task. */
  confirmDelete: boolean;
  /** Show the completed-tasks section in the task list. */
  showCompleted: boolean;

  /* Appearance */
  theme: SkyTheme;
  clockFormat: ClockFormat;
  timelineDensity: TimelineDensity;

  /* Navigation */
  /** Desktop nav placement (top bar vs. left sidebar). */
  navPosition: NavPosition;
  /**
   * Ordered ids of the modules shown in the navigation. Hidden modules
   * are simply absent; "settings" is always present (never hidable).
   */
  navModules: ModuleId[];
}

/** The single settings row stored in IndexedDB. */
export interface SettingsRecord extends AppSettings {
  /** Fixed primary key — there is exactly one settings record. */
  id: string;
}

/** ------------------------------------------------------------- goals ---
 *
 * A user-defined goal. Progress is derived from the completion state of
 * its related tasks — never invented.
 */
export interface Goal {
  /** UUID v4 */
  id: string;
  title: string;
  description: string | null;
  /** Target date "YYYY-MM-DD", or null when open-ended. */
  targetDate: string | null;
  /** Ids of tasks that contribute toward this goal. */
  relatedTaskIds: string[];
  /** Manually marked complete by the user. */
  completed: boolean;
  /** ISO timestamp; used for newest-first ordering. */
  createdAt: string;
}

/** What the goal editor submits. */
export interface GoalDraft {
  title: string;
  description?: string | null;
  targetDate?: string | null;
  relatedTaskIds: string[];
  /**
   * Plans the user linked to this goal in the editor. Plans are the
   * stored source of truth (`plan.goalId`); the context reconciles the
   * difference in the same transaction, so there is one copy of the link.
   */
  relatedPlanIds?: string[];
}

/** ------------------------------------------------------------- plans ---
 *
 * Reusable planning structures (templates). Applying a plan or copying a
 * week CREATES REAL task records — plans never shadow the task system.
 */

/** One scheduled task inside a plan/template. */
export interface PlanItem {
  /** Day offset from the plan's week start (0–6). */
  day: number;
  /** "HH:mm" start and end times. */
  start: string;
  end: string;
  title: string;
  description: string | null;
  location: string | null;
  people: string | null;
}

/** A user-defined, reusable plan (e.g. a weekly plan). */
export interface Plan {
  /** UUID v4 */
  id: string;
  title: string;
  description: string | null;
  notes: string | null;
  /** Optional related goal, referenced by id (never copied). */
  goalId: string | null;
  items: PlanItem[];
  /** Saved as the user's Default Weekly Plan (applied on demand only). */
  defaultWeekly: boolean;
  /** How many times this plan has really created tasks. */
  appliedCount: number;
  /** Week starts ("YYYY-MM-DD") this plan was really applied to. */
  appliedWeeks: string[];
  /** ISO timestamp; used for newest-first ordering. */
  createdAt: string;
}

/** What the plan editor submits. */
export interface PlanDraft {
  title: string;
  description?: string | null;
  notes?: string | null;
  goalId?: string | null;
  items: PlanItem[];
  defaultWeekly?: boolean;
}

/**
 * Predefined appearance themes. "auto" follows the time of day (the app's
 * original behaviour); the rest pin a fixed sky. Stored in localStorage.
 */
export type SkyTheme = "auto" | "sky" | "sunrise" | "sunset" | "night";

export const SKY_THEMES: readonly SkyTheme[] = [
  "auto",
  "sky",
  "sunrise",
  "sunset",
  "night",
];

/**
 * Factory defaults for every setting. Also the fallback for any field that
 * is missing or invalid in a stored/imported record, so one bad value can
 * never break the app.
 */
export const DEFAULT_APP_SETTINGS: AppSettings = {
  focusMinutes: FOCUS_SECONDS / 60,
  breakMinutes: BREAK_SECONDS / 60,
  longBreakMinutes: 15,
  pomodorosBeforeLongBreak: 4,
  useActiveTaskDuration: true,
  soundEnabled: true,
  autoStartBreak: false,
  autoStartFocus: false,
  defaultCalendarView: "day",
  weekStartsOn: "monday",
  defaultTaskDuration: 30,
  timelineInterval: 30,
  confirmDelete: true,
  showCompleted: true,
  theme: "auto",
  clockFormat: "24h",
  timelineDensity: "comfortable",
  navPosition: "top",
  navModules: [...MODULE_IDS],
};
