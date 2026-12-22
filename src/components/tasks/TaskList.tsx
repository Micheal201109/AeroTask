"use client";

import { useWorkspace } from "@/context/WorkspaceContext";
import { AddTaskInput } from "./AddTaskInput";
import { TaskItem } from "./TaskItem";

export function TaskList() {
  const { tasks, loading, activeTaskId, settings } = useWorkspace();

  const openTasks = tasks?.filter((task) => !task.completed) ?? [];
  const doneTasks = tasks?.filter((task) => task.completed) ?? [];

  return (
    <div>
      <AddTaskInput />

      {loading ? (
        <div className="mt-4 space-y-2" aria-label="Loading tasks" role="status">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-lg bg-white/5"
            />
          ))}
        </div>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {openTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                active={task.id === activeTaskId}
              />
            ))}
          </ul>

          {openTasks.length === 0 && (
            <p className="mt-4 rounded-lg border border-dashed border-white/10 px-3 py-6 text-center text-sm text-slate-500">
              No tasks yet — add one above.
            </p>
          )}

          {doneTasks.length > 0 && settings.showCompleted && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Completed ({doneTasks.length})
              </h3>
              <ul className="space-y-2">
                {doneTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    active={task.id === activeTaskId}
                  />
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
