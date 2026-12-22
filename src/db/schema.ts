import Dexie, { type Table } from "dexie";
import type {
  FocusSession,
  Goal,
  Plan,
  SettingsRecord,
  Task,
  TaskDraft,
} from "@/types";
import { todayISO } from "@/lib/time";

/**
 * Local-first database. Everything lives in the browser via IndexedDB;
 * there is no server component anywhere in this app.
 */
export class SkylineDatabase extends Dexie {
  tasks!: Table<Task, string>;
  /** Completed focus sessions — append-only log powering the statistics. */
  sessions!: Table<FocusSession, string>;
  /** Single row of user preferences, kept separate from task records. */
  settings!: Table<SettingsRecord, string>;
  /** User-defined goals; progress derives from related task records. */
  goals!: Table<Goal, string>;
  /** Reusable planning templates; applying them creates task records. */
  plans!: Table<Plan, string>;

  constructor() {
    super("ProductivityWorkspace");

    this.version(1).stores({
      // `id` is the primary key (UUID). `createdAt` powers newest-first
      // ordering; `completed` lets us split active/done lists efficiently.
      tasks: "id, createdAt, completed",
    });

    // v2: time blocks gained a `date` so blocks can live on future days.
    // Existing blocks are assigned to the day they were created (today).
    this.version(2)
      .stores({
        tasks: "id, createdAt, completed",
      })
      .upgrade(async (tx) => {
        const date = todayISO();
        await tx
          .table("tasks")
          .toCollection()
          .modify((task) => {
            if (task.timeBlock && !task.timeBlock.date) {
              task.timeBlock.date = date;
            }
          });
      });

    // v3: completed focus sessions are recorded for statistics.
    this.version(3).stores({
      tasks: "id, createdAt, completed",
      sessions: "id, date, completedAt, taskId",
    });

    // v4: optional detail fields on tasks (description/notes/location/people).
    // IndexedDB stores whole records, so no index changes are needed — the
    // upgrade only backfills the new keys on pre-existing rows. No data is
    // dropped or rewritten beyond adding defaults.
    this.version(4)
      .stores({
        tasks: "id, createdAt, completed",
        sessions: "id, date, completedAt, taskId",
      })
      .upgrade(async (tx) => {
        await tx
          .table("tasks")
          .toCollection()
          .modify((task) => {
            if (task.description === undefined) task.description = null;
            if (task.notes === undefined) task.notes = null;
            if (task.location === undefined) task.location = null;
            if (task.people === undefined) task.people = null;
          });
      });

    // v5: one settings row for all user preferences (focus lengths, theme,
    // clock format, calendar behaviour…). Purely additive — no task or
    // session data is touched. The row itself is seeded at runtime from
    // defaults plus any legacy localStorage preferences.
    this.version(5).stores({
      tasks: "id, createdAt, completed",
      sessions: "id, date, completedAt, taskId",
      settings: "id",
    });

    // v6: goals. Purely additive — tasks, sessions, and settings are
    // untouched. Related tasks are referenced by id, never copied.
    this.version(6).stores({
      tasks: "id, createdAt, completed",
      sessions: "id, date, completedAt, taskId",
      settings: "id",
      goals: "id, createdAt, targetDate, completed",
    });

    // v7: reusable plans/templates. Purely additive — applying or copying
    // a plan only ever CREATES new task records; nothing is overwritten.
    this.version(7).stores({
      tasks: "id, createdAt, completed",
      sessions: "id, date, completedAt, taskId",
      settings: "id",
      goals: "id, createdAt, targetDate, completed",
      plans: "id, createdAt, goalId",
    });

    // v8: tasks gain an optional related goal; plans gain a default flag
    // and an apply counter (real task creation count). IndexedDB
    // stores whole records and no indexes change — the upgrade only
    // backfills the new keys on pre-existing rows.
    this.version(8)
      .stores({
        tasks: "id, createdAt, completed",
        sessions: "id, date, completedAt, taskId",
        settings: "id",
        goals: "id, createdAt, targetDate, completed",
        plans: "id, createdAt, goalId",
      })
      .upgrade(async (tx) => {
        await tx
          .table("tasks")
          .toCollection()
          .modify((task) => {
            if (task.goalId === undefined) task.goalId = null;
          });
        await tx
          .table("plans")
          .toCollection()
          .modify((plan) => {
            if (plan.defaultWeekly === undefined) plan.defaultWeekly = false;
            if (plan.appliedCount === undefined) plan.appliedCount = 0;
          });
      });

    // v9: plans remember which weeks they were applied to, so a second
    // apply to the same week can be warned about exactly. No index change.
    this.version(9)
      .stores({
        tasks: "id, createdAt, completed",
        sessions: "id, date, completedAt, taskId",
        settings: "id",
        goals: "id, createdAt, targetDate, completed",
        plans: "id, createdAt, goalId",
      })
      .upgrade(async (tx) => {
        await tx
          .table("plans")
          .toCollection()
          .modify((plan) => {
            if (!Array.isArray(plan.appliedWeeks)) plan.appliedWeeks = [];
          });
      });
  }
}

export const db = new SkylineDatabase();

/** Factory: build a full Task record from a validated form draft. */
export function newTask(draft: TaskDraft): Task {
  return {
    id: crypto.randomUUID(),
    title: draft.title.trim(),
    completed: draft.completed ?? false,
    description: draft.description?.trim() || null,
    notes: draft.notes?.trim() || null,
    location: draft.location?.trim() || null,
    people: draft.people?.trim() || null,
    goalId: draft.goalId || null,
    timeBlock: draft.timeBlock ?? null,
    pomodoroCount: 0,
    createdAt: new Date().toISOString(),
  };
}
