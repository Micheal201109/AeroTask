"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, newTask } from "@/db/schema";
import {
  DEFAULT_APP_SETTINGS,
  FOCUS_SECONDS,
  type AppSettings,
  type FocusSession,
  type Goal,
  type GoalDraft,
  type Plan,
  type PlanDraft,
  type PomodoroMode,
  type PomodoroState,
  type SettingsRecord,
  type SkyTheme,
  type StopwatchState,
  type Task,
  type TaskDialogState,
  type TaskDraft,
} from "@/types";
import {
  addDaysISO,
  blockDurationMinutes,
  parseISODate,
  parseTime,
  setClockFormat,
  toISODate,
  validateTimeBlock,
} from "@/lib/time";
import {
  APP_SETTINGS_ID,
  normalizeSettings,
  readLegacySettings,
  validateSettings,
} from "@/lib/settings";
import { playChime } from "@/lib/sound";
import {
  buildExportFile,
  type ExportFile,
  type ImportPayload,
} from "@/lib/data";

interface WorkspaceContextValue {
  /** All tasks, newest first. `undefined` only until the first DB read lands. */
  tasks: Task[] | undefined;
  /** Completed focus sessions, oldest first (drives the statistics). */
  sessions: FocusSession[] | undefined;
  loading: boolean;
  /** User-facing database error, or null when healthy. */
  error: string | null;
  dismissError: () => void;

  activeTaskId: string | null;
  activeTask: Task | null;
  setActiveTask: (id: string | null) => void;

  /** Returns true when the task was saved. */
  addTask: (draft: TaskDraft) => Promise<boolean>;
  /** Full-form save used by the shared task dialog. True when saved. */
  updateTask: (id: string, draft: TaskDraft) => Promise<boolean>;
  toggleTask: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  /** Shared create/edit dialog — opened by any view, rendered once. */
  taskDialog: TaskDialogState | null;
  openTaskDialog: (state: TaskDialogState) => void;
  closeTaskDialog: () => void;

  /** All goals, newest first. */
  goals: Goal[] | undefined;
  /** Returns true when the goal was saved. */
  addGoal: (draft: GoalDraft) => Promise<boolean>;
  updateGoal: (id: string, draft: GoalDraft) => Promise<boolean>;
  toggleGoal: (id: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;

  /** Reusable plans (templates) — newest first. */
  plans: Plan[] | undefined;
  addPlan: (draft: PlanDraft) => Promise<boolean>;
  updatePlan: (id: string, draft: PlanDraft) => Promise<boolean>;
  deletePlan: (id: string) => Promise<void>;
  /** Deep copy with a new id — the copy is fully independent. */
  duplicatePlan: (id: string) => Promise<boolean>;
  /** Mark/unmark a plan as the single Default Weekly Plan. */
  toggleDefaultPlan: (id: string) => Promise<void>;
  /** Create real tasks from a plan for the week starting `weekStart`. */
  applyPlanToWeek: (planId: string, weekStart: string) => Promise<number | null>;
  /** Copy a week's scheduled tasks +7 days, fresh (never completed). */
  copyWeekToNext: (weekStart: string) => Promise<number | null>;

  /** Predefined sky theme (an alias of settings.theme). */
  theme: SkyTheme;
  setTheme: (theme: SkyTheme) => void;

  pomodoro: PomodoroState;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  /** Override the prepared session length (whole minutes) while idle. */
  setPreparedMinutes: (minutes: number) => void;

  /** All user preferences, persisted as one IndexedDB row. */
  settings: AppSettings;
  /** True once the settings row has been read (or seeded) from IndexedDB. */
  settingsLoaded: boolean;
  /** Validates + persists a partial settings update; error message or null. */
  updateSettings: (patch: Partial<AppSettings>) => string | null;

  stopwatch: StopwatchState;
  startStopwatch: () => void;
  pauseStopwatch: () => void;
  resetStopwatch: () => void;

  /** Local data management (Settings → Data). */
  exportData: () => Promise<ExportFile>;
  importData: (payload: ImportPayload) => Promise<boolean>;
  clearData: () => Promise<boolean>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

// ------------------------------------------------- pure timer helpers ---

/**
 * Prepared focus length when a task becomes the Active Task: when
 * "Use Active Task's Scheduled Duration" is on and the task has a valid
 * schedule, the duration comes straight from end − start (e.g.
 * 18:00–19:20 → 80 minutes). Otherwise (or for unscheduled tasks) the
 * user's default focus duration is used. Never writes anything — the
 * user's default focusMinutes setting is left untouched.
 */
function preparedFocusSeconds(task: Task | null, s: AppSettings): number {
  if (s.useActiveTaskDuration && task?.timeBlock) {
    const minutes = blockDurationMinutes(task.timeBlock);
    if (minutes !== null && minutes > 0) return minutes * 60;
  }
  return s.focusMinutes * 60;
}

/** True when the cycle has completed `pomodorosBeforeLongBreak` focus runs. */
function isLongBreakDue(count: number, s: AppSettings): boolean {
  return count > 0 && count % s.pomodorosBeforeLongBreak === 0;
}

function breakSeconds(s: AppSettings, long: boolean): number {
  return (long ? s.longBreakMinutes : s.breakMinutes) * 60;
}

/** Draft-level validation shared by addTask and updateTask. */
function validateDraft(draft: TaskDraft): string | null {
  if (draft.title.trim().length === 0) {
    return "A task needs a title.";
  }
  if (draft.timeBlock) {
    return validateTimeBlock(
      draft.timeBlock.date,
      draft.timeBlock.start,
      draft.timeBlock.end,
    );
  }
  return null;
}

/** Draft-level validation shared by addGoal and updateGoal. */
function validateGoalDraft(draft: GoalDraft): string | null {
  if (draft.title.trim().length === 0) {
    return "A goal needs a title.";
  }
  if (draft.targetDate && parseISODate(draft.targetDate) === null) {
    return "Choose a valid target date.";
  }
  return null;
}

/**
 * Keep a goal's relatedTaskIds in sync with task.goalId so both entry
 * points (task editor ↔ goal editor) always agree.
 */
async function linkGoal(goalId: string, taskId: string): Promise<void> {
  const goal = await db.goals.get(goalId);
  if (!goal) return;
  if (!goal.relatedTaskIds.includes(taskId)) {
    await db.goals.update(goalId, {
      relatedTaskIds: [...goal.relatedTaskIds, taskId],
    });
  }
}

/**
 * Make every goal's relatedTaskIds agree with a task's single stored goal
 * link. `keepGoalId` is the task's new goal (or null when the task now
 * belongs to no goal). Runs inside the caller's transaction.
 */
async function reconcileTaskGoal(
  taskId: string,
  keepGoalId: string | null,
): Promise<void> {
  const goals = await db.goals.toArray();
  for (const goal of goals) {
    const has = goal.relatedTaskIds.includes(taskId);
    const keep = goal.id === keepGoalId;
    if (keep && !has) {
      await db.goals.update(goal.id, {
        relatedTaskIds: [...goal.relatedTaskIds, taskId],
      });
    } else if (!keep && has) {
      await db.goals.update(goal.id, {
        relatedTaskIds: goal.relatedTaskIds.filter((id) => id !== taskId),
      });
    }
  }
}

/**
 * Detach tasks that still point at this goal but were unticked in the goal
 * editor. `task.goalId` is the stored link the progress card reads, so it
 * must be cleared as well as the id list. Runs inside the caller's
 * transaction.
 */
async function reconcileGoalTaskLinks(
  goalId: string,
  keepTaskIds: string[],
): Promise<void> {
  const keep = new Set(keepTaskIds);
  const tasks = await db.tasks.toArray();
  for (const task of tasks) {
    if (task.goalId === goalId && !keep.has(task.id)) {
      await db.tasks.update(task.id, { goalId: null });
    }
  }
}

/**
 * Reconcile which plans point at a goal. `plan.goalId` is the single
 * stored source of truth; the goal editor submits its checkbox list and
 * this applies only the difference, inside the caller's transaction.
 */
async function reconcilePlanLinks(
  goalId: string,
  keepPlanIds: string[],
): Promise<void> {
  const keep = new Set(keepPlanIds);
  const plans = await db.plans.toArray();
  for (const plan of plans) {
    if (keep.has(plan.id)) {
      if (plan.goalId !== goalId) {
        await db.plans.update(plan.id, { goalId });
      }
    } else if (plan.goalId === goalId) {
      await db.plans.update(plan.id, { goalId: null });
    }
  }
}

/** Draft-level validation shared by addPlan and updatePlan. */
function validatePlanDraft(draft: PlanDraft): string | null {
  if (draft.title.trim().length === 0) {
    return "A plan needs a title.";
  }
  for (const [index, item] of draft.items.entries()) {
    if (item.title.trim().length === 0) {
      return `Task ${index + 1} of the plan needs a title.`;
    }
    if (!Number.isInteger(item.day) || item.day < 0 || item.day > 6) {
      return `Task "${item.title.trim()}" has an invalid day.`;
    }
    const startMin = parseTime(item.start);
    const endMin = parseTime(item.end);
    if (startMin === null || endMin === null || endMin <= startMin) {
      return `Task "${item.title.trim()}" needs an end time after its start time.`;
    }
  }
  return null;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [error, setError] = useState<string | null>(null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);

  // Live query: IndexedDB is the single source of truth; every write below
  // automatically re-emits and the UI updates without manual state juggling.
  const tasks = useLiveQuery(
    async (): Promise<Task[]> => {
      try {
        return await db.tasks.orderBy("createdAt").reverse().toArray();
      } catch (err) {
        console.error("[aerotask] failed to read tasks from IndexedDB:", err);
        setError("Could not read tasks from local storage (IndexedDB).");
        return [];
      }
    },
    [],
  );

  const sessions = useLiveQuery(
    async (): Promise<FocusSession[]> => {
      try {
        return await db.sessions.orderBy("completedAt").toArray();
      } catch (err) {
        console.error("[aerotask] failed to read focus sessions:", err);
        setError("Could not read focus statistics from local storage.");
        return [];
      }
    },
    [],
  );

  const goals = useLiveQuery(
    async (): Promise<Goal[]> => {
      try {
        return await db.goals.orderBy("createdAt").reverse().toArray();
      } catch (err) {
        console.error("[aerotask] failed to read goals:", err);
        setError("Could not read goals from local storage.");
        return [];
      }
    },
    [],
  );

  const plans = useLiveQuery(
    async (): Promise<Plan[]> => {
      try {
        return await db.plans.orderBy("createdAt").reverse().toArray();
      } catch (err) {
        console.error("[aerotask] failed to read plans:", err);
        setError("Could not read plans from local storage.");
        return [];
      }
    },
    [],
  );

  // Fail loudly (not silently) if the browser has no IndexedDB at all.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("indexedDB" in window)) {
      setError(
        "This browser does not support IndexedDB, so tasks cannot be saved.",
      );
    }
  }, []);

  const dismissError = useCallback(() => setError(null), []);

  const run = useCallback(
    async (label: string, op: () => Promise<unknown>): Promise<boolean> => {
      try {
        await op();
        setError(null);
        return true;
      } catch (err) {
        console.error(`[aerotask] ${label} failed:`, err);
        setError(`${label} failed — the change was not saved.`);
        return false;
      }
    },
    [],
  );

  // ---------------------------------------------------------------- tasks

  const addTask = useCallback(
    async (draft: TaskDraft): Promise<boolean> => {
      const problem = validateDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      const record = newTask(draft);
      return run("Adding a task", async () => {
        await db.transaction("rw", db.tasks, db.goals, async () => {
          await db.tasks.add(record);
          if (record.goalId !== null) await linkGoal(record.goalId, record.id);
        });
      });
    },
    [run],
  );

  const updateTask = useCallback(
    async (id: string, draft: TaskDraft): Promise<boolean> => {
      const problem = validateDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      const trimmed = draft.title.trim();
      const nextGoalId = draft.goalId || null;
      return run("Saving the task", async () => {
        await db.transaction("rw", db.tasks, db.goals, async () => {
          const existing = await db.tasks.get(id);
          await db.tasks.update(id, {
            title: trimmed,
            ...(draft.completed === undefined
              ? {}
              : { completed: draft.completed }),
            description: draft.description?.trim() || null,
            notes: draft.notes?.trim() || null,
            location: draft.location?.trim() || null,
            people: draft.people?.trim() || null,
            goalId: nextGoalId,
            timeBlock: draft.timeBlock ?? null,
          });
          const prevGoalId = existing?.goalId ?? null;
          if (nextGoalId !== prevGoalId) {
            await reconcileTaskGoal(id, nextGoalId);
          }
        });
      });
    },
    [run],
  );

  const toggleTask = useCallback(
    async (id: string): Promise<void> => {
      await run("Updating a task", async () => {
        const task = await db.tasks.get(id);
        if (!task) throw new Error(`Task ${id} not found`);
        await db.tasks.update(id, { completed: !task.completed });
      });
    },
    [run],
  );

  const deleteTask = useCallback(
    async (id: string): Promise<void> => {
      const ok = await run("Deleting a task", () =>
        db.transaction("rw", db.tasks, db.goals, async () => {
          await db.tasks.delete(id);
          await reconcileTaskGoal(id, null);
        }),
      );
      if (ok) {
        setActiveTaskId((current) => (current === id ? null : current));
      }
    },
    [run],
  );

  // --------------------------------------------------------- task dialog

  // One shared create/edit dialog for every view (task list, daily,
  // weekly). Held here so any component can open it with a single call.
  const [taskDialog, setTaskDialog] = useState<TaskDialogState | null>(null);
  const openTaskDialog = useCallback((state: TaskDialogState) => {
    setTaskDialog(state);
  }, []);
  const closeTaskDialog = useCallback(() => setTaskDialog(null), []);

  // -------------------------------------------------------------- goals

  const addGoal = useCallback(
    async (draft: GoalDraft): Promise<boolean> => {
      const problem = validateGoalDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      const goal: Goal = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        description: draft.description?.trim() || null,
        targetDate: draft.targetDate || null,
        relatedTaskIds: [...new Set(draft.relatedTaskIds)],
        completed: false,
        createdAt: new Date().toISOString(),
      };
      return run("Adding the goal", () =>
        db.transaction("rw", db.goals, db.plans, async () => {
          await db.goals.add(goal);
          if (draft.relatedPlanIds !== undefined) {
            await reconcilePlanLinks(
              goal.id,
              [...new Set(draft.relatedPlanIds)],
            );
          }
        }),
      );
    },
    [run],
  );

  const updateGoal = useCallback(
    async (id: string, draft: GoalDraft): Promise<boolean> => {
      const problem = validateGoalDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      return run("Saving the goal", () =>
        db.transaction("rw", db.goals, db.plans, db.tasks, async () => {
          await db.goals.update(id, {
            title: draft.title.trim(),
            description: draft.description?.trim() || null,
            targetDate: draft.targetDate || null,
            relatedTaskIds: [...new Set(draft.relatedTaskIds)],
          });
          await reconcileGoalTaskLinks(id, draft.relatedTaskIds);
          if (draft.relatedPlanIds !== undefined) {
            await reconcilePlanLinks(id, [...new Set(draft.relatedPlanIds)]);
          }
        }),
      );
    },
    [run],
  );

  const toggleGoal = useCallback(
    async (id: string): Promise<void> => {
      await run("Updating the goal", async () => {
        const goal = await db.goals.get(id);
        if (!goal) throw new Error(`Goal ${id} not found`);
        await db.goals.update(id, { completed: !goal.completed });
      });
    },
    [run],
  );

  const deleteGoal = useCallback(
    async (id: string): Promise<void> => {
      await run("Deleting the goal", () =>
        db.transaction("rw", db.goals, db.plans, db.tasks, async () => {
          await db.goals.delete(id);
          // No dead links: plans and tasks that pointed at this goal are
          // detached inside the same transaction.
          const plans = await db.plans.toArray();
          for (const plan of plans) {
            if (plan.goalId === id) {
              await db.plans.update(plan.id, { goalId: null });
            }
          }
          const tasks = await db.tasks.toArray();
          for (const task of tasks) {
            if (task.goalId === id) {
              await db.tasks.update(task.id, { goalId: null });
            }
          }
        }),
      );
    },
    [run],
  );

  // -------------------------------------------------------------- plans

  const addPlan = useCallback(
    async (draft: PlanDraft): Promise<boolean> => {
      const problem = validatePlanDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      const plan: Plan = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        description: draft.description?.trim() || null,
        notes: draft.notes?.trim() || null,
        goalId: draft.goalId || null,
        items: draft.items.map((item) => ({ ...item, title: item.title.trim() })),
        defaultWeekly: draft.defaultWeekly ?? false,
        appliedCount: 0,
        appliedWeeks: [],
        createdAt: new Date().toISOString(),
      };
      return run("Adding the plan", () => db.plans.add(plan));
    },
    [run],
  );

  const updatePlan = useCallback(
    async (id: string, draft: PlanDraft): Promise<boolean> => {
      const problem = validatePlanDraft(draft);
      if (problem) {
        setError(problem);
        return false;
      }
      return run("Saving the plan", () =>
        db.plans.update(id, {
          title: draft.title.trim(),
          description: draft.description?.trim() || null,
          notes: draft.notes?.trim() || null,
          goalId: draft.goalId || null,
          items: draft.items.map((item) => ({
            ...item,
            title: item.title.trim(),
          })),
        }),
      );
    },
    [run],
  );

  const deletePlan = useCallback(
    async (id: string): Promise<void> => {
      await run("Deleting the plan", () => db.plans.delete(id));
    },
    [run],
  );

  /** Full deep copy with a fresh id — edits to the copy never touch the original. */
  const duplicatePlan = useCallback(
    async (id: string): Promise<boolean> => {
      return run("Duplicating the plan", async () => {
        const source = await db.plans.get(id);
        if (!source) throw new Error(`Plan ${id} not found`);
        await db.plans.add({
          ...source,
          id: crypto.randomUUID(),
          title: `${source.title} (copy)`,
          items: source.items.map((item) => ({ ...item })),
          // A copy starts fresh: never inherits the default flag or the
          // original's application history.
          defaultWeekly: false,
          appliedCount: 0,
          appliedWeeks: [],
          createdAt: new Date().toISOString(),
        });
      });
    },
    [run],
  );

  /** Exactly one plan can hold the Default Weekly Plan flag. */
  const toggleDefaultPlan = useCallback(
    async (id: string): Promise<void> => {
      await run("Updating the default plan", async () => {
        const target = await db.plans.get(id);
        if (!target) throw new Error(`Plan ${id} not found`);
        const turningOn = !target.defaultWeekly;
        await db.transaction("rw", db.plans, async () => {
          if (turningOn) {
            const all = await db.plans.toArray();
            for (const plan of all) {
              if (plan.defaultWeekly) {
                await db.plans.update(plan.id, { defaultWeekly: false });
              }
            }
          }
          await db.plans.update(id, { defaultWeekly: turningOn });
        });
      });
    },
    [run],
  );

  /**
   * Instantiate a plan's items as real tasks for a given week start.
   * Rejects an invalid date. Counts the apply only when at least one
   * task was really created, so an empty plan never bumps appliedCount.
   */
  const applyPlanToWeek = useCallback(
    async (planId: string, weekStart: string): Promise<number | null> => {
      if (parseISODate(weekStart) === null) {
        setError("Choose a valid week date before applying the plan.");
        return null;
      }
      try {
        const plan = await db.plans.get(planId);
        if (!plan) throw new Error(`Plan ${planId} not found`);
        const created = plan.items.map((item) =>
          newTask({
            title: item.title,
            description: item.description,
            location: item.location,
            people: item.people,
            // Tasks instantiated from a linked plan belong to its goal, so
            // plan work feeds goal progress automatically.
            goalId: plan.goalId,
            timeBlock: {
              date: addDaysISO(weekStart, item.day),
              start: item.start,
              end: item.end,
            },
          }),
        );
        await db.transaction("rw", db.tasks, db.plans, db.goals, async () => {
          // An empty plan creates nothing and is not counted as an apply.
          if (created.length === 0) return;
          await db.tasks.bulkAdd(created);
          await db.plans.update(planId, {
            appliedCount: (plan.appliedCount ?? 0) + 1,
            appliedWeeks: [
              ...new Set([...(plan.appliedWeeks ?? []), weekStart]),
            ],
          });
          // Mirror the new task ids onto the goal so both linkage entry
          // points (task.goalId ↔ goal.relatedTaskIds) stay in agreement.
          if (plan.goalId !== null) {
            const goal = await db.goals.get(plan.goalId);
            if (goal) {
              const merged = [
                ...new Set([
                  ...goal.relatedTaskIds,
                  ...created.map((task) => task.id),
                ]),
              ];
              await db.goals.update(plan.goalId, {
                relatedTaskIds: merged,
              });
            }
          }
        });
        setError(null);
        return created.length;
      } catch (err) {
        console.error("[aerotask] applying the plan failed:", err);
        setError("Applying the plan failed — no tasks were created.");
        return null;
      }
    },
    [],
  );

  /**
   * Copy This Week → Next Week: every task scheduled in [weekStart, +6]
   * is recreated at +7 days as a FRESH plan — completion and pomodoro
   * counts are reset, sessions are never copied, and each copy is an
   * independent record.
   */
  const copyWeekToNext = useCallback(
    async (weekStart: string): Promise<number | null> => {
      try {
        const weekEnd = addDaysISO(weekStart, 6);
        const all = await db.tasks.toArray();
        const copies: Task[] = [];
        for (const task of all) {
          const block = task.timeBlock;
          if (block === null) continue;
          if (block.date < weekStart || block.date > weekEnd) continue;
          copies.push({
            ...task,
            id: crypto.randomUUID(),
            completed: false,
            pomodoroCount: 0,
            timeBlock: { ...block, date: addDaysISO(block.date, 7) },
            createdAt: new Date().toISOString(),
          });
        }
        if (copies.length > 0) await db.tasks.bulkAdd(copies);
        setError(null);
        return copies.length;
      } catch (err) {
        console.error("[aerotask] copying the week failed:", err);
        setError("Copying the week failed — no tasks were created.");
        return null;
      }
    },
    [],
  );

  // ------------------------------------------------------------ pomodoro

  const [pomodoro, setPomodoro] = useState<PomodoroState>({
    mode: "focus",
    status: "idle",
    secondsLeft: FOCUS_SECONDS,
    endsAt: null,
    sessionTotal: FOCUS_SECONDS,
    longBreak: false,
  });

  // Refs give the interval callback fresh values without re-subscribing.
  const pomodoroRef = useRef(pomodoro);
  const activeTaskIdRef = useRef(activeTaskId);
  useEffect(() => {
    pomodoroRef.current = pomodoro;
  }, [pomodoro]);
  useEffect(() => {
    activeTaskIdRef.current = activeTaskId;
  }, [activeTaskId]);

  /** Cycle position: focus sessions completed since the last long break. */
  const focusRunCountRef = useRef(0);

  // ------------------------------------------------------------- derived

  const activeTask = useMemo(
    () => tasks?.find((task) => task.id === activeTaskId) ?? null,
    [tasks, activeTaskId],
  );

  const activeTaskRef = useRef<Task | null>(null);
  const tasksRef = useRef<Task[] | undefined>(undefined);
  useEffect(() => {
    activeTaskRef.current = activeTask;
  }, [activeTask]);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  /**
   * Re-prepare an idle timer from the current settings (Automatic
   * Pomodoro included). Running/paused sessions keep their inputs.
   */
  const adjustIdleTimer = useCallback(
    (prev: PomodoroState, s: AppSettings): PomodoroState => {
      if (prev.status !== "idle") return prev;
      if (prev.mode === "focus") {
        const total = preparedFocusSeconds(activeTaskRef.current, s);
        return {
          ...prev,
          secondsLeft: total,
          sessionTotal: total,
          longBreak: false,
        };
      }
      const long = isLongBreakDue(focusRunCountRef.current, s);
      const total = breakSeconds(s, long);
      return {
        ...prev,
        secondsLeft: total,
        sessionTotal: total,
        longBreak: long,
      };
    },
    [],
  );

  // ------------------------------------------------------------ settings

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const settingsRef = useRef(settings);

  /** Discriminated live query: distinguishes "loading", "missing", "broken". */
  type SettingsQuery =
    | { ok: true; record: SettingsRecord | null }
    | { ok: false };

  const settingsQuery = useLiveQuery(async (): Promise<SettingsQuery> => {
    try {
      const record = await db.settings.get(APP_SETTINGS_ID);
      return { ok: true, record: record ?? null };
    } catch (err) {
      console.error("[aerotask] failed to read settings from IndexedDB:", err);
      return { ok: false };
    }
  }, []);

  const seededRef = useRef(false);

  useEffect(() => {
    if (!settingsQuery || !settingsQuery.ok) return; // loading or unavailable
    const record = settingsQuery.record;
    if (record === null) {
      if (seededRef.current) return;
      seededRef.current = true;
      // First run on this browser: create the settings row from defaults
      // plus anything saved by an earlier version (localStorage keys).
      const seed = normalizeSettings({
        ...DEFAULT_APP_SETTINGS,
        ...readLegacySettings(),
      });
      setSettings(seed);
      settingsRef.current = seed;
      setClockFormat(seed.clockFormat);
      db.settings
        .add({ id: APP_SETTINGS_ID, ...seed })
        .then(() => {
          try {
            window.localStorage.removeItem("skyline.pomodoroSettings");
            window.localStorage.removeItem("skyline.theme");
          } catch {
            /* legacy keys are optional cleanup */
          }
        })
        .catch((err) =>
          console.error("[aerotask] could not save initial settings:", err),
        );
      return;
    }
    const next = normalizeSettings(record);
    setSettings(next);
    settingsRef.current = next;
    setClockFormat(next.clockFormat);
    // Keep an idle timer in sync with the loaded settings (auto-Pomodoro
    // preparation included); a running or paused session is never touched.
    setPomodoro((prev) => adjustIdleTimer(prev, next));
  }, [settingsQuery, adjustIdleTimer]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>): string | null => {
      const merged: AppSettings = { ...settingsRef.current, ...patch };
      const problem = validateSettings(merged);
      if (problem) return problem;
      const next = normalizeSettings(merged);

      setSettings(next);
      settingsRef.current = next;
      setClockFormat(next.clockFormat);
      setPomodoro((prev) => adjustIdleTimer(prev, next));

      db.settings.put({ id: APP_SETTINGS_ID, ...next }).catch((err) => {
        console.error("[aerotask] could not persist settings:", err);
        setError(
          "Settings applied for this session, but this browser would not save them.",
        );
      });
      return null;
    },
    [adjustIdleTimer],
  );

  const theme = settings.theme;
  const setTheme = useCallback(
    (next: SkyTheme) => {
      updateSettings({ theme: next });
    },
    [updateSettings],
  );

  // -------------------------------------------- task-aware preparation ---

  /**
   * Selecting a task prepares the focus timer for it (active-task duration
   * uses the task's scheduled duration). It never starts the timer and it
   * never modifies the task or the user's default focus duration.
   */
  const setActiveTask = useCallback((id: string | null) => {
    setActiveTaskId(id);
    activeTaskIdRef.current = id;
    const task =
      id === null
        ? null
        : (tasksRef.current ?? []).find((candidate) => candidate.id === id) ??
          null;
    setPomodoro((prev) => {
      if (prev.status !== "idle" || prev.mode !== "focus") return prev;
      const total = preparedFocusSeconds(task, settingsRef.current);
      return {
        ...prev,
        secondsLeft: total,
        sessionTotal: total,
        longBreak: false,
      };
    });
  }, []);

  /** Manual override of the prepared session length while idle. */
  const setPreparedMinutes = useCallback((minutes: number) => {
    if (!Number.isFinite(minutes)) return;
    const clamped = Math.max(1, Math.min(720, Math.round(minutes)));
    setPomodoro((prev) =>
      prev.status !== "idle"
        ? prev
        : { ...prev, secondsLeft: clamped * 60, sessionTotal: clamped * 60 },
    );
  }, []);

  const completeSession = useCallback(
    async (finished: PomodoroState): Promise<void> => {
      const s = settingsRef.current;

      // Long-break cycle: every Nth finished focus run offers a long break;
      // finishing that long break restarts the cycle.
      let nextLongBreak = false;
      if (finished.mode === "focus") {
        focusRunCountRef.current += 1;
        nextLongBreak = isLongBreakDue(focusRunCountRef.current, s);
      } else if (finished.longBreak) {
        focusRunCountRef.current = 0;
      }

      const nextMode: PomodoroMode =
        finished.mode === "focus" ? "break" : "focus";
      const nextTotal =
        nextMode === "break"
          ? breakSeconds(s, nextLongBreak)
          : preparedFocusSeconds(activeTaskRef.current, s);
      // Timer-behaviour setting, default OFF: the user starts the next
      // session themselves unless they opted in.
      const autoStart =
        nextMode === "break" ? s.autoStartBreak : s.autoStartFocus;

      setPomodoro({
        mode: nextMode,
        status: autoStart ? "running" : "idle",
        secondsLeft: nextTotal,
        sessionTotal: nextTotal,
        endsAt: autoStart ? Date.now() + nextTotal * 1000 : null,
        focusTaskId:
          autoStart && nextMode === "focus"
            ? activeTaskIdRef.current
            : undefined,
        longBreak: nextMode === "break" ? nextLongBreak : false,
      });

      if (s.soundEnabled) playChime(finished.mode);

      if (finished.mode !== "focus") return;

      // Record the real session first — statistics never show invented data.
      // Credit the task captured when the run STARTED (focusTaskId), so
      // re-selecting tasks mid-session cannot redirect the credit. The
      // recorded duration is the session's actual configured length (which
      // the active-task setting may have taken from the schedule).
      const taskId =
        finished.focusTaskId !== undefined
          ? finished.focusTaskId
          : activeTaskIdRef.current;
      const now = new Date();
      const session: FocusSession = {
        id: crypto.randomUUID(),
        taskId,
        duration: Math.max(1, Math.round(finished.sessionTotal)),
        completedAt: now.toISOString(),
        date: toISODate(now),
      };

      await run("Logging the focus session", async () => {
        await db.transaction("rw", db.sessions, db.tasks, async () => {
          await db.sessions.add(session);
          if (taskId === null) return;
          const task = await db.tasks.get(taskId);
          if (!task) {
            // Task deleted mid-session; the session itself still counts.
            console.warn(
              `[aerotask] task ${taskId} no longer exists; count not incremented.`,
            );
            return;
          }
          await db.tasks.update(taskId, {
            pomodoroCount: task.pomodoroCount + 1,
          });
        });
      });
    },
    [run],
  );

  // Tick off `endsAt` timestamps (250 ms), not render counts, so a throttled
  // background tab still shows the correct remaining time.
  useEffect(() => {
    if (pomodoro.status !== "running" || pomodoro.endsAt === null) return;

    const intervalId = window.setInterval(() => {
      const current = pomodoroRef.current;
      if (current.status !== "running" || current.endsAt === null) return;
      const remaining = Math.max(
        0,
        Math.ceil((current.endsAt - Date.now()) / 1000),
      );
      if (remaining > 0) {
        if (remaining !== current.secondsLeft) {
          setPomodoro({ ...current, secondsLeft: remaining });
        }
      } else {
        void completeSession(current);
      }
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [pomodoro.status, pomodoro.endsAt, completeSession]);

  const startTimer = useCallback(() => {
    setPomodoro((prev) => {
      if (prev.status === "running") return prev;
      return {
        ...prev,
        status: "running",
        endsAt: Date.now() + prev.secondsLeft * 1000,
        // Starting a fresh focus run associates the upcoming session with
        // the currently selected task; resuming keeps the original capture.
        focusTaskId:
          prev.status === "idle" && prev.mode === "focus"
            ? activeTaskIdRef.current
            : prev.focusTaskId,
      };
    });
  }, []);

  const pauseTimer = useCallback(() => {
    setPomodoro((prev) => {
      if (prev.status !== "running") return prev;
      const remaining =
        prev.endsAt === null
          ? prev.secondsLeft
          : Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000));
      return {
        ...prev,
        status: "paused",
        secondsLeft: remaining,
        endsAt: null,
      };
    });
  }, []);

  const resetTimer = useCallback(() => {
    setPomodoro((prev) => {
      const s = settingsRef.current;
      if (prev.mode === "focus") {
        const total = preparedFocusSeconds(activeTaskRef.current, s);
        return {
          mode: "focus",
          status: "idle",
          secondsLeft: total,
          sessionTotal: total,
          endsAt: null,
          focusTaskId: undefined,
          longBreak: false,
        };
      }
      const long = isLongBreakDue(focusRunCountRef.current, s);
      const total = breakSeconds(s, long);
      return {
        mode: "break",
        status: "idle",
        secondsLeft: total,
        sessionTotal: total,
        endsAt: null,
        focusTaskId: undefined,
        longBreak: long,
      };
    });
  }, []);

  // ------------------------------------------------------------ stopwatch

  const [stopwatch, setStopwatch] = useState<StopwatchState>({
    running: false,
    accumulatedMs: 0,
    startedAt: null,
  });

  const startStopwatch = useCallback(() => {
    setStopwatch((prev) =>
      prev.running ? prev : { ...prev, running: true, startedAt: Date.now() },
    );
  }, []);

  const pauseStopwatch = useCallback(() => {
    setStopwatch((prev) => {
      if (!prev.running || prev.startedAt === null) return prev;
      return {
        running: false,
        accumulatedMs: prev.accumulatedMs + (Date.now() - prev.startedAt),
        startedAt: null,
      };
    });
  }, []);

  const resetStopwatch = useCallback(() => {
    setStopwatch({ running: false, accumulatedMs: 0, startedAt: null });
  }, []);

  // ---------------------------------------------------------- local data

  const exportData = useCallback(async (): Promise<ExportFile> => {
    const [taskRows, sessionRows, goalRows, planRows, record] =
      await Promise.all([
        db.tasks.toArray(),
        db.sessions.toArray(),
        db.goals.toArray(),
        db.plans.toArray(),
        db.settings.get(APP_SETTINGS_ID),
      ]);
    return buildExportFile(
      taskRows,
      sessionRows,
      goalRows,
      planRows,
      normalizeSettings(record ?? DEFAULT_APP_SETTINGS),
    );
  }, []);

  const importData = useCallback(
    async (payload: ImportPayload): Promise<boolean> => {
      const ok = await run("Importing data", async () => {
        await db.transaction(
          "rw",
          db.tasks,
          db.sessions,
          db.goals,
          db.plans,
          db.settings,
          async () => {
            await db.tasks.clear();
            await db.sessions.clear();
            await db.goals.clear();
            await db.plans.clear();
            if (payload.tasks.length > 0) await db.tasks.bulkPut(payload.tasks);
            if (payload.sessions.length > 0) {
              await db.sessions.bulkPut(payload.sessions);
            }
            if (payload.goals.length > 0) {
              await db.goals.bulkPut(payload.goals);
            }
            if (payload.plans.length > 0) {
              await db.plans.bulkPut(payload.plans);
            }
            await db.settings.put({ id: APP_SETTINGS_ID, ...payload.settings });
          },
        );
      });
      if (!ok) return false;

      // Reset in-memory focus state to match the imported world.
      const next = payload.settings;
      setSettings(next);
      settingsRef.current = next;
      setClockFormat(next.clockFormat);
      setActiveTaskId(null);
      activeTaskIdRef.current = null;
      focusRunCountRef.current = 0;
      setPomodoro({
        mode: "focus",
        status: "idle",
        secondsLeft: next.focusMinutes * 60,
        sessionTotal: next.focusMinutes * 60,
        endsAt: null,
        focusTaskId: undefined,
        longBreak: false,
      });
      return true;
    },
    [run],
  );

  const clearData = useCallback(async (): Promise<boolean> => {
    const ok = await run("Clearing local data", async () => {
      await db.transaction(
        "rw",
        db.tasks,
        db.sessions,
        db.goals,
        db.plans,
        db.settings,
        async () => {
          await db.tasks.clear();
          await db.sessions.clear();
          await db.goals.clear();
          await db.plans.clear();
          await db.settings.put({
            id: APP_SETTINGS_ID,
            ...DEFAULT_APP_SETTINGS,
          });
        },
      );
    });
    if (!ok) return false;

    const fresh = DEFAULT_APP_SETTINGS;
    setSettings(fresh);
    settingsRef.current = fresh;
    setClockFormat(fresh.clockFormat);
    setActiveTaskId(null);
    activeTaskIdRef.current = null;
    focusRunCountRef.current = 0;
    setPomodoro({
      mode: "focus",
      status: "idle",
      secondsLeft: fresh.focusMinutes * 60,
      sessionTotal: fresh.focusMinutes * 60,
      endsAt: null,
      focusTaskId: undefined,
      longBreak: false,
    });
    setStopwatch({ running: false, accumulatedMs: 0, startedAt: null });
    return true;
  }, [run]);

  // --------------------------------------------------------------- value

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      tasks,
      sessions,
      loading: tasks === undefined,
      error,
      dismissError,
      activeTaskId,
      activeTask,
      setActiveTask,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      taskDialog,
      openTaskDialog,
      closeTaskDialog,
      goals,
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      plans,
      addPlan,
      updatePlan,
      deletePlan,
      duplicatePlan,
      toggleDefaultPlan,
      applyPlanToWeek,
      copyWeekToNext,
      theme,
      setTheme,
      pomodoro,
      startTimer,
      pauseTimer,
      resetTimer,
      setPreparedMinutes,
      settings,
      settingsLoaded: settingsQuery !== undefined,
      updateSettings,
      stopwatch,
      startStopwatch,
      pauseStopwatch,
      resetStopwatch,
      exportData,
      importData,
      clearData,
    }),
    [
      tasks,
      sessions,
      error,
      dismissError,
      activeTaskId,
      activeTask,
      setActiveTask,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      taskDialog,
      openTaskDialog,
      closeTaskDialog,
      goals,
      addGoal,
      updateGoal,
      toggleGoal,
      deleteGoal,
      plans,
      addPlan,
      updatePlan,
      deletePlan,
      duplicatePlan,
      toggleDefaultPlan,
      applyPlanToWeek,
      copyWeekToNext,
      theme,
      setTheme,
      pomodoro,
      startTimer,
      pauseTimer,
      resetTimer,
      setPreparedMinutes,
      settings,
      settingsQuery,
      updateSettings,
      stopwatch,
      startStopwatch,
      pauseStopwatch,
      resetStopwatch,
      exportData,
      importData,
      clearData,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {error && (
        <div
          role="alert"
          className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-rose-950/90 px-4 py-2 text-center text-sm text-rose-100 shadow-lg"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={dismissError}
            className="rounded-md border border-rose-400/40 px-2 py-0.5 text-xs font-medium text-rose-100 transition hover:bg-rose-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            Dismiss
          </button>
        </div>
      )}
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const context = useContext(WorkspaceContext);
  if (context === null) {
    throw new Error("useWorkspace must be used inside <WorkspaceProvider>");
  }
  return context;
}
