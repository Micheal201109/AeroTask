"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import { AddTaskInput } from "./AddTaskInput";
import { TaskItem } from "./TaskItem";
import type { Task } from "@/types";

/** Small stagger for newly-listed rows; capped so long lists stay snappy. */
function enterDelay(index: number): React.CSSProperties {
  return { animationDelay: `${Math.min(index, 7) * 45}ms` };
}

/** Search matches title + detail fields (never the id / timestamps). */
function matches(task: Task, query: string): boolean {
  if (query.length === 0) return true;
  const haystack = [
    task.title,
    task.description ?? "",
    task.notes ?? "",
    task.location ?? "",
    task.people ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

/**
 * The task list: quick-add, live search/filter, open tasks, and a
 * collapsible completed section (still honoured by the
 * Settings → showCompleted master switch). Empty states are distinct
 * for "no tasks yet", "no search results", and "all caught up", and
 * each offers the next action instead of dead text.
 */
export function TaskList() {
  const { tasks, loading, activeTaskId, settings, openTaskDialog } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const [doneOpen, setDoneOpen] = useState(true);

  const trimmedQuery = query.trim();

  const { openTasks, doneTasks, totalCount } = useMemo(() => {
    const all = tasks ?? [];
    const visible = all.filter((task) => matches(task, trimmedQuery));
    return {
      totalCount: all.length,
      openTasks: visible.filter((task) => !task.completed),
      doneTasks: visible.filter((task) => task.completed),
    };
  }, [tasks, trimmedQuery]);

  const searching = trimmedQuery.length > 0;
  const matchCount = openTasks.length + doneTasks.length;

  return (
    <div>
      <AddTaskInput />

      {/* Search / filter — appears once there is enough to need it,
          and while a search is active even if the list shrinks. */}
      {(totalCount >= 5 || searching) && (
        <div className="relative mt-3">
          <label htmlFor="task-search" className="sr-only">
            Search tasks
          </label>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="task-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search tasks…"
            autoComplete="off"
            className="min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 py-2.5 pl-10 pr-11 text-base text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-400/60 focus:ring-2 focus:ring-sky-400/25 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {searching && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 grid min-h-11 min-w-11 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>
      )}
      <p aria-live="polite" className="sr-only">
        {searching
          ? `${matchCount} matching task${matchCount === 1 ? "" : "s"}`
          : ""}
      </p>

      {loading ? (
        <div
          className="mt-4 space-y-2"
          aria-label="Loading tasks"
          role="status"
        >
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="aero-skeleton h-[4.25rem] rounded-xl"
            />
          ))}
          <span className="sr-only">Loading tasks…</span>
        </div>
      ) : totalCount === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-slate-950/30 px-4 py-8 text-center">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="mx-auto h-8 w-8 text-slate-500"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5" y="4" width="14" height="17" rx="2" />
            <path d="M9 4a3 3 0 0 1 6 0M9 11l2 2 4-4.5" />
          </svg>
          <p className="mt-3 text-sm font-medium text-slate-300">
            No tasks yet
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Add one above, or open the editor to schedule it right away.
          </p>
          <button
            type="button"
            onClick={() => openTaskDialog({ task: null, prefill: null })}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-400 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            New task
          </button>
        </div>
      ) : searching && matchCount === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-slate-950/30 px-4 py-8 text-center">
          <p className="text-sm font-medium text-slate-300">
            No matches for “{trimmedQuery}”
          </p>
          <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Try different words, or clear the search to see everything.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:bg-white/10 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            Clear search
          </button>
        </div>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {openTasks.map((task, index) => (
              <TaskItem
                key={task.id}
                task={task}
                active={task.id === activeTaskId}
                style={enterDelay(index)}
              />
            ))}
          </ul>

          {openTasks.length === 0 && doneTasks.length > 0 && !searching && (
            <p className="mt-4 rounded-xl border border-sky-400/25 bg-sky-500/10 px-4 py-4 text-center text-sm text-sky-200">
              All caught up — nothing open right now.
            </p>
          )}

          {doneTasks.length > 0 && settings.showCompleted && (
            <div className="mt-5 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setDoneOpen((open) => !open)}
                aria-expanded={doneOpen}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-1 text-left text-xs font-semibold uppercase tracking-wider text-slate-400 transition hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    doneOpen ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
                Completed ({doneTasks.length})
              </button>
              {doneOpen && (
                <ul className="mt-1 space-y-2">
                  {doneTasks.map((task, index) => (
                    <TaskItem
                      key={task.id}
                      task={task}
                      active={task.id === activeTaskId}
                      style={enterDelay(index)}
                    />
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
