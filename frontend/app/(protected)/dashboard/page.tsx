"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock3,
  FolderKanban,
  ListTodo,
  Minus,
  Plus,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";

import { useRouter } from "next/navigation";

import { callBackend } from "@/lib/helpers";
import { mapTask } from "@/lib/api";
import { useRole } from "@/lib/RoleContext";
import type {
  CompletionTrendItem,
  EmployeeDistributionItem,
  TimelinessStats,
} from "@/lib/types";

import LoadingOverlay from "@/components/LoadingOverlay";
import Badge from "@/components/Badge";
import Link from "next/link";

interface DashboardPayload {
  is_admin?: boolean;

  totals?: {
    projects?: number;
    active_projects?: number;
    tasks: number;
    users?: number;
  };

  status_counts?: Record<string, number>;
  category_counts?: Record<string, number>;
  project_status_counts?: Record<string, number>;

  stuck_in_testing?: number;
  testing_failed?: number;

  // Fractional days, rounded to 1 decimal by the backend
  avg_duration?: number;
  avg_delay?: number;

  completion_trend?: CompletionTrendItem[];

  // open_total === open_on_track + open_delayed
  // (open_on_track includes open tasks with no planned date)
  timeliness_stats?: TimelinessStats;

  employee_distribution?: EmployeeDistributionItem[];

  overloaded_resources?: number;

  recent_tasks?: any[];

  weekly_glance?: {
    added: number;
    completed: number;
    currently_delayed: number;
    completed_late: number;
    net_backlog: number;
    on_time_rate: number | null;
    added_last_week: number;
    completed_last_week: number;
  };

  delay_counts?: {
    completed_delayed: number;
    active_delayed: number;
  };

  summary?: {
    total_tasks: number;
    completed_tasks: number;
    on_hold_tasks: number;
    open_tasks: number;
    delayed_tasks: number;
    completion_rate: number;
  };

  priority_counts?: {
    CRITICAL?: number;
    HIGH?: number;
    MEDIUM?: number;
    LOW?: number;
  };

  delivery_score?: {
    score: number;
    status: "HEALTHY" | "WATCH" | "AT_RISK";
    completion_rate: number;
    on_time_rate: number;
    backlog_health: number;
  };

  aging?: {
    days_0_7: number;
    days_8_15: number;
    days_16_30: number;
    days_30_plus: number;
  };
}

type StatusConfig = {
  key: string;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  border: string;
  text: string;
};

const STATUS_CONFIG: StatusConfig[] = [
  {
    key: "NEW",
    label: "New",
    shortLabel: "New",
    color: "#94a3b8",
    bg: "bg-slate-400",
    border: "border-slate-300 dark:border-slate-600",
    text: "text-slate-600 dark:text-slate-300",
  },
  {
    key: "IN_PROGRESS",
    label: "In Progress",
    shortLabel: "Progress",
    color: "#3b82f6",
    bg: "bg-blue-500",
    border: "border-blue-200 dark:border-blue-800",
    text: "text-blue-600 dark:text-blue-300",
  },
  {
    key: "REVIEW_PENDING",
    label: "Review Pending",
    shortLabel: "Review Pending",
    color: "#8b5cf6",
    bg: "bg-violet-500",
    border: "border-violet-200 dark:border-violet-800",
    text: "text-violet-600 dark:text-violet-300",
  },
  {
    key: "REVIEW_IN_PROGRESS",
    label: "Review In Progress",
    shortLabel: "Reviewing",
    color: "#a855f7",
    bg: "bg-purple-500",
    border: "border-purple-200 dark:border-purple-800",
    text: "text-purple-600 dark:text-purple-300",
  },
  {
    key: "TESTING_FAILED",
    label: "Testing Failed",
    shortLabel: "Failed",
    color: "#ef4444",
    bg: "bg-red-500",
    border: "border-red-200 dark:border-red-800",
    text: "text-red-600 dark:text-red-300",
  },
  {
    key: "DEPLOYMENT_PENDING",
    label: "Deployment Pending",
    shortLabel: "Deploy",
    color: "#f59e0b",
    bg: "bg-amber-500",
    border: "border-amber-200 dark:border-amber-800",
    text: "text-amber-600 dark:text-amber-300",
  },
  {
    key: "COMPLETED",
    label: "Completed",
    shortLabel: "Completed",
    color: "#22c55e",
    bg: "bg-green-500",
    border: "border-green-200 dark:border-green-800",
    text: "text-green-600 dark:text-green-300",
  },
  {
    key: "CLOSED",
    label: "Closed",
    shortLabel: "Closed",
    color: "#14b8a6",
    bg: "bg-teal-500",
    border: "border-teal-200 dark:border-teal-800",
    text: "text-teal-600 dark:text-teal-300",
  },

  {
    key: "ON_HOLD",
    label: "On Hold",
    shortLabel: "Hold",
    color: "#64748b",
    bg: "bg-slate-500",
    border: "border-slate-300 dark:border-slate-600",
    text: "text-slate-600 dark:text-slate-300",
  },
];

const EMPTY_TIMELINESS: TimelinessStats = {
  open_total: 0,
  open_on_track: 0,
  open_delayed: 0,
  completed_on_time: 0,
  completed_late: 0,
};

/** Format a day count from the backend (may be fractional / missing). */
function formatDays(value: number | undefined | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) {
    return "0d";
  }
  return `${Number.isInteger(value) ? value : value.toFixed(1)}d`;
}

function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?";

  const colors = [
    "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 border-teal-200 dark:border-teal-800",
    "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 border-purple-200 dark:border-purple-800",
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800",
  ];

  const hash = name
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);

  const colorClass = colors[hash % colors.length];

  const sizeClass = size === "sm" ? "h-6 w-6 text-[9px]" : "h-8 w-8 text-xs";

  return (
    <div
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full border font-bold ${sizeClass} ${colorClass}`}
    >
      {initials}
    </div>
  );
}

function MetricCard({
  label,
  value,
  description,
  icon: Icon,
  iconClass,
  onClick,
}: {
  label: string;
  value: string | number;
  description?: string;
  icon: typeof Activity;
  iconClass: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      onKeyDown={(e) => {
        if (interactive && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick?.();
        }
      }}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all dark:border-slate-800 dark:bg-slate-900 ${
        interactive
          ? "cursor-pointer hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:hover:border-slate-700"
          : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
            {label}
          </p>

          <p className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>

          {description && (
            <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
              {description}
            </p>
          )}
        </div>

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

const chartTooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  color: "#0f172a",
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.12)",
  fontSize: "11px",
};

const chartTooltipLabelStyle = {
  color: "#0f172a",
  fontWeight: 700,
  marginBottom: 4,
};

const chartTooltipItemStyle = {
  color: "#334155",
  fontWeight: 600,
};

export default function DashboardPage() {
  const { currentUser } = useRole();
  const [data, setData] = useState<DashboardPayload>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const { data: res } = await callBackend("dashboard/");

        if (cancelled) return;

        if (res.status) {
          setData((res.data as DashboardPayload) || {});
        } else {
          setError("Couldn't load dashboard data.");
        }
      } catch (err) {
        console.error("Dashboard fetch failed:", err);
        if (!cancelled) setError("Couldn't load dashboard data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const statusCounts = useMemo(
    () => data.status_counts || {},
    [data.status_counts],
  );

  const totalTasks = data.totals?.tasks ?? 0;

  const closedCount = statusCounts.CLOSED ?? 0;
  const completedCount = statusCounts.COMPLETED ?? 0;
  const reviewInProgressCount =
    data.stuck_in_testing ?? statusCounts.REVIEW_IN_PROGRESS ?? 0;
  const testingFailedCount =
    data.testing_failed ?? statusCounts.TESTING_FAILED ?? 0;

  const timeliness = useMemo<TimelinessStats>(
    () => data.timeliness_stats || EMPTY_TIMELINESS,
    [data.timeliness_stats],
  );

  // Use the backend's open count so every "open" number reconciles
  // (open_total === open_on_track + open_delayed).
  const activeTaskCount = timeliness.open_total;

  const onTrackRatio =
    timeliness.open_total > 0
      ? timeliness.open_on_track / timeliness.open_total
      : 0;
  const onTrackPercent = Math.round(onTrackRatio * 100);

  const recentTasks = useMemo(
    () => (data.recent_tasks || []).map((task) => mapTask(task)),
    [data.recent_tasks],
  );

  const weekly = data.weekly_glance;
  const netBacklog = weekly?.net_backlog ?? 0;

  const projectStatusCounts = data.project_status_counts || {};

  const activeProjects = projectStatusCounts.ACTIVE ?? 0;
  const onHoldProjects = projectStatusCounts.ON_HOLD ?? 0;
  const completedProjects = projectStatusCounts.COMPLETED ?? 0;
  const revokedProjects = projectStatusCounts.REVOKED ?? 0;

  const totalProjects =
    data.totals?.projects ??
    activeProjects + onHoldProjects + completedProjects + revokedProjects;

  const summary = data.summary;

  const completionRate = summary?.completion_rate ?? 0;

  const criticalTasks = data.priority_counts?.CRITICAL ?? 0;

  const highPriorityTasks = data.priority_counts?.HIGH ?? 0;

  const deliveryScore = data.delivery_score?.score ?? 0;

  const deliveryStatus = data.delivery_score?.status ?? "AT_RISK";

  // Backend does not guarantee ordering: worst delays first, then workload.
  const employees = useMemo(
    () =>
      [...(data.employee_distribution || [])].sort(
        (a, b) =>
          b.performance - a.performance ||
          b.completed - a.completed ||
          a.name.localeCompare(b.name),
      ),
    [data.employee_distribution],
  );

  const trendData = useMemo(() => {
    const raw = data.completion_trend || [];

    return raw.map((item, index) => {
      const parts = item.date.split("-");

      const parsedDate = new Date(
        Number(parts[0]),
        Number(parts[1]) - 1,
        Number(parts[2]),
      );

      const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

      const label =
        index === raw.length - 1
          ? "Today"
          : Number.isNaN(parsedDate.getTime())
            ? item.date.substring(5)
            : weekdays[parsedDate.getDay()];

      return {
        ...item,
        label,
      };
    });
  }, [data.completion_trend]);

  const categoryData = useMemo(() => {
    const counts = data.category_counts || {};

    return [
      {
        name: "Bug",
        value: counts.BUG ?? 0,
        color: "#ef4444",
      },
      {
        name: "New Dev",
        value: counts.NEW_DEVELOPMENT ?? 0,
        color: "#3b82f6",
      },
      {
        name: "Rework",
        value: counts.REWORK ?? 0,
        color: "#f59e0b",
      },
      {
        name: "Minor",
        value: counts.MINOR_CHANGE ?? 0,
        color: "#10b981",
      },
      {
        name: "Proposal",
        value: counts.PROPOSAL ?? 0,
        color: "#a2dc3d",
      },
      {
        name: "Testing",
        value: counts.SECURITY_TESTING ?? 0,
        color: "#cc3ddc",
      },
      {
        name: "Reporting",
        value: counts.REPORTING ?? 0,
        color: "#3dcfdc",
      },
      {
        name: "Research",
        value: counts.RESEARCH ?? 0,
        color: "#dc973d",
      },
      {
        name: "Doc",
        value: counts.DOCUMENTATION ?? 0,
        color: "#dc3d6d",
      },
      {
        name: "Design",
        value: counts.DESIGN ?? 0,
        color: "#573ddc",
      },
    ];
  }, [data.category_counts]);

  const statusData = useMemo(() => {
    return STATUS_CONFIG.map((status) => ({
      ...status,
      value: statusCounts[status.key] ?? 0,
    })).filter((status) => status.value > 0);
  }, [statusCounts]);

  // Denominator for the pipeline bar: sum of the segments actually drawn,
  // so the bar always fills exactly 100% even if the backend returns a
  // status we don't have a config for.
  const pipelineTotal = useMemo(
    () => statusData.reduce((sum, status) => sum + status.value, 0),
    [statusData],
  );

  const firstName = currentUser?.name?.trim().split(/\s+/)[0] || "there";

  if (loading) {
    return <LoadingOverlay />;
  }

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#00338d] dark:text-blue-400" />

            <span className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
              Operations Dashboard
            </span>
          </div>

          <h1 className="mt-1 text-xl font-black tracking-tight text-slate-900 dark:text-white">
            Hi, {firstName} 👋
          </h1>

          <p className="mt-0.5 text-xs font-medium text-slate-400 dark:text-slate-500">
            Here&apos;s what&apos;s happening across your work today.
          </p>
        </div>

        <button
          onClick={() => router.push("/tasks/add")}
          className="cursor-pointer flex items-center justify-center gap-1.5 rounded-lg bg-[#00338d] px-3.5 py-2 text-xs font-bold text-white shadow-md transition-all hover:scale-[1.02] hover:bg-[#002266] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          New Task
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between"
        >
          <span className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error} The numbers below may be empty or out of date.
          </span>

          <button
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-bold text-red-700 transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-transparent dark:text-red-300 dark:hover:bg-red-900/40"
          >
            Retry
          </button>
        </div>
      )}

      {/* Delivery Command Center */}
      <div className="rounded-xl border border-slate-200 bg-gradient-to-r from-[#00338d] to-[#0b286e] p-4 text-white shadow-sm dark:border-slate-800">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-[14px] font-black uppercase tracking-[0.14em] text-blue-200">
              Delivery Command Center
            </p>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-100">
              <span>{totalTasks} Tasks</span>
              <span>•</span>
              <span>{activeTaskCount} Open</span>
              <span>•</span>
              <span className="text-red-200">
                {timeliness.open_delayed} Delayed
              </span>
              <span>•</span>
              <span className="text-amber-200">
                {summary?.on_hold_tasks ?? 0} On Hold
              </span>
              <span>•</span>
              <span>{activeProjects} Projects</span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-4xl font-black leading-none">
              {Math.round(deliveryScore)}%
            </p>

            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
              Delivery Score
            </p>

            <span
              className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-black ${
                deliveryStatus === "HEALTHY"
                  ? "bg-emerald-100 text-emerald-700"
                  : deliveryStatus === "WATCH"
                    ? "bg-yellow-100 text-yellow-700"
                    : "bg-red-100 text-red-700"
              }`}
            >
              {deliveryStatus === "HEALTHY"
                ? "🟢 Healthy"
                : deliveryStatus === "WATCH"
                  ? "🟡 Watch"
                  : "🔴 At Risk"}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-white"
              style={{
                width: `${deliveryScore}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid gap-3 grid-cols-6">
        <MetricCard
          label="Open"
          value={activeTaskCount}
          description={`of ${totalTasks} total`}
          icon={ListTodo}
          iconClass="bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-300"
          onClick={() => router.push("/tasks")}
        />

        <MetricCard
          label="Closed"
          value={`${closedCount + completedCount}`}
          description={`of ${totalTasks} total`}
          icon={CheckCircle2}
          iconClass="bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300"
        />

        <MetricCard
          label="Delayed"
          value={`${timeliness.open_delayed}/${activeTaskCount}`}
          description={`${timeliness.open_on_track} open on track`}
          icon={AlertCircle}
          iconClass="bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300"
          onClick={() => router.push("/tasks?overdue=true")}
        />

        <MetricCard
          label="On Hold"
          value={summary?.on_hold_tasks ?? 0}
          description={`${timeliness.open_on_track} open on track`}
          icon={Clock3}
          iconClass="bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300"
          onClick={() => router.push("/tasks?status=ON_HOLD")}
        />

        <MetricCard
          label="Projects"
          value={activeProjects}
          description={`${totalProjects} total`}
          icon={FolderKanban}
          iconClass="bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300"
          onClick={() => router.push("/projects")}
        />

        <MetricCard
          label="Net Backlog"
          value={netBacklog > 0 ? `+${netBacklog}` : netBacklog}
          description={
            netBacklog > 0
              ? "Backlog growing"
              : netBacklog < 0
                ? "Backlog shrinking"
                : "Backlog stable"
          }
          icon={
            netBacklog > 0 ? TrendingUp : netBacklog < 0 ? TrendingDown : Minus
          }
          iconClass={
            netBacklog > 0
              ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300"
              : netBacklog < 0
                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
                : "bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          }
        />

        {/* <MetricCard
          label="Avg. Delay"
          value={formatDays(data.avg_delay)}
          description="Across overdue tasks"
          icon={Clock3}
          iconClass="bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300"
        />

        <MetricCard
          label="Avg. Duration"
          value={formatDays(data.avg_duration)}
          description="Start → closure"
          icon={Gauge}
          iconClass="bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-300"
        />

        <MetricCard
          label="On-Time Rate"
          value={onTimeRate === null ? "—" : `${onTimeRate}%`}
          description="Completed this week"
          icon={Target}
          iconClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-300"
        /> */}

        {/* <MetricCard
          label="Priority Tasks"
          value={`${highPriorityTasks + criticalTasks}/${activeTaskCount}`}
          description="Important open tasks"
          icon={AlertCircle}
          iconClass="bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300"
        /> */}

        {/* <MetricCard
          label="Critical"
          value={criticalTasks}
          description="Needs immediate attention"
          icon={Rocket}
          iconClass="bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300"
        /> */}

        {/* <MetricCard
          label="Risk Score"
          value={`${deliveryRisk}/100`}
          description={`${deliveryRiskLevel} RISK`}
          icon={AlertCircle}
          iconClass="bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-300"
        />

        <MetricCard
          label="Forecast"
          value={forecastDays == null ? "—" : `${forecastDays}d`}
          description={
            velocity == null
              ? "No forecast available"
              : `${velocity.toFixed(1)} tasks/day`
          }
          icon={Gauge}
          iconClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300"
        /> */}
      </div>

      {/* Task Status */}
      <div className="grid grid-cols-12 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em] text-slate-900 dark:text-white">
                Task Pipeline
              </h2>

              <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                Current distribution by workflow stage
              </p>
            </div>

            <span className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-[#00338d] dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
              {totalTasks} Total
            </span>
          </div>

          <div className="flex h-8 w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            {statusData.map((status) => (
              <button
                key={status.key}
                onClick={() => router.push(`/tasks?status=${status.key}`)}
                style={{
                  width:
                    pipelineTotal > 0
                      ? `${(status.value / pipelineTotal) * 100}%`
                      : "0%",
                }}
                className={`${status.bg} flex min-w-0 items-center justify-center px-1 text-[10px] font-bold text-white transition-opacity hover:opacity-80`}
                title={`${status.label}: ${status.value}`}
              >
                {status.value >= 2 ? status.value : ""}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
            {STATUS_CONFIG.map((status) => {
              const count = statusCounts[status.key] ?? 0;

              return (
                <button
                  key={status.key}
                  onClick={() => router.push(`/tasks?status=${status.key}`)}
                  className="flex min-w-0 items-center gap-1.5 text-left transition-opacity hover:opacity-70"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: status.color }}
                  />

                  <span className="truncate text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {status.shortLabel}
                  </span>

                  <span className="ml-auto text-[10px] font-black text-slate-800 dark:text-slate-200">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {totalTasks === 0 && (
            <div className="mt-3 rounded-lg bg-slate-50 py-3 text-center text-[10px] font-medium text-slate-400 dark:bg-slate-800/50">
              No active tasks available.
            </div>
          )}
        </div>

        {/* Risk Summary */}
        <div className="col-span-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                Risk Summary
              </h2>

              <p className="mt-0.5 text-[10px] text-slate-400">
                Delivery hotspots requiring attention
              </p>
            </div>

            <AlertCircle className="h-4 w-4 text-red-500" />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <button
              onClick={() => router.push("/tasks?priority=CRITICAL")}
              className="cursor-pointer flex w-full items-center justify-between p-1 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <span className="text-sm font-medium">Critical Tasks</span>
              <span className="text-lg font-black text-red-600 dark:text-red-400">
                {criticalTasks}
              </span>
            </button>

            <button
              onClick={() => router.push("/tasks?priority=HIGH")}
              className="cursor-pointer flex w-full items-center justify-between p-1 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <span className="text-sm font-medium">High Priority</span>
              <span className="text-lg font-black text-orange-600 dark:text-orange-400">
                {highPriorityTasks}
              </span>
            </button>

            <button
              onClick={() => router.push("/tasks?status=TESTING_FAILED")}
              className="cursor-pointer flex w-full items-center justify-between p-1 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <span className="text-sm font-medium">Failed Testing</span>
              <span className="text-lg font-black">{testingFailedCount}</span>
            </button>

            {data.is_admin && (
              <div className="flex items-center justify-between p-1">
                <span className="text-sm font-medium">Overloaded Users</span>
                <span className="text-lg font-black">
                  {data.overloaded_resources ?? 0}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* <div className="grid gap-4 grid-cols-5"> 
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 col-span-3">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Activity Trend
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Created vs completed · last 7 days
                </p>
              </div>

              <TrendingUp className="h-4 w-4 text-blue-500" />
            </div>

            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{
                    top: 5,
                    right: 5,
                    left: -25,
                    bottom: 0,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="createdGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#3b82f6"
                        stopOpacity={0.22}
                      />

                      <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>

                    <linearGradient
                      id="completedGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#14b8a6"
                        stopOpacity={0.18}
                      />

                      <stop offset="100%" stopColor="#14b8a6" stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    stroke="#e2e8f0"
                    className="dark:stroke-slate-700"
                  />

                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 9 }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 9 }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <ChartTooltip
                    contentStyle={chartTooltipStyle}
                    labelStyle={chartTooltipLabelStyle}
                    itemStyle={chartTooltipItemStyle}
                    cursor={{
                      stroke: "#cbd5e1",
                      strokeDasharray: "3 3",
                    }}
                  />

                  <Area
                    type="monotone"
                    dataKey="created"
                    name="Created"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#createdGradient)"
                  />

                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Completed"
                    stroke="#14b8a6"
                    strokeWidth={2}
                    fill="url(#completedGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-1 flex justify-center gap-5 text-[10px] font-semibold text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                Created
              </span>

              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-teal-500" />
                Completed
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Backlog Health
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Open work status
                </p>
              </div>

              <Clock3 className="h-4 w-4 text-amber-500" />
            </div>

            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 shrink-0">
                <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                  <path
                    d="M18 2.0845
                        a 15.9155 15.9155 0 0 1 0 31.831
                        a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    className="text-slate-100 dark:text-slate-800"
                  />

                  <path
                    d="M18 2.0845
                        a 15.9155 15.9155 0 0 1 0 31.831
                        a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeDasharray={`${onTrackRatio * 100}, 100`}
                    strokeLinecap="round"
                    className="text-teal-500"
                  />
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-black">{onTrackPercent}%</span>

                  <span className="text-[8px] font-bold uppercase text-slate-400">
                    on track
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <button
                  onClick={() => router.push("/tasks?overdue=false")}
                  className="flex w-full items-center justify-between text-left"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                    On Track
                  </span>

                  <span className="text-xs font-black">
                    {timeliness.open_on_track}
                  </span>
                </button>

                <button
                  onClick={() => router.push("/tasks?overdue=true")}
                  className="flex w-full items-center justify-between text-left"
                >
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-red-500" />
                    Delayed
                  </span>

                  <span className="text-xs font-black text-red-600 dark:text-red-400">
                    {timeliness.open_delayed}
                  </span>
                </button>

                <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-slate-400">
                      Total Open
                    </span>

                    <span className="text-xs font-black">
                      {timeliness.open_total}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                Weekly Glance
              </h2>

              <p className="mt-0.5 text-[10px] text-slate-400">
                Last 7 days compared with the previous week
              </p>
            </div>

            <Activity className="h-4 w-4 text-[#00338d] dark:text-blue-400" />
          </div>

          <div className="grid gap-3 grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Added
              </p>

              <p className="mt-1 text-lg font-black">{weekly?.added ?? 0}</p>

              <p className="text-[9px] font-medium text-slate-400">
                Last week: {weekly?.added_last_week ?? 0}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Completed
              </p>

              <p className="mt-1 text-lg font-black text-teal-600 dark:text-teal-400">
                {weekly?.completed ?? 0}
              </p>

              <p className="text-[9px] font-medium text-slate-400">
                Last week: {weekly?.completed_last_week ?? 0}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Net Backlog
              </p>

              <div className="mt-1 flex items-center gap-1.5">
                {netBacklog > 0 ? (
                  <TrendingUp className="h-4 w-4 text-red-500" />
                ) : netBacklog < 0 ? (
                  <TrendingDown className="h-4 w-4 text-teal-500" />
                ) : (
                  <Minus className="h-4 w-4 text-slate-400" />
                )}

                <p className="text-lg font-black">
                  {netBacklog > 0 ? `+${netBacklog}` : netBacklog}
                </p>
              </div>

              <p className="text-[9px] font-medium text-slate-400">
                {netBacklog > 0
                  ? "Backlog growing"
                  : netBacklog < 0
                    ? "Backlog shrinking"
                    : "Backlog steady"}
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                Late This Week
              </p>

              <p className="mt-1 text-lg font-black text-red-600 dark:text-red-400">
                {weekly?.completed_late ?? 0}
              </p>

              <p className="text-[9px] font-medium text-slate-400">
                {weekly?.currently_delayed ?? 0} currently delayed
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Priority Breakdown
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Open task priority distribution
                </p>
              </div>

              <Rocket className="h-4 w-4 text-red-500" />
            </div>

            <div className="space-y-3">
              {[
                {
                  label: "Critical",
                  count: data.priority_counts?.CRITICAL ?? 0,
                  color: "bg-red-500",
                },
                {
                  label: "High",
                  count: data.priority_counts?.HIGH ?? 0,
                  color: "bg-orange-500",
                },
                {
                  label: "Medium",
                  count: data.priority_counts?.MEDIUM ?? 0,
                  color: "bg-blue-500",
                },
                {
                  label: "Low",
                  count: data.priority_counts?.LOW ?? 0,
                  color: "bg-green-500",
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span>{item.label}</span>
                    <span className="font-bold">{item.count}</span>
                  </div>

                  <div className="h-2 rounded bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-2 rounded ${item.color}`}
                      style={{
                        width:
                          totalPriorityTasks > 0
                            ? `${(item.count / totalPriorityTasks) * 100}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Task Aging
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Open task age buckets
                </p>
              </div>

              <Clock3 className="h-4 w-4 text-amber-500" />
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex justify-between">
                <span>0-7 days</span>
                <span>{data.aging?.days_0_7 ?? 0}</span>
              </div>

              <div className="flex justify-between">
                <span>8-15 days</span>
                <span>{data.aging?.days_8_15 ?? 0}</span>
              </div>

              <div className="flex justify-between">
                <span>16-30 days</span>
                <span>{data.aging?.days_16_30 ?? 0}</span>
              </div>

              <div className="flex justify-between font-bold text-red-600">
                <span>30+ days</span>
                <span>{data.aging?.days_30_plus ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Quality Signals
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Review and testing workload
                </p>
              </div>

              <AlertCircle className="h-4 w-4 text-red-500" />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                onClick={() => router.push("/tasks?status=REVIEW_IN_PROGRESS")}
                className="cursor-pointer rounded-lg border border-purple-100 bg-purple-50 p-3 text-left transition hover:shadow-sm dark:border-purple-900/50 dark:bg-purple-900/20"
              >
                <p className="text-[9px] font-bold uppercase tracking-wider text-purple-500 dark:text-purple-300">
                  In Review
                </p>

                <p className="mt-1 text-xl font-black text-purple-700 dark:text-purple-200">
                  {reviewInProgressCount}
                </p>
              </button>

              <button
                onClick={() => router.push("/tasks?status=TESTING_FAILED")}
                className="cursor-pointer rounded-lg border border-red-100 bg-red-50 p-3 text-left transition hover:shadow-sm dark:border-red-900/50 dark:bg-red-900/20"
              >
                <p className="text-[9px] font-bold uppercase tracking-wider text-red-500 dark:text-red-300">
                  Failed Testing
                </p>

                <p className="mt-1 text-xl font-black text-red-700 dark:text-red-200">
                  {testingFailedCount}
                </p>
              </button>
            </div>
          </div>
        </div>

        {data.is_admin && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                  Project Portfolio
                </h2>

                <p className="mt-0.5 text-[10px] text-slate-400">
                  Current project lifecycle distribution
                </p>
              </div>

              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-[#00338d] dark:text-blue-400" />

                <span className="text-xs font-black">{totalProjects}</span>
              </div>
            </div>

            <div className="grid gap-2 grid-cols-4">
              {[
                {
                  label: "Active",
                  value: activeProjects,
                  color: "bg-green-500",
                  status: "Active",
                },
                {
                  label: "On Hold",
                  value: onHoldProjects,
                  color: "bg-amber-500",
                  status: "On+Hold",
                },
                {
                  label: "Completed",
                  value: completedProjects,
                  color: "bg-teal-500",
                  status: "Completed",
                },
                {
                  label: "Revoked",
                  value: revokedProjects,
                  color: "bg-red-500",
                  status: "Revoked",
                },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => router.push(`/projects?status=${item.status}`)}
                  className="rounded-lg border border-slate-100 p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
                      <span className={`h-2 w-2 rounded-full ${item.color}`} />

                      {item.label}
                    </span>

                    <span className="text-lg font-black">{item.value}</span>
                  </div>

                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{
                        width:
                          totalProjects > 0
                            ? `${(item.value / totalProjects) * 100}%`
                            : "0%",
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                Workflow Distribution
              </h2>

              <p className="mt-0.5 text-[10px] text-slate-400">
                Tasks by current stage
              </p>
            </div>

            <Rocket className="h-4 w-4 text-purple-500" />
          </div>

          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={statusData}
                layout="vertical"
                margin={{
                  top: 0,
                  right: 10,
                  left: 0,
                  bottom: 0,
                }}
              >
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  className="dark:stroke-slate-700"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  fontSize={9}
                />

                <YAxis
                  dataKey="shortLabel"
                  type="category"
                  width={58}
                  tickLine={false}
                  axisLine={false}
                  fontSize={9}
                />

                <ChartTooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={{
                    fill: "rgba(15, 23, 42, 0.04)",
                  }}
                />

                <Bar
                  dataKey="value"
                  name="Tasks"
                  radius={[0, 4, 4, 0]}
                  barSize={13}
                >
                  {statusData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                Task Categories
              </h2>

              <p className="mt-0.5 text-[10px] text-slate-400">
                Distribution by category
              </p>
            </div>

            <ListTodo className="h-4 w-4 text-blue-500" />
          </div>

          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{
                  top: 0,
                  right: 10,
                  left: -8,
                  bottom: 0,
                }}
              >
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 3"
                  stroke="#e2e8f0"
                  className="dark:stroke-slate-700"
                />

                <XAxis
                  type="number"
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  fontSize={9}
                />

                <YAxis
                  dataKey="name"
                  type="category"
                  tickLine={false}
                  axisLine={false}
                  fontSize={9}
                />

                <ChartTooltip
                  contentStyle={chartTooltipStyle}
                  labelStyle={chartTooltipLabelStyle}
                  itemStyle={chartTooltipItemStyle}
                  cursor={{
                    fill: "rgba(15, 23, 42, 0.04)",
                  }}
                />

                <Bar
                  dataKey="value"
                  name="Tasks"
                  radius={[0, 4, 4, 0]}
                  barSize={13}
                >
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div> */}

      {/* Employee distribution */}
      {data.is_admin && employees.length > 0 && (
        <div className="overflow-hidden rounded-xl col-span-2 border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
            <div>
              <h2 className="text-xs font-black uppercase tracking-[0.12em]">
                Team Performance
              </h2>

              <p className="mt-0.5 text-[10px] text-slate-400">
                Completion, timeliness and performance scoring
              </p>
            </div>

            <Users className="h-4 w-4 text-[#00338d] dark:text-blue-400" />
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#0b286e] text-white dark:bg-[#01061c]">
                <tr>
                  <th className="px-4 py-2.5">Resource</th>
                  <th className="px-3 py-2.5 text-center">Assigned</th>
                  <th className="px-3 py-2.5 text-center">Completed</th>
                  <th className="px-3 py-2.5 text-center">On Time</th>
                  <th className="px-3 py-2.5 text-center">Delayed</th>
                  <th className="px-3 py-2.5 text-center">On Hold</th>
                  <th className="px-4 py-2.5">Performance</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {employees.map((employee) => {
                  const band = employee.performance_band ?? "CRITICAL";

                  const bandConfig =
                    band === "EXCELLENT"
                      ? {
                          label: "🟢 Excellent",
                          bar: "bg-emerald-500",
                          badge:
                            "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
                        }
                      : band === "GOOD"
                        ? {
                            label: "🟡 Good",
                            bar: "bg-yellow-500",
                            badge:
                              "bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-300 dark:border-yellow-800",
                          }
                        : band === "NEEDS_ATTENTION"
                          ? {
                              label: "🟠 Needs Attention",
                              bar: "bg-orange-500",
                              badge:
                                "bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800",
                            }
                          : {
                              label: "🔴 Critical",
                              bar: "bg-red-500",
                              badge:
                                "bg-red-100 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
                            };

                  return (
                    <tr
                      key={employee.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar name={employee.name} size="sm" />

                          <div className="min-w-0">
                            <Link
                              href={`/tasks?assignee=${employee.id}`}
                              className="truncate text-[11px] font-bold hover:underline"
                            >
                              {employee.name}
                            </Link>

                            <p className="text-[9px] font-medium text-slate-400">
                              {employee.role}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-center font-bold">
                        {employee.assigned}
                      </td>

                      <td className="px-3 py-2.5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                        {employee.completed}
                      </td>

                      <td className="px-3 py-2.5 text-center font-semibold text-teal-600 dark:text-teal-400">
                        {employee.completed_on_time ?? 0}
                      </td>

                      <td
                        className={`px-3 py-2.5 text-center ${
                          employee.completed_delayed > 0
                            ? "font-black text-red-600 dark:text-red-400"
                            : "text-slate-400"
                        }`}
                      >
                        {employee.completed_delayed}
                      </td>

                      <td className="px-3 py-2.5 text-center font-bold text-amber-600 dark:text-amber-400">
                        {employee.on_hold ?? 0}
                      </td>

                      <td className="px-4 py-2.5">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                              <div
                                className={`h-full rounded-full transition-all ${bandConfig.bar}`}
                                style={{
                                  width: `${Math.min(
                                    employee.performance ?? 0,
                                    100,
                                  )}%`,
                                }}
                              />
                            </div>

                            <span
                              title={`Completion: ${employee.completion_rate?.toFixed?.(1) ?? 0}% | On Time: ${employee.on_time_rate?.toFixed?.(1) ?? 0}%`}
                              className="w-10 text-right text-[10px] font-black"
                            >
                              {(employee.performance ?? 0).toFixed(0)}%
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-wide ${bandConfig.badge}`}
                            >
                              {bandConfig.label}
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 col-span-2">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div>
            <h2 className="text-xs font-black uppercase tracking-[0.12em]">
              Recent Activity
            </h2>

            <p className="mt-0.5 text-[10px] text-slate-400">
              Latest task updates
            </p>
          </div>

          <Activity className="h-4 w-4 text-slate-400" />
        </div>

        <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          {recentTasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                <Briefcase className="h-3.5 w-3.5 text-slate-500" />
              </div>

              <div className="min-w-0 flex-1">
                <Link
                  href={`/tasks?id=${task.id}`}
                  className="cursor-pointer block max-w-full truncate text-left text-[11px] font-bold text-slate-800 hover:underline dark:text-slate-200"
                >
                  {task.title}
                </Link>

                <p className="mt-0.5 truncate text-[9px] font-medium text-slate-400">
                  {task.project_name}
                </p>
              </div>

              <Badge variant="status" value={task.status} context="task" />
            </li>
          ))}

          {recentTasks.length === 0 && (
            <li className="px-4 py-8 text-center">
              <Activity className="mx-auto h-5 w-5 text-slate-300 dark:text-slate-700" />

              <p className="mt-2 text-[10px] font-medium text-slate-400">
                No recent activity recorded.
              </p>
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
