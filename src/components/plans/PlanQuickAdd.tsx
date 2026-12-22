"use client";

import { useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Plan, PlanItem } from "@/types";
import { parseTime, toTimeValue } from "@/lib/time";

const fieldClass =
  "w-full min-w-0 rounded-md border border-white/10 bg-slate-950/70 px-2 py-1.5 text-xs text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25";

/** Name of the plan created automatically from the very first task. */
export const FIRST_PLAN_TITLE = "My timetable";

/**
 * Inline form under a blueprint. Adds one task (title, day, start, end,
 * description) to a plan. When `plan` is null the first task creates the
 * first plan, so no plan has to exist beforehand.
 */
export function PlanQuickAdd({
  plan,
  dayLabels,
  autoFocusTitle,
}: {
  plan: Plan | null;
  dayLabels: string[];
  autoFocusTitle?: boolean;
}) {
  const { addPlan, updatePlan, settings } = useWorkspace();
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(0);
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState(() =>
    toTimeValue(
      Math.min(10 * 60 + settings.defaultTaskDuration, 24 * 60 - 1),
    ),
  );
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const add = async () => {
    if (saving) return;
    if (title.trim().length === 0) {
      setError("Write what to do first.");
      return;
    }
    const startMin = parseTime(start);
    const endMin = parseTime(end);
    if (startMin === null || endMin === null || endMin <= startMin) {
      setError("The end time must be after the start time.");
      return;
    }
    const item: PlanItem = {
      day,
      start,
      end,
      title: title.trim(),
      description: description.trim() || null,
      location: null,
      people: null,
    };
    setSaving(true);
    const ok =
      plan === null
        ? await addPlan({ title: FIRST_PLAN_TITLE, items: [item] })
        : await updatePlan(plan.id, {
            title: plan.title,
            description: plan.description,
            notes: plan.notes,
            goalId: plan.goalId,
            items: [...plan.items, item],
          });
    setSaving(false);
    if (!ok) {
      setError("The task could not be added — see the banner above.");
      return;
    }
    setError(null);
    setTitle("");
    setDescription("");
  };

  return (
    <form
      className="mt-3 rounded-lg border border-white/10 bg-slate-950/40 p-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-slate-500">
        {plan === null ? "Add your first task" : "Add something to do"}
      </p>
      <div className="flex gap-2">
        <input
          type="text"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setError(null);
          }}
          placeholder="What to do"
          aria-label="New task title"
          maxLength={160}
          autoComplete="off"
          autoFocus={autoFocusTitle}
          className={`${fieldClass} flex-1`}
        />
        <button
          type="submit"
          disabled={saving}
          className="shrink-0 rounded-md bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Add
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-12">
        <select
          value={day}
          onChange={(event) => {
            setDay(Number(event.target.value));
            setError(null);
          }}
          aria-label="New task day"
          className={`${fieldClass} col-span-2 sm:col-span-2`}
        >
          {dayLabels.map((label, index) => (
            <option key={label} value={index}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="time"
          step={60}
          value={start}
          onChange={(event) => {
            setStart(event.target.value);
            setError(null);
          }}
          aria-label="New task start time"
          className={`${fieldClass} sm:col-span-2`}
        />
        <input
          type="time"
          step={60}
          value={end}
          onChange={(event) => {
            setEnd(event.target.value);
            setError(null);
          }}
          aria-label="New task end time"
          className={`${fieldClass} sm:col-span-2`}
        />
        <input
          type="text"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            setError(null);
          }}
          placeholder="Description (optional)"
          aria-label="New task description"
          maxLength={2000}
          autoComplete="off"
          className={`${fieldClass} col-span-2 sm:col-span-6`}
        />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[11px] text-rose-300">
          {error}
        </p>
      )}
    </form>
  );
}
