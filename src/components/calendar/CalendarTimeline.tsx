"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { Task } from "@/types";
import {
  DAY_END_MIN,
  DAY_START_MIN,
  formatDateLabel,
  formatTimeLabel,
  parseTime,
  toTimeValue,
  todayISO,
} from "@/lib/time";
import { TimeBlock } from "./TimeBlock";

interface PositionedBlock {
  task: Task;
  top: number;
  height: number;
  lane: number;
  laneCount: number;
}

export function CalendarTimeline({ date }: { date: string }) {
  const { tasks, activeTaskId, setActiveTask, openTaskDialog, settings } =
    useWorkspace();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [nowMin, setNowMin] = useState<number | null>(null);

  // Visual grid only: interval and density never change stored task times.
  const interval = settings.timelineInterval;
  const slotHeight =
    interval * (settings.timelineDensity === "compact" ? 1 : 4 / 3);

  /** Open the shared task editor prefilled for this day at `startMin`. */
  const createAt = (startMin: number) => {
    // The clicked slot becomes the start (always honoured); the prefilled
    // duration is the user's default task length, capped so the end stays
    // at or before 23:59 — the latest "HH:mm" time inputs accept.
    const duration = settings.defaultTaskDuration;
    const clamped = Math.min(
      Math.max(startMin, DAY_START_MIN),
      DAY_END_MIN - 15,
    );
    const start = toTimeValue(clamped);
    const end = toTimeValue(Math.min(clamped + duration, DAY_END_MIN - 1));
    openTaskDialog({ task: null, prefill: { date, start, end } });
  };

  /** "+ New task" — next slot on today, otherwise 10:00 AM. */
  const createTask = () => {
    const duration = settings.defaultTaskDuration;
    if (date === todayISO()) {
      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      let startMin = Math.ceil((nowMin + 1) / interval) * interval;
      if (startMin < DAY_START_MIN) startMin = DAY_START_MIN;
      if (startMin > DAY_END_MIN - duration) startMin = DAY_END_MIN - duration;
      createAt(startMin);
    } else {
      createAt(10 * 60);
    }
  };

  /** Click an empty slot → create a task starting at that time. */
  const handleGridClick = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button")) return; // block UI
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetY = event.clientY - rect.top;
    const startMin =
      DAY_START_MIN + Math.floor(offsetY / slotHeight) * interval;
    if (startMin < DAY_START_MIN || startMin >= DAY_END_MIN) return;
    createAt(startMin);
  };

  const slots = useMemo(() => {
    const out: number[] = [];
    for (let m = DAY_START_MIN; m < DAY_END_MIN; m += interval) {
      out.push(m);
    }
    return out;
  }, [interval]);

  // Clamp every block into the visible window and drop invalid/corrupt data.
  const positioned = useMemo(() => {
    const items = (tasks ?? [])
      .flatMap((task) => {
        if (task.timeBlock === null) return [];
        if (task.timeBlock.date !== date) return [];
        const rawStart = parseTime(task.timeBlock.start);
        const rawEnd = parseTime(task.timeBlock.end);
        if (rawStart === null || rawEnd === null) return [];
        const startMin = Math.max(DAY_START_MIN, rawStart);
        const endMin = Math.min(DAY_END_MIN, rawEnd);
        if (endMin <= startMin) return [];
        return [{ task, startMin, endMin }];
      })
      .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

    // Group overlapping blocks into clusters, then split each cluster into
    // side-by-side lanes so neighbouring tasks stay readable.
    const result: PositionedBlock[] = [];
    let cluster: typeof items = [];
    let clusterEnd = -1;

    const flushCluster = () => {
      if (cluster.length === 0) return;
      const laneEnds: number[] = [];
      const startIdx = result.length;
      for (const item of cluster) {
        let lane = laneEnds.findIndex((end) => end <= item.startMin);
        if (lane === -1) {
          laneEnds.push(item.endMin);
          lane = laneEnds.length - 1;
        } else {
          laneEnds[lane] = item.endMin;
        }
        result.push({
          task: item.task,
          top: ((item.startMin - DAY_START_MIN) / interval) * slotHeight,
          height: ((item.endMin - item.startMin) / interval) * slotHeight,
          lane,
          laneCount: laneEnds.length,
        });
      }
      for (let i = startIdx; i < result.length; i += 1) {
        result[i].laneCount = laneEnds.length;
      }
      cluster = [];
      clusterEnd = -1;
    };

    for (const item of items) {
      if (cluster.length > 0 && item.startMin >= clusterEnd) flushCluster();
      cluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.endMin);
    }
    flushCluster();

    return result;
  }, [tasks, date, interval, slotHeight]);

  // Local clock for the "now" indicator (ticks every 30 s).
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowMin(now.getHours() * 60 + now.getMinutes());
    };

    update();
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Scroll to "now" for today, or to 8 AM for any other day.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || date === "") return;
    let target = 8 * 60;
    if (date === todayISO()) {
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      if (minutes >= DAY_START_MIN && minutes < DAY_END_MIN) target = minutes;
    }
    el.scrollTop = Math.max(
      0,
      ((target - DAY_START_MIN) / interval) * slotHeight - 80,
    );
  }, [date, interval, slotHeight]);

  const isToday = date !== "" && date === todayISO();
  const nowTop =
    isToday &&
    nowMin !== null &&
    nowMin >= DAY_START_MIN &&
    nowMin <= DAY_END_MIN
      ? ((nowMin - DAY_START_MIN) / interval) * slotHeight
      : null;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Click an empty slot to create a task at any time — the dialog lets
          you pick exact minutes, date, and end time.
        </p>
        <button
          type="button"
          onClick={createTask}
          className="inline-flex items-center gap-1 rounded-md border border-sky-400/40 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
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
          New task
        </button>
      </div>
      <div
        ref={scrollRef}
        className="max-h-[560px] overflow-y-auto pr-1"
        role="region"
        aria-label={
          date
            ? `Daily timeline for ${formatDateLabel(date)}, full 24 hours`
            : "Daily timeline, full 24 hours"
        }
      >
        <div className="flex">
          <div className="w-20 shrink-0" aria-hidden="true">
            {slots.map((minutes) => (
              <div
                key={minutes}
                style={{ height: slotHeight }}
                className="flex items-center justify-end pr-3 text-[11px] text-slate-400"
              >
                {formatTimeLabel(minutes)}
              </div>
            ))}
          </div>

          <div
            className="relative flex-1 border-l border-white/10"
            onClick={handleGridClick}
          >
            {slots.map((minutes) => (
              <div
                key={minutes}
                style={{ height: slotHeight }}
                className={`${
                  minutes % 60 === 0
                    ? "border-t border-white/10"
                    : "border-t border-dashed border-white/5"
                }`}
              />
            ))}

            {positioned.map((block) => (
              <TimeBlock
                key={block.task.id}
                task={block.task}
                top={block.top}
                height={block.height}
                lane={block.lane}
                laneCount={block.laneCount}
                active={block.task.id === activeTaskId}
                onSelect={() =>
                  setActiveTask(
                    block.task.id === activeTaskId ? null : block.task.id,
                  )
                }
                onEdit={() =>
                  openTaskDialog({ task: block.task, prefill: null })
                }
              />
            ))}

            {nowTop !== null && (
              <div
                className="pointer-events-none absolute inset-x-0 z-20"
                style={{ top: nowTop }}
                aria-hidden="true"
              >
                <div className="relative h-px bg-orange-400/80">
                  <span className="absolute -left-1 -top-[3px] block h-1.5 w-1.5 rounded-full bg-orange-400" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
