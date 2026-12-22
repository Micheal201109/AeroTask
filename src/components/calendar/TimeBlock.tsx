import type { Task } from "@/types";
import { formatTimeValue } from "@/lib/time";

interface TimeBlockProps {
  task: Task;
  /** Offset from the top of the timeline, in px. */
  top: number;
  /** Block height, in px. */
  height: number;
  /** Lane index / total lanes, used to split overlapping blocks. */
  lane: number;
  laneCount: number;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
}

/**
 * A task rendered at its position on the daily timeline.
 * Clicking the block selects the task as active; the pencil opens the
 * shared task editor (same dialog as the task list).
 */
export function TimeBlock({
  task,
  top,
  height,
  lane,
  laneCount,
  active,
  onSelect,
  onEdit,
}: TimeBlockProps) {
  const timeBlock = task.timeBlock;
  if (timeBlock === null) return null;

  const widthPercent = 100 / laneCount;
  const leftPercent = widthPercent * lane;

  return (
    <div
      style={{
        top,
        height,
        left: `calc(${leftPercent}% + 3px)`,
        width: `calc(${widthPercent}% - 6px)`,
      }}
      className="absolute z-10"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-label={`Time block for "${task.title}", ${formatTimeValue(
          timeBlock.start,
        )} to ${formatTimeValue(
          timeBlock.end,
        )}. Select as the active task.`}
        className={`h-full w-full overflow-hidden rounded-lg border px-2 py-1 pr-6 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
          task.completed
            ? "border-white/10 bg-slate-800/60 opacity-60"
            : active
              ? "border-sky-300 bg-sky-500/30 shadow-md shadow-sky-500/10"
              : "border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25"
        }`}
      >
        <span
          className={`block truncate text-xs font-medium ${
            task.completed ? "text-slate-400 line-through" : "text-sky-100"
          }`}
        >
          {task.title}
        </span>
        <span className="block truncate text-[10px] text-sky-200/70">
          {formatTimeValue(timeBlock.start)} – {formatTimeValue(timeBlock.end)}
        </span>
      </button>

      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit "${task.title}" — time, details, completion`}
        title="Edit task"
        className="absolute right-0.5 top-0.5 rounded p-0.5 text-sky-200/70 opacity-70 transition hover:bg-white/10 hover:text-sky-100 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5"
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
  );
}
