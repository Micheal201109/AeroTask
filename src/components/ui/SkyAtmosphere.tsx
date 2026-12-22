"use client";

import { useEffect } from "react";
import { useWorkspace } from "@/context/WorkspaceContext";
import type { SkyTheme } from "@/types";

type SkyPhase = "dawn" | "day" | "dusk" | "night";

function skyPhaseFor(hour: number): SkyPhase {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 21) return "dusk";
  return "night";
}

/** Which fixed sky each predefined theme paints. */
const THEME_PHASE: Record<Exclude<SkyTheme, "auto">, SkyPhase> = {
  sky: "day",
  sunrise: "dawn",
  sunset: "dusk",
  night: "night",
};

/**
 * Sets `<html data-sky="...">` so the page background matches the selected
 * theme. "auto" (the default) follows the time of day — the app's original
 * behaviour — re-checking every minute; fixed themes are applied once.
 */
export function SkyAtmosphere() {
  const { theme } = useWorkspace();

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.sky =
        theme === "auto"
          ? skyPhaseFor(new Date().getHours())
          : THEME_PHASE[theme];
    };
    apply();
    if (theme !== "auto") return; // fixed theme: no clock needed
    const id = window.setInterval(apply, 60_000);
    return () => window.clearInterval(id);
  }, [theme]);

  return null;
}
