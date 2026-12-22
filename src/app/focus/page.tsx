"use client";

import { AppHeader } from "@/components/layout/AppHeader";
import { SkyAtmosphere } from "@/components/ui/SkyAtmosphere";
import { PomodoroTimer } from "@/components/pomodoro/PomodoroTimer";
import { FocusStats } from "@/components/stats/FocusStats";

const cardClass =
  "rounded-xl border border-white/10 bg-slate-900/70 p-5 shadow-lg shadow-black/20";

/**
 * The Focus module — Pomodoro/Stopwatch timer (prepared by the Active
 * Task) plus the statistics recorded from completed sessions.
 */
export default function FocusPage() {
  return (
    <div className="min-h-screen">
      <SkyAtmosphere />

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <AppHeader />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="focus-timer-heading" className={cardClass}>
            <div className="mb-4">
              <h2
                id="focus-timer-heading"
                className="text-base font-semibold text-white"
              >
                Focus
              </h2>
              <p className="text-xs text-slate-500">
                Pomodoro timer or stopwatch — activated tasks prepare the
                timer automatically
              </p>
            </div>
            <PomodoroTimer />
          </section>

          <section aria-labelledby="focus-stats-heading" className={cardClass}>
            <div className="mb-4">
              <h2
                id="focus-stats-heading"
                className="text-base font-semibold text-white"
              >
                Focus statistics
              </h2>
              <p className="text-xs text-slate-500">
                Based only on focus sessions recorded in this browser
              </p>
            </div>
            <FocusStats />
          </section>
        </div>
      </main>
    </div>
  );
}
