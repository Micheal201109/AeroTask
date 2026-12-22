"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { PlanDialog } from "@/components/plans/PlanDialog";
import { PlanTimetable } from "@/components/plans/PlanTimetable";
import { PlanQuickAdd } from "@/components/plans/PlanQuickAdd";
import { useWorkspace } from "@/context/WorkspaceContext";
import {
  addDaysISO,
  parseISODate,
  startOfWeekISO,
  todayISO,
} from "@/lib/time";
import type { Plan } from "@/types";

const cardClass =
  "rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20";
const buttonClass =
  "rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70";
const ghostButtonClass =
  "rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70";
const inputClass =
  "rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-xs text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";

const MONDAY_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUNDAY_FIRST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Blueprint shown when no plan exists yet — same table, no tasks. */
const EMPTY_PLAN: Plan = {
  id: "draft",
  title: "New timetable",
  description: null,
  notes: null,
  goalId: null,
  items: [],
  defaultWeekly: false,
  appliedCount: 0,
  appliedWeeks: [],
  createdAt: "",
};

/** Square tile with a plus in the middle. */
function PlusTile({
  onOpen,
  label,
  compact,
}: {
  onOpen: () => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      className="grid aspect-square w-full place-items-center rounded-xl border border-dashed border-white/20 bg-slate-950/40 text-slate-500 transition hover:border-sky-400/50 hover:bg-sky-500/10 hover:text-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
    >
      <svg
        viewBox="0 0 24 24"
        className={compact ? "h-6 w-6" : "h-10 w-10"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    </button>
  );
}

/**
 * Timetable blueprints. Each plan is a weekly table split into Morning,
 * Afternoon and Night. The blueprint is visible from the start: the first
 * added task creates the first plan automatically.
 */
export default function PlansPage() {
  const {
    plans,
    goals,
    loading,
    settings,
    duplicatePlan,
    deletePlan,
    applyPlanToWeek,
    toggleDefaultPlan,
  } = useWorkspace();

  const [dialog, setDialog] = useState<{ plan: Plan | null } | null>(null);
  const [draftOpen, setDraftOpen] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applyWeek, setApplyWeek] = useState(() =>
    startOfWeekISO(todayISO(), settings.weekStartsOn),
  );
  const [applyError, setApplyError] = useState<string | null>(null);
  const [confirmDuplicateId, setConfirmDuplicateId] = useState<string | null>(
    null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmNextId, setConfirmNextId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const nextWeekStart = addDaysISO(
    startOfWeekISO(todayISO(), settings.weekStartsOn),
    7,
  );

  const dayLabels =
    settings.weekStartsOn === "monday" ? MONDAY_FIRST : SUNDAY_FIRST;
  const goalTitle = (id: string | null) =>
    id === null ? null : (goals ?? []).find((goal) => goal.id === id)?.title;

  // Exact history check: a plan knows the weeks it really created tasks in.
  const wasAppliedTo = (plan: Plan, weekStart: string) =>
    (plan.appliedWeeks ?? []).includes(weekStart);

  const handleApply = async (plan: Plan) => {
    if (parseISODate(applyWeek) === null) {
      setApplyError("Choose a valid week date first.");
      return;
    }
    setApplyError(null);
    if (wasAppliedTo(plan, applyWeek) && confirmDuplicateId !== plan.id) {
      // First click only warns; the second click applies anyway.
      setConfirmDuplicateId(plan.id);
      return;
    }
    setConfirmDuplicateId(null);
    const count = await applyPlanToWeek(plan.id, applyWeek);
    if (count !== null) {
      setStatus(
        count === 0
          ? `"${plan.title}" has no tasks to apply.`
          : `Applied "${plan.title}" — created ${count} task${count === 1 ? "" : "s"} for the week of ${applyWeek}.`,
      );
      setApplyingId(null);
    }
  };

  const handleDuplicate = async (plan: Plan) => {
    const ok = await duplicatePlan(plan.id);
    if (ok) setStatus(`Duplicated "${plan.title}" — the copy is independent.`);
  };

  const handleApplyNext = async (plan: Plan) => {
    if (confirmNextId !== plan.id) {
      setConfirmNextId(plan.id);
      return;
    }
    setConfirmNextId(null);
    const count = await applyPlanToWeek(plan.id, nextWeekStart);
    if (count !== null) {
      setStatus(
        count === 0
          ? `"${plan.title}" has no tasks to apply.`
          : `Applied "${plan.title}" to next week (${nextWeekStart}) — created ${count} task${count === 1 ? "" : "s"}.`,
      );
    }
  };

  const handleDelete = async (plan: Plan) => {
    if (confirmDeleteId !== plan.id) {
      setConfirmDeleteId(plan.id);
      return;
    }
    setConfirmDeleteId(null);
    await deletePlan(plan.id);
    setStatus(`Deleted "${plan.title}".`);
  };

  const closeApplyPanel = () => {
    setApplyingId(null);
    setApplyError(null);
    setConfirmDuplicateId(null);
  };

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      {dialog && (
        <PlanDialog plan={dialog.plan} onClose={() => setDialog(null)} />
      )}

      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        <section className={cardClass}>
          <div className="mb-4">
            <h2 className="text-base font-semibold text-white">Plans</h2>
            <p className="text-xs text-slate-500">
              Weekly timetable blueprints — morning, afternoon and night. Add
              tasks right on the table, or apply a plan to a week.
            </p>
          </div>

          {status && (
            <p
              role="status"
              className="mb-4 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200"
            >
              {status}
            </p>
          )}

          {loading ? (
            <div className="space-y-2" role="status" aria-label="Loading plans">
              <div className="h-24 animate-pulse rounded-lg bg-white/5" />
              <div className="h-24 animate-pulse rounded-lg bg-white/5" />
            </div>
          ) : (plans ?? []).length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-slate-950/40 p-4">
              <PlanTimetable plan={EMPTY_PLAN} dayLabels={dayLabels} />
              {draftOpen ? (
                <PlanQuickAdd
                  plan={null}
                  dayLabels={dayLabels}
                  autoFocusTitle
                />
              ) : (
                <div className="mx-auto mt-3 w-28">
                  <PlusTile
                    onOpen={() => setDraftOpen(true)}
                    label="Add your first task"
                  />
                </div>
              )}
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {(plans ?? []).map((plan) => {
                  const relatedGoal = goalTitle(plan.goalId);
                  const isApplying = applyingId === plan.id;
                  return (
                    <li
                      key={plan.id}
                      className="rounded-lg border border-white/10 bg-slate-950/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                        <div className="min-w-0 flex-1 basis-56">
                          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-white">
                            {plan.title}
                            {plan.defaultWeekly && (
                              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-sky-300">
                                Default Weekly Plan
                              </span>
                            )}
                          </p>
                          {plan.description && (
                            <p className="mt-0.5 text-xs text-slate-400">
                              {plan.description}
                            </p>
                          )}
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                            <span>
                              {plan.items.length} task
                              {plan.items.length === 1 ? "" : "s"}
                            </span>
                            <span>
                              Applied {plan.appliedCount ?? 0} time
                              {(plan.appliedCount ?? 0) === 1 ? "" : "s"}
                            </span>
                            {relatedGoal && (
                              <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-300">
                                Goal: {relatedGoal}
                              </span>
                            )}
                          </p>
                        </div>
                        <div className="flex max-w-full flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void toggleDefaultPlan(plan.id)}
                            aria-pressed={plan.defaultWeekly === true}
                            aria-label={
                              plan.defaultWeekly === true
                                ? `Unset "${plan.title}" as the Default Weekly Plan`
                                : `Set "${plan.title}" as the Default Weekly Plan`
                            }
                            title="Default Weekly Plan"
                            className={`rounded-md px-2 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                              plan.defaultWeekly === true
                                ? "bg-sky-500/20 text-sky-300"
                                : "border border-white/15 text-slate-500 hover:text-sky-300"
                            }`}
                          >
                            <svg
                              viewBox="0 0 24 24"
                              className="h-4 w-4"
                              fill={
                                plan.defaultWeekly === true
                                  ? "currentColor"
                                  : "none"
                              }
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M12 3l2.6 5.6 6.1.8-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.4l6.1-.8z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDialog({ plan })}
                            aria-label={`Edit plan "${plan.title}"`}
                            className={ghostButtonClass}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicate(plan)}
                            aria-label={`Duplicate plan "${plan.title}"`}
                            className={ghostButtonClass}
                          >
                            Duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStatus(null);
                              if (isApplying) closeApplyPanel();
                              else {
                                setApplyError(null);
                                setConfirmDuplicateId(null);
                                setApplyingId(plan.id);
                              }
                            }}
                            aria-expanded={isApplying}
                            className={ghostButtonClass}
                          >
                            Apply to week…
                          </button>
                          {plan.defaultWeekly === true && (
                            <button
                              type="button"
                              onClick={() => void handleApplyNext(plan)}
                              aria-label={`Apply "${plan.title}" to next week`}
                              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                                confirmNextId === plan.id
                                  ? "bg-sky-500 text-white"
                                  : "border border-sky-400/40 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20"
                              }`}
                            >
                              {confirmNextId === plan.id
                                ? wasAppliedTo(plan, nextWeekStart)
                                  ? "Apply again?"
                                  : `Create ${plan.items.length} task${plan.items.length === 1 ? "" : "s"}?`
                                : "Apply to next week"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDelete(plan)}
                            aria-label={
                              confirmDeleteId === plan.id
                                ? `Confirm deleting plan "${plan.title}"`
                                : `Delete plan "${plan.title}"`
                            }
                            className={`rounded-md px-2 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
                              confirmDeleteId === plan.id
                                ? "bg-rose-500/20 font-semibold text-rose-200"
                                : "text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                            }`}
                          >
                            {confirmDeleteId === plan.id ? "Sure?" : "Delete"}
                          </button>
                        </div>
                      </div>

                      {confirmNextId === plan.id &&
                        wasAppliedTo(plan, nextWeekStart) && (
                          <p className="mt-2 rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200">
                            Already applied to the week of {nextWeekStart}.
                            Click “Apply again?” to make a second copy.
                          </p>
                        )}

                      {isApplying && (
                        <div className="mt-3 rounded-lg border border-sky-400/40 bg-sky-500/10 p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <label
                              htmlFor={`apply-week-${plan.id}`}
                              className="text-xs text-slate-300"
                            >
                              Week starting
                            </label>
                            <input
                              id={`apply-week-${plan.id}`}
                              type="date"
                              required
                              aria-invalid={applyError !== null}
                              value={applyWeek}
                              onChange={(event) => {
                                setApplyWeek(event.target.value);
                                setApplyError(null);
                                setConfirmDuplicateId(null);
                              }}
                              className={inputClass}
                            />
                            <button
                              type="button"
                              onClick={() => void handleApply(plan)}
                              className={buttonClass}
                            >
                              {confirmDuplicateId === plan.id
                                ? "Apply anyway"
                                : "Create tasks"}
                            </button>
                            <button
                              type="button"
                              onClick={closeApplyPanel}
                              className={ghostButtonClass}
                            >
                              Cancel
                            </button>
                          </div>
                          <p className="mt-2 text-[11px] text-slate-400">
                            Creates fresh, independent tasks — the plan itself
                            is kept.
                          </p>
                          {applyError && (
                            <p
                              role="alert"
                              className="mt-2 text-[11px] text-rose-300"
                            >
                              {applyError}
                            </p>
                          )}
                          {confirmDuplicateId === plan.id && (
                            <p
                              role="alert"
                              className="mt-2 rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[11px] text-amber-200"
                            >
                              This plan was already applied to the week of{" "}
                              {applyWeek}. Click “Apply anyway” to create a
                              second copy.
                            </p>
                          )}
                        </div>
                      )}

                      <PlanTimetable plan={plan} dayLabels={dayLabels} />
                      <PlanQuickAdd plan={plan} dayLabels={dayLabels} />

                      {plan.notes && (
                        <p className="mt-2 text-[11px] italic text-slate-500">
                          {plan.notes}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="mt-3 w-20">
                <PlusTile
                  onOpen={() => setDialog({ plan: null })}
                  label="New plan"
                  compact
                />
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
