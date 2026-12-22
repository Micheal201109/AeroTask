"use client";

import { useEffect, useState } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * Hand-formatted so AM/PM is uppercase and consistent with the timeline
 * labels, regardless of the browser locale.
 */
function formatClockTime(
  hours: number,
  minutes: number,
  seconds: number,
  format: "12h" | "24h",
): string {
  if (format === "24h") {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${pad(minutes)}:${pad(seconds)} ${suffix}`;
}

/**
 * Current local date + time, ticking every second. The stored value is
 * always 24-hour data; this only changes how it is displayed.
 * Rendered after mount to avoid SSR mismatches; uses the browser's local
 * timezone only (nothing hard-coded).
 */
export function Clock() {
  const { settings } = useWorkspace();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const id = window.setInterval(update, 1_000);
    return () => window.clearInterval(id);
  }, []);

  const dateLabel = now
    ? now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "";
  const timeLabel = now
    ? formatClockTime(
        now.getHours(),
        now.getMinutes(),
        now.getSeconds(),
        settings.clockFormat,
      )
    : "";

  return (
    <div className="text-right">
      <p className="text-sm text-slate-300">{dateLabel || "\u00A0"}</p>
      <p className="font-mono text-lg font-medium tabular-nums text-sky-300/90">
        {timeLabel || "\u00A0"}
      </p>
    </div>
  );
}
