"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { GoalDialog } from "@/components/goals/GoalDialog";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatDateLabel } from "@/lib/time";
import type { Goal } from "@/types";

const cardClass =
  "rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20";

/**
 * Progress derived strictly from real related task records. The related
 * set is the union of the goal's stored ids and tasks that point at the
 * goal directly (tasks instantiated from a linked plan carry `goalId`),
 * so plan-generated work counts toward the goal automatically.
 * Related plans are shown as linkage chips — plans never fabricate
 * progress on their own.
 */
function GoalProgress({ goal, isLast }: { goal: Goal; isLast?: boolean }) {
  const { tasks, plans } = useWorkspace();
  const taskMap = new Map((tasks ?? []).map((task) => [task.id, task]));
  const relatedIds = new Set(goal.relatedTaskIds);
  for (const task of tasks ?? []) {
    if (task.goalId === goal.id) relatedIds.add(task.id);
  }
  const related = [...relatedIds]
    .map((id) => taskMap.get(id))
    .filter((task) => task !== undefined);
  const relatedPlans = (plans ?? []).filter(
    (plan) => plan.goalId === goal.id,
  );
  const done = related.filter((task) => task.completed).length;
  const percent =
    related.length === 0 ? 0 : Math.round((done / related.length) * 100);

  return (
    <div className="mt-3">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-slate-400">
          {related.length === 0
            ? "No related tasks yet"
            : `${done} of ${related.length} related task${related.length === 1 ? "" : "s"} completed`}
        </span>
        {related.length > 0 && (
          <span className="font-medium text-sky-300">{percent}%</span>
        )}
      </div>
      {related.length > 0 && (
        <span className="mt-1 block h-1.5 overflow-hidden rounded bg-white/5">
          <span
            className="block h-full rounded bg-gradient-to-r from-sky-600/90 to-sky-400/80 transition-[width] duration-500"
            style={{ width: `${percent}%` }}
          />
        </span>
      )}
      {related.length > 0 && (
        <ul className="mt-2 space-y-0.5">
          {related.slice(0, isLast ? 4 : 6).map((task) => (
            <li
              key={task.id}
              className={`truncate text-[11px] ${
                task.completed ? "text-slate-500 line-through" : "text-slate-400"
              }`}
            >
              {task.completed ? "✓ " : "· "}
              {task.title}
            </li>
          ))}
          {related.length > (isLast ? 4 : 6) && (
            <li className="text-[11px] text-slate-600">
              +{related.length - (isLast ? 4 : 6)} more
            </li>
          )}
        </ul>
      )}
      {relatedPlans.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
          <span>Plans:</span>
          {relatedPlans.map((plan) => (
            <span
              key={plan.id}
              className="rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-300"
            >
              {plan.title}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/**
 * Goals module. Goals are user-defined; progress and linkage are derived
 * from real related tasks and plans — never faked.
 */
export default function GoalsPage() {
  const { goals, loading, toggleGoal } = useWorkspace();
  // null = closed, { goal: null } = creating, { goal } = editing.
  const [dialog, setDialog] = useState<{ goal: Goal | null } | null>(null);

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      {dialog && (
        <GoalDialog goal={dialog.goal} onClose={() => setDialog(null)} />
      )}

      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        {/* ------------------------------------------------------- Goals */}
        <section className={cardClass}>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Goals</h2>
              <p className="text-xs text-slate-500">
                Big outcomes you are working toward — progress comes from the
                linked tasks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDialog({ goal: null })}
              className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              New goal
            </button>
          </div>

          {loading ? (
            <div className="space-y-2" role="status" aria-label="Loading goals">
              <div className="h-20 animate-pulse rounded-lg bg-white/5" />
              <div className="h-20 animate-pulse rounded-lg bg-white/5" />
            </div>
          ) : (goals ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-white/10 px-3 py-8 text-center text-sm text-slate-500">
              No goals yet — create one to connect your tasks to a bigger
              outcome.
            </p>
          ) : (
            <ul className="space-y-3">
              {(goals ?? []).map((goal) => (
                <li
                  key={goal.id}
                  className={`rounded-lg border p-4 transition ${
                    goal.completed
                      ? "border-sky-400/30 bg-sky-500/5"
                      : "border-white/10 bg-slate-950/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          goal.completed
                            ? "text-slate-400 line-through"
                            : "text-white"
                        }`}
                      >
                        {goal.title}
                        {goal.completed && (
                          <span className="ml-2 rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-300">
                            Completed
                          </span>
                        )}
                      </p>
                      {goal.description && (
                        <p className="mt-0.5 text-xs text-slate-400">
                          {goal.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-500">
                        {goal.targetDate
                          ? `Target: ${formatDateLabel(goal.targetDate)}`
                          : "No target date"}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleGoal(goal.id)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                          goal.completed
                            ? "border border-white/15 text-slate-300 hover:bg-white/5"
                            : "bg-sky-500 text-white hover:bg-sky-400"
                        }`}
                      >
                        {goal.completed ? "Reopen" : "Mark complete"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDialog({ goal })}
                        aria-label={`Edit goal "${goal.title}"`}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          className="h-4 w-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                  <GoalProgress goal={goal} />
                </li>
              ))}
            </ul>
          )}
        </section>

      </main>
    </div>
  );
}
