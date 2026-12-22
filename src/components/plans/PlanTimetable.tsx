"use client";

import type { Plan } from "@/types";
import { formatTimeValue, parseTime } from "@/lib/time";

/**
 * Morning / Afternoon / Night bands. A task belongs to the band its
 * start time falls in: before 12:00, 12:00–17:59, or 18:00 onwards.
 */
const BANDS = [
  { id: "morning", label: "Morning", from: 0, to: 12 * 60 },
  { id: "afternoon", label: "Afternoon", from: 12 * 60, to: 18 * 60 },
  { id: "night", label: "Night", from: 18 * 60, to: 24 * 60 },
] as const;

/**
 * Weekly timetable blueprint of a plan. Columns are the seven days (in
 * the user's week order); rows are split into Morning, Afternoon and
 * Night. Always renders the three bands, even when the plan is empty.
 */
export function PlanTimetable({
  plan,
  dayLabels,
}: {
  plan: Plan;
  dayLabels: string[];
}) {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-white/10">
      <table className="w-full min-w-[620px] border-collapse text-left text-[11px]">
        <caption className="sr-only">
          Weekly timetable for the plan {plan.title}: morning, afternoon
          and night
        </caption>
        <thead>
          <tr className="bg-white/5 text-slate-400">
            <th
              scope="col"
              className="w-16 px-2 py-1.5 text-[10px] font-medium uppercase tracking-wide"
            >
              Time
            </th>
            {dayLabels.map((day) => (
              <th
                key={day}
                scope="col"
                className="px-2 py-1.5 text-[10px] font-medium uppercase tracking-wide"
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        {BANDS.map((band) => {
          const bandItems = plan.items.filter((item) => {
            const minutes = parseTime(item.start);
            return minutes !== null && minutes >= band.from && minutes < band.to;
          });
          const starts = [...new Set(bandItems.map((item) => item.start))].sort(
            (a, b) => (parseTime(a) ?? 0) - (parseTime(b) ?? 0),
          );
          return (
            <tbody key={band.id}>
              <tr className="border-t border-white/10 bg-sky-500/5">
                <th
                  scope="colgroup"
                  colSpan={dayLabels.length + 1}
                  className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300"
                >
                  {band.label}
                </th>
              </tr>
              {starts.length === 0 ? (
                <tr className="border-t border-white/5">
                  <td
                    colSpan={dayLabels.length + 1}
                    className="px-2 py-2 text-[10px] text-slate-600"
                  >
                    Nothing planned in the {band.label.toLowerCase()} yet.
                  </td>
                </tr>
              ) : (
                starts.map((start) => (
                  <tr key={start} className="border-t border-white/5 align-top">
                    <th
                      scope="row"
                      className="whitespace-nowrap px-2 py-1.5 font-normal text-slate-500"
                    >
                      {formatTimeValue(start)}
                    </th>
                    {dayLabels.map((day, dayIndex) => {
                      const items = bandItems.filter(
                        (item) => item.day === dayIndex && item.start === start,
                      );
                      return (
                        <td key={day} className="px-1.5 py-1.5">
                          {items.length === 0 ? (
                            <span
                              className="block h-6 rounded bg-white/[0.02]"
                              aria-hidden="true"
                            />
                          ) : (
                            <ul className="space-y-1">
                              {items.map((item, index) => (
                                <li
                                  key={index}
                                  title={item.description ?? undefined}
                                  className="rounded border border-sky-400/30 bg-sky-500/10 px-1.5 py-1"
                                >
                                  <span className="block truncate font-medium text-sky-100">
                                    {item.title || "Untitled"}
                                  </span>
                                  <span className="block truncate text-[10px] text-sky-200/70">
                                    {formatTimeValue(item.start)} –{" "}
                                    {formatTimeValue(item.end)}
                                  </span>
                                  {item.description && (
                                    <span className="block truncate text-[10px] text-slate-300">
                                      {item.description}
                                    </span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
