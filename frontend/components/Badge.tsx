"use client";

import Tooltip from "./Tooltip";

export type BadgeVariant = "status" | "priority" | "role";

interface BadgeProps {
  variant: BadgeVariant;
  value: string;
  context?: "project" | "task";
}

/**
 * Normalizes input value for robust mapping.
 * This ensures variants like "TODO", "To-Do", "to_do" all map to the same badge.
 */
const normalize = (val: string) =>
  val.toUpperCase().replace(/[-_]/g, "").replace(/\s+/g, "");

/* -------------------------------------------------------------------------- */
/*  Tones (flat, solid colors, light + dark handled with Tailwind variants)    */
/* -------------------------------------------------------------------------- */

type ToneName =
  | "slate"
  | "zinc"
  | "blue"
  | "indigo"
  | "violet"
  | "purple"
  | "amber"
  | "orange"
  | "red"
  | "emerald"
  | "teal";

const TONES: Record<ToneName, string> = {
  slate:
    "bg-slate-100 text-slate-700 ring-slate-300/70 dark:bg-slate-400/10 dark:text-slate-300 dark:ring-slate-400/25",
  zinc: "bg-zinc-100 text-zinc-700 ring-zinc-300/70 dark:bg-zinc-400/10 dark:text-zinc-300 dark:ring-zinc-400/25",
  blue: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/25",
  indigo:
    "bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-400/25",
  violet:
    "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/25",
  purple:
    "bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-400/25",
  amber:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/25",
  orange:
    "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-400/25",
  red: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/25",
  emerald:
    "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/25",
  teal: "bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-400/25",
};

const DOTS: Record<ToneName, string> = {
  slate: "bg-slate-400 dark:bg-slate-400",
  zinc: "bg-zinc-500 dark:bg-zinc-400",
  blue: "bg-blue-500 dark:bg-blue-400",
  indigo: "bg-indigo-500 dark:bg-indigo-400",
  violet: "bg-violet-500 dark:bg-violet-400",
  purple: "bg-purple-500 dark:bg-purple-400",
  amber: "bg-amber-500 dark:bg-amber-400",
  orange: "bg-orange-500 dark:bg-orange-400",
  red: "bg-red-500 dark:bg-red-400",
  emerald: "bg-emerald-500 dark:bg-emerald-400",
  teal: "bg-teal-500 dark:bg-teal-400",
};

/* -------------------------------------------------------------------------- */
/*  Status                                                                     */
/* -------------------------------------------------------------------------- */

const STATUS: Record<
  string,
  { label: string; tone: ToneName; hollow?: boolean }
> = {
  // Task statuses
  NEW: { label: "New", tone: "purple", hollow: true },
  INPROGRESS: { label: "In Progress", tone: "blue" },
  REVIEWPENDING: { label: "Review Pending", tone: "indigo" },
  REVIEWINPROGRESS: { label: "Review In Progress", tone: "violet" },
  TESTINGFAILED: { label: "Testing Failed", tone: "orange" },
  DEPLOYMENTPENDING: { label: "Deployment Pending", tone: "amber" },
  ONHOLD: { label: "On Hold", tone: "zinc" },
  CANCELLED: { label: "Cancelled", tone: "red" },
  CLOSED: { label: "Closed", tone: "teal" },
  COMPLETED: { label: "Completed", tone: "emerald" },

  // Project statuses
  ACTIVE: { label: "Active", tone: "teal" },
  COMPLETE: { label: "Completed", tone: "emerald" },
  REVOKED: { label: "Revoked", tone: "red" },
  DELETED: { label: "Deleted", tone: "red" },
};

const PROJECT_TOOLTIPS: Record<string, string> = {
  ACTIVE: "Project is currently active and work is in progress.",
  ONHOLD: "Project is temporarily paused and awaiting further action.",
  REVOKED: "Project has been revoked and is no longer active.",
  COMPLETED: "Project has been successfully completed.",
  COMPLETE: "Project has been successfully completed.",
  DELETED: "Project has been deleted.",
};

const TASK_TOOLTIPS: Record<string, string> = {
  NEW: "Task is newly created and waiting to be started.",
  INPROGRESS: "Task is currently being worked on by the assignee.",
  REVIEWPENDING: "Task implementation is complete and waiting for review.",
  REVIEWINPROGRESS: "Task is currently under review.",
  TESTINGFAILED: "Task did not pass testing and needs rework.",
  DEPLOYMENTPENDING: "Task has passed review and is awaiting deployment.",
  ONHOLD: "Task is temporarily paused and awaiting further action.",
  CANCELLED: "Task has been cancelled and will not proceed further.",
  COMPLETED: "Task is complete but yet to be closed.",
  CLOSED: "Task is complete and has been closed.",
};

/** Statuses that only make sense for projects when no explicit context is given. */
const PROJECT_KEYS = new Set([
  "ACTIVE",
  "ONHOLD",
  "REVOKED",
  "COMPLETED",
  "COMPLETE",
  "DELETED",
]);

const STATUS_CHIP =
  "inline-flex h-6 w-full cursor-default select-none items-center justify-center gap-1.5 " +
  "whitespace-nowrap rounded-md px-2.5 text-xs font-semibold leading-none ring-1 ring-inset " +
  "transition duration-150 hover:brightness-95 dark:hover:brightness-125";

/* -------------------------------------------------------------------------- */
/*  Priority (plain text + level bars, no box)                                 */
/* -------------------------------------------------------------------------- */

const PRIORITY: Record<string, { label: string; level: number; text: string }> =
  {
    CRITICAL: {
      label: "Critical",
      level: 4,
      text: "text-red-600 dark:text-red-400",
    },
    HIGH: {
      label: "High",
      level: 3,
      text: "text-orange-500 dark:text-orange-400",
    },
    MEDIUM: {
      label: "Medium",
      level: 2,
      text: "text-yellow-600 dark:text-yellow-400",
    },
    LOW: { label: "Low", level: 1, text: "text-slate-500 dark:text-slate-400" },
  };

const PRIORITY_FALLBACK = {
  level: 0,
  text: "text-slate-500 dark:text-slate-400",
};

function PriorityBars({ level }: { level: number }) {
  return (
    <svg
      viewBox="0 0 11 12"
      aria-hidden="true"
      className="h-3 w-[11px] shrink-0"
    >
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * 3}
          y={9 - i * 3}
          width="2"
          height={3 + i * 3}
          rx="0.7"
          fill="currentColor"
          opacity={i < level ? 1 : 0.22}
        />
      ))}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Role                                                                       */
/* -------------------------------------------------------------------------- */

const ROLE: Record<string, { label: string; tone: ToneName }> = {
  SUPERADMIN: { label: "Super Admin", tone: "purple" },
  PROJECTMANAGER: { label: "Project Manager", tone: "blue" },
  RESOURCE: { label: "Resource", tone: "slate" },
};

const ROLE_CHIP =
  "inline-flex h-6 min-w-[112px] max-w-full cursor-default select-none items-center justify-center " +
  "whitespace-nowrap rounded-md px-2.5 text-xs font-medium leading-none ring-1 ring-inset";

/* -------------------------------------------------------------------------- */
/*  Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function Badge({ variant, value, context }: BadgeProps) {
  const key = normalize(value);

  if (variant === "status") {
    const config = STATUS[key];
    const tone: ToneName = config?.tone ?? "slate";
    const label = config?.label ?? value;

    const isProject =
      context === "project" || (context !== "task" && PROJECT_KEYS.has(key));
    const tooltipText = (isProject ? PROJECT_TOOLTIPS : TASK_TOOLTIPS)[key];

    const chip = (
      <span className={`${STATUS_CHIP} ${TONES[tone]}`}>
        <span
          aria-hidden="true"
          className={`box-border h-1.5 w-1.5 shrink-0 rounded-full ${
            config?.hollow
              ? "border-[1.5px] border-current opacity-70"
              : DOTS[tone]
          }`}
        />
        <span className="truncate">{label}</span>
      </span>
    );

    return tooltipText ? <Tooltip text={tooltipText}>{chip}</Tooltip> : chip;
  }

  if (variant === "priority") {
    const config = PRIORITY[key];
    const { level, text } = config ?? PRIORITY_FALLBACK;
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-semibold leading-none ${text}`}
      >
        <PriorityBars level={level} />
        {config?.label ?? value}
      </span>
    );
  }

  // role
  const config = ROLE[key];
  const tone: ToneName = config?.tone ?? "slate";
  return (
    <span className={`${ROLE_CHIP} ${TONES[tone]}`}>
      {config?.label ?? value}
    </span>
  );
}
