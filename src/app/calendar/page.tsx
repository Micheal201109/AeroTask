"use client";

import { useEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import {
  CalendarPanel,
  type CalendarView,
} from "@/components/calendar/CalendarPanel";
import { useWorkspace } from "@/context/WorkspaceContext";

/**
 * The Calendar module — AeroTask's large calendar interface with Daily,
 * Weekly, Monthly, and Yearly views over the same task records. Monthly
 * date clicks open the Daily view inside this module (Task Home is never
 * replaced).
 */
export default function CalendarPage() {
  const [view, setView] = useState<CalendarView>("day");
  const { settings } = useWorkspace();

  // Open on the user's default view once settings load; later manual
  // toggles are left alone.
  const lastAppliedView = useRef<CalendarView | null>(null);
  useEffect(() => {
    if (settings.defaultCalendarView === lastAppliedView.current) return;
    lastAppliedView.current = settings.defaultCalendarView;
    setView(settings.defaultCalendarView);
  }, [settings.defaultCalendarView]);

  const viewDescription =
    view === "day"
      ? `Full 24 hours · ${settings.timelineInterval}-minute grid · exact task times`
      : view === "week"
        ? `${
            settings.weekStartsOn === "monday"
              ? "Monday – Sunday"
              : "Sunday – Saturday"
          } · one column per day`
        : view === "month"
          ? "Month overview · click a day to open its Daily view"
          : "Year overview · click a month to open Monthly";

  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        <section className="rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-white">Calendar</h2>
            <p className="text-xs text-slate-500">{viewDescription}</p>
          </div>
          <CalendarPanel view={view} onViewChange={setView} />
        </section>
      </main>
    </div>
  );
}
