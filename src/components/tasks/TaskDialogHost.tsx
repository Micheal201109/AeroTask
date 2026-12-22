"use client";

import { useWorkspace } from "@/context/WorkspaceContext";
import { TaskDialog } from "./TaskDialog";

/**
 * Renders the app's single shared task editor once at the layout level,
 * so any module (Task Home, Calendar, and anything added later) can open
 * it via openTaskDialog() — there is exactly one dialog instance.
 */
export function TaskDialogHost() {
  const { taskDialog } = useWorkspace();
  if (taskDialog === null) return null;
  return <TaskDialog request={taskDialog} />;
}
