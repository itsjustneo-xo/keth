"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { TableColumn } from "@/components/DataTable";
import { callBackend, formatDate } from "@/lib/helpers";
import {
  mapProject,
  mapTask,
  mapUser,
  type BackendProject,
  type BackendTask,
  type BackendUser,
} from "@/lib/api";
import { useRole } from "@/lib/RoleContext";
import type { AppUser, Project, Task } from "@/lib/types";
import { Plus, X, Trash2, AlertTriangle, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  Line,
  LineChart,
  Brush,
} from "recharts";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmModal";
import MultiSelect from "@/components/MultiselectDropdown";
import Tooltip from "@/components/Tooltip";
import DeleteModal from "@/components/DeleteModal";
import DeleteAllModal from "@/components/DeleteAllModal";
import BulkDeleteModal from "@/components/BulkDeleteModal";
import Badge from "@/components/Badge";
import Avatar from "@/components/Avatar";

const PRIORITY_OPTIONS = [
  { label: "Low", value: "LOW" },
  { label: "Medium", value: "MEDIUM" },
  { label: "High", value: "HIGH" },
  { label: "Critical", value: "CRITICAL" },
] as const;

function CombinedAvatarGroup({
  ids,
  getUserById,
  role,
}: {
  ids: string[];
  getUserById: (id: string) => AppUser | undefined;
  role: "assignee" | "reviewer";
}) {
  const users = ids
    .map((id) => getUserById(id))
    .filter((u): u is AppUser => Boolean(u));

  if (users.length === 0) return null;

  return (
    <div className="flex -space-x-1.5 overflow-visible py-0.5">
      {users.slice(0, 3).map((user, i) => (
        <Tooltip
          key={user.id}
          text={`${role === "assignee" ? "Assignee" : "Reviewer"}: ${user.name}`}
        >
          <div className="relative cursor-pointer" style={{ zIndex: 10 - i }}>
            <Avatar name={user.name} size="sm" role={role} />
          </div>
        </Tooltip>
      ))}
      {users.length > 3 && (
        <Tooltip
          text={users
            .slice(3)
            .map((u) => u.name)
            .join(", ")}
        >
          <div
            className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[10px] border border-white dark:border-slate-800 shrink-0 select-none cursor-pointer relative"
            style={{ zIndex: 0 }}
          >
            +{users.length - 3}
          </div>
        </Tooltip>
      )}
    </div>
  );
}

function PeopleCell({
  assigneeIds,
  reviewerIds,
  getUserById,
}: {
  assigneeIds: string[];
  reviewerIds: string[];
  getUserById: (id: string) => AppUser | undefined;
}) {
  const hasAssignees = assigneeIds.some((id) => Boolean(getUserById(id)));
  const hasReviewers = reviewerIds.some((id) => Boolean(getUserById(id)));

  if (!hasAssignees && !hasReviewers) {
    return (
      <span className="text-slate-400 dark:text-slate-500 text-xs font-semibold">
        -
      </span>
    );
  }

  return (
    <div className="flex items-center gap-3 py-0.5">
      <CombinedAvatarGroup
        ids={assigneeIds}
        getUserById={getUserById}
        role="assignee"
      />
      <CombinedAvatarGroup
        ids={reviewerIds}
        getUserById={getUserById}
        role="reviewer"
      />
    </div>
  );
}

export default function ProjectDetailPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ id?: string | string[] }>();
  const paramProjectId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const pathnameProjectId = pathname?.split("/").filter(Boolean).pop();
  const routeProjectId =
    paramProjectId && paramProjectId !== "undefined"
      ? paramProjectId
      : pathnameProjectId;
  const { permissions, currentUser } = useRole();

  const [project, setProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [projectMissing, setProjectMissing] = useState(false);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [localTasks, setLocalTasks] = useState<Task[]>([]);
  const [dashboard, setDashboard] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState("id");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [pageSize, setPageSize] = useState(20);
  const [modal, setModal] = useState<null | {
    type: "task" | "detail" | "edit" | "delegate" | "delete-confirm";
    task?: Task;
    column?: Task["status"];
  }>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterText, setFilterText] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(
    new Set(),
  );
  const [delegatedUsers, setDelegatedUsers] = useState<string[]>([]);
  const [validationPopup, setValidationPopup] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);

  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [loading, setLoading] = useState(false);

  const [pageLoading, setPageLoading] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    heading: string;
    statement: string;
    confirmText: string;
    confirmColor?: "red" | "green";
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const canDeleteTasks =
    permissions.canDeleteTask ||
    currentUser.role === "Super Admin" ||
    currentUser.role === "Project Manager";

  async function loadPageData() {
    if (!routeProjectId || routeProjectId === "undefined") {
      setProject(null);
      setProjectMissing(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setProjectMissing(false);

    const [
      { data: projectData },
      { data: taskData },
      { data: userData },
      { data: dashboardData },
    ] = await Promise.all([
      callBackend(`projects/${routeProjectId}/`),
      callBackend(`tasks/?project=${routeProjectId}`),
      callBackend("users/assignable/"),
      callBackend(`dashboard/projects/${routeProjectId}/`),
    ]);

    if (projectData.status) {
      setProject(mapProject(projectData.data as BackendProject));
      setProjectMissing(false);
    } else {
      setProject(null);
      setProjectMissing(true);
    }

    if (taskData.status) {
      const paginatedData = taskData.data as {
        count: number;
        results: BackendTask[];
      };

      setLocalTasks((paginatedData.results || []).map(mapTask));
    }

    if (userData.status) {
      const mappedUsers = ((userData.data as BackendUser[]) || []).map(mapUser);
      setUsers(mappedUsers);
    }

    if (dashboardData.status) {
      setDashboard(dashboardData.data);
    }

    setIsLoading(false);
  }

  useEffect(() => {
    if (!routeProjectId || routeProjectId === "undefined") {
      setProject(null);
      setProjectMissing(true);
      setIsLoading(false);
      return;
    }
    void loadPageData();
  }, [routeProjectId]);

  const filtered = useMemo(() => {
    let result = [...localTasks];
    const normalizedFilterText = filterText.trim().toLowerCase();
    if (normalizedFilterText) {
      result = result.filter(
        (task) =>
          task.title.toLowerCase().includes(normalizedFilterText) ||
          task.description.toLowerCase().includes(normalizedFilterText),
      );
    }
    if (filterPriority)
      result = result.filter((task) => task.priority === filterPriority);
    result.sort((a, b) => {
      const left = String(a[sortColumn as keyof Task] ?? "");
      const right = String(b[sortColumn as keyof Task] ?? "");
      if (left < right) return sortOrder === "asc" ? -1 : 1;
      if (left > right) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
    return result;
  }, [localTasks, sortColumn, sortOrder, filterText, filterPriority]);

  const sortedRows = useMemo(() => {
    const mutable = [...filtered];
    mutable.sort((a, b) => {
      const l = String(a[sortColumn as keyof Task] ?? "");
      const r = String(b[sortColumn as keyof Task] ?? "");
      if (l < r) return sortOrder === "asc" ? -1 : 1;
      if (l > r) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
    return mutable;
  }, [filtered, sortColumn, sortOrder]);

  const paged = sortedRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const allPagedSelected =
    paged.length > 0 && paged.every((task) => selectedTaskIds.has(task.id));

  function toggleSelectTask(taskId: string) {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);

      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }

      return next;
    });
  }

  function toggleSelectAllPaged() {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);

      if (allPagedSelected) {
        paged.forEach((task) => next.delete(task.id));
      } else {
        paged.forEach((task) => next.add(task.id));
      }

      return next;
    });
  }

  function getUserById(userId: string) {
    return users.find((user) => user.id === userId);
  }

  function handleSort(key: string) {
    if (sortColumn === key)
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    else {
      setSortColumn(key);
      setSortOrder("asc");
    }
  }

  function handlePageSizeChange(newPageSize: number) {
    setPageSize(newPageSize);
    setCurrentPage(1);
  }

  function openTaskDelegate(task: Task) {
    setDelegatedUsers(task.delegatedTo);
    setModal({ type: "delegate", task });
  }

  async function delegateTask(task: Task) {
    const { data } = await callBackend(`tasks/${task.id}/delegate/`, "POST", {
      user_ids: delegatedUsers.map(Number),
    });
    if (!data.status) {
      setError(data.error || "Failed to update observers");
      return;
    }
    await loadPageData();
    setModal(null);

    setToast({
      type: "success",
      message: `Updated observers successfully for ${task.title}`,
    });
  }

  function confirmDelegateTask(task: Task) {
    setConfirmModal({
      isOpen: true,
      heading: "Manage Observers",
      statement: "Are you sure you want to update observers to selected users?",

      confirmText: "Update",
      confirmColor: "green",

      onConfirm: async () => {
        try {
          setLoading(true);

          await delegateTask(task);
        } finally {
          setLoading(false);
        }
      },
    });
  }

  async function deleteTask(task: Task) {
    if (!permissions.canDeleteTask) return;

    const { data } = await callBackend(`tasks/${task.id}/`, "DELETE");

    if (!data.status) {
      setError(data.error || "Failed to delete task");
      return;
    }

    // setTaskToDelete(null);

    await loadPageData();

    setToast({
      type: "success",
      message: `${task.title} is deleted successfully`,
    });

    setModal(null);
  }

  async function completeProject() {
    if (!project || !permissions.canUpdateProject) return;
    await callBackend(`projects/${project.id}/complete/`, "POST", {});
    await loadPageData();

    setToast({
      type: "success",
      message: `${project.name} status changed to Completed`,
    });
  }

  function confirmCompleteProject() {
    if (!project) return;

    setConfirmModal({
      isOpen: true,
      heading: "Complete Project",
      statement: "Are you sure you want to complete this Project?",

      confirmText: "Complete",
      confirmColor: "green",

      onConfirm: async () => {
        try {
          setLoading(true);

          await completeProject();
        } finally {
          setLoading(false);
        }
      },
    });
  }

  async function reloadTasks() {
    const { data } = await callBackend("tasks/");
    if (data.status) {
      setLocalTasks(((data.data as BackendTask[]) || []).map(mapTask));
    }
  }

  async function applyBulkDelete() {
    try {
      setShowBulkDeleteModal(false);
      setLoading(true);

      await Promise.all(
        [...selectedTaskIds].map((id) => callBackend(`tasks/${id}/`, "DELETE")),
      );

      setSelectedTaskIds(new Set());

      await loadPageData();

      setToast({
        type: "success",
        message: "Selected tasks deleted successfully",
      });
    } finally {
      setLoading(false);
    }
  }

  async function deleteAllTasks() {
    try {
      setLoading(true);

      await Promise.all(
        localTasks.map((task) => callBackend(`tasks/${task.id}/`, "DELETE")),
      );

      setSelectedTaskIds(new Set());

      await loadPageData();

      setToast({
        type: "success",
        message: "All tasks deleted successfully",
      });
    } finally {
      setLoading(false);
    }
  }

  const columns: TableColumn[] = [
    ...(canDeleteTasks
      ? [
          {
            key: "select",
            label: (
              <input
                type="checkbox"
                checked={allPagedSelected}
                onChange={toggleSelectAllPaged}
                className="h-4 w-4 cursor-pointer accent-[#00338d]"
              />
            ) as unknown as string,

            render: (_value: unknown, row: Record<string, unknown>) => {
              const task = row as unknown as Task;

              return (
                <input
                  type="checkbox"
                  checked={selectedTaskIds.has(task.id)}
                  onChange={() => toggleSelectTask(task.id)}
                  className="cursor-pointer h-4 w-4 cursor-pointer accent-[#00338d]"
                />
              );
            },
          },
        ]
      : []),
    {
      key: "title",
      label: "Title",
      sortable: true,
      render: (value, row) => {
        const task = row as unknown as Task;
        return (
          <button
            onClick={() => {
              setIsLoading(true);
              router.push(`/tasks/${task.id}`);
            }}
            className="cursor-pointer text-left font-medium text-blue-600 hover:underline"
          >
            {String(value)}
          </button>
        );
      },
    },
    {
      key: "assignees",
      label: "Assignees",
      align: "center",
      render: (_, row) => {
        const task = row as unknown as Task;
        const assigneeIds = task.assigneeIds;
        return (
          <PeopleCell
            assigneeIds={assigneeIds}
            reviewerIds={[]}
            getUserById={getUserById}
          />
        );
      },
    },
    {
      key: "Reviewers",
      label: "Reviewers",
      align: "center",
      render: (_, row) => {
        const task = row as unknown as Task;
        const reviewerIds = task.reviewerIds;
        return (
          <PeopleCell
            assigneeIds={[]}
            reviewerIds={reviewerIds}
            getUserById={getUserById}
          />
        );
      },
    },
    {
      key: "delegatedTo",
      label: "Observers",
      align: "center",
      render: (_, row) => {
        const task = row as unknown as Task;
        const names = task.delegatedToNames || [];
        if (names.length === 0) {
          return (
            <span className="text-xs text-slate-700 dark:text-slate-300">
              -
            </span>
          );
        }
        const tooltipText = names.join(", ");
        return (
          <Tooltip text={tooltipText}>
            <div className="flex -space-x-1.5 overflow-visible py-0.5 justify-center">
              {names.slice(0, 3).map((name, idx) => (
                <div key={idx} className="relative cursor-pointer">
                  <Avatar name={name} size="sm" />
                </div>
              ))}
              {names.length > 3 && (
                <div
                  className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[10px] border border-white dark:border-slate-800 shrink-0 select-none cursor-pointer relative"
                  style={{ zIndex: 0 }}
                >
                  +{names.length - 3}
                </div>
              )}
            </div>
          </Tooltip>
        );
      },
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      render: (value) => (
        <Badge variant="priority" value={String(value)} context="task" />
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (value) => (
        <Badge variant="status" value={String(value)} context="task" />
      ),
    },
    {
      key: "plannedCompletionDate",
      label: "Planned Completion",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {value ? formatDate(String(value)) : "-"}
        </span>
      ),
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {value ? formatDate(String(value)) : "-"}
        </span>
      ),
    },
    {
      key: "closureDate",
      label: "Closure Date",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {value ? formatDate(String(value)) : "-"}
        </span>
      ),
    },
    {
      key: "delayedDays",
      label: "Delay",
      align: "center",
      render: (_, row: any) => {
        const task = row;

        if (!task.plannedCompletionDate) {
          return <span className="text-xs text-slate-400">-</span>;
        }

        const plannedDate = new Date(task.plannedCompletionDate);

        const compareDate =
          (task.status === "CLOSED" || task.status === "COMPLETED") &&
          task.closureDate
            ? new Date(task.closureDate)
            : new Date();

        const delayedDays = Math.max(
          Math.floor(
            (compareDate.getTime() - plannedDate.getTime()) /
              (1000 * 60 * 60 * 24),
          ),
          0,
        );

        return (
          <span
            className={`text-xs font-medium ${
              delayedDays > 0
                ? "text-red-600 dark:text-red-400"
                : "text-slate-700 dark:text-slate-300"
            }`}
          >
            {delayedDays}d
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      sticky: "right",
      render: (_, row) => {
        const task = row as unknown as Task;
        return (
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => {
                setPageLoading(true);
                router.push(`/tasks/${task.id}/edit`);
              }}
              className="text-[11px] px-2 py-0.5 cursor-pointer rounded bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100"
            >
              Edit
            </button>
            {permissions.canDelegateTask && (
              <button
                onClick={() => openTaskDelegate(task)}
                className="text-[11px] px-2 py-0.5 cursor-pointer rounded bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100"
              >
                Observers
              </button>
            )}
            {permissions.canDeleteTask && (
              <button
                onClick={() => {
                  setTaskToDelete(task);
                  setShowDeleteModal(true);
                }}
                className="inline-flex items-center cursor-pointer gap-1 text-[11px] px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            )}
          </div>
        );
      },
    },
  ];

  const monthlyTrendData = useMemo(() => {
    const grouped = new Map();

    dashboard?.completion_trend?.forEach((row: any) => {
      const d = new Date(row.date);

      const key = `${d.getFullYear()}-${d.getMonth()}`;

      if (!grouped.has(key)) {
        grouped.set(key, {
          date: key,
          label: d.toLocaleDateString("en-US", {
            month: "short",
            year: "numeric",
          }),
          created: 0,
          completed: 0,
        });
      }

      const existing = grouped.get(key);

      existing.created += row.created;
      existing.completed += row.completed;
    });

    return Array.from(grouped.values());
  }, [dashboard?.completion_trend]);

  const dailyTrendData = useMemo(
    () =>
      (dashboard?.completion_trend || []).map((r: any) => ({
        ...r,
        label: new Date(r.date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
      })),
    [dashboard?.completion_trend],
  );

  const [zoomLevel, setZoomLevel] = useState<"month" | "day">("day");
  const chartData = zoomLevel === "month" ? monthlyTrendData : dailyTrendData;

  const healthScore = Math.max(
    0,
    100 -
      dashboard?.summary?.delayed_tasks * 3 -
      dashboard?.testing_failed * 7 -
      dashboard?.summary?.critical_priority_open * 10 -
      dashboard?.stuck_in_testing * 2,
  );

  const deliveryRisk =
    (dashboard?.summary?.delayed_tasks || 0) +
    (dashboard?.testing_failed || 0) +
    (dashboard?.stuck_in_testing || 0);

  const riskLevel =
    deliveryRisk > 10 ? "High" : deliveryRisk > 5 ? "Medium" : "Low";

  const onTimeRate = dashboard?.weekly_glance?.on_time_rate ?? 0;

  const healthLabel =
    healthScore >= 80
      ? "On Track"
      : healthScore >= 60
        ? "Needs Attention"
        : "At Risk";

  const cardClass =
    "rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#000828]";

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Projects", href: "/projects" },
          ]}
        />
        <div className="rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-neutral-950 p-4 text-slate-600 dark:text-white">
          Loading project...
        </div>
      </div>
    );
  }

  if (projectMissing || !project) {
    return (
      <div className="space-y-4">
        <Breadcrumbs
          items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Projects", href: "/projects" },
          ]}
        />
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          Project not found
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Projects", href: "/projects" },
          { label: project.name },
        ]}
      />

      <div className="rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-[#00072D] p-6 shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
                {project.name}
              </h1>
              <Badge
                variant="status"
                value={project.status}
                context="project"
              />
            </div>
            <p className="text-slate-600 dark:text-slate-200 text-sm mb-3">
              {project.description}
            </p>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-slate-500 dark:text-slate-300">
                  Code:
                </span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {project.code}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-300">
                  Created:
                </span>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {formatDate(project.createdAt)}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-300">
                  Delegated To:
                </span>
                {project.delegatedToNames?.length ? (
                  <Tooltip text={project.delegatedToNames.join(", ")}>
                    <div className="flex -space-x-1.5 overflow-visible py-0.5 mt-1">
                      {project.delegatedToNames.map((name, idx) => (
                        <div key={idx} className="relative cursor-pointer">
                          <Avatar name={name} size="sm" />
                        </div>
                      ))}
                    </div>
                  </Tooltip>
                ) : (
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    -
                  </p>
                )}
              </div>
              {/* Project Members */}
              <div className="mt-5 border-t border-slate-200 dark:border-slate-800 pt-4 col-span-3">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Project Members
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {project.members?.length || 0} members
                  </span>
                </div>

                {project.members?.length ? (
                  <div className="flex flex-wrap gap-3">
                    {project.members.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
                      >
                        <Avatar name={member.name} size="sm" />
                        <div>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                            {member.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {member.role}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    No members added to this project yet.
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {permissions.canUpdateProject && project.status === "Active" && (
              <button
                onClick={() => confirmCompleteProject()}
                className="px-4 py-2 cursor-pointer bg-green-600 dark:bg-green-800 text-white text-sm font-semibold rounded-lg hover:bg-green-700 dark:hover:bg-green-900"
              >
                Complete Project
              </button>
            )}
          </div>
        </div>
      </div>

      {dashboard && (
        <>
          {/* EXECUTIVE SUMMARY */}

          <div className="grid grid-cols-5 gap-2">
            <div className="grid grid-cols-2 gap-2 col-span-2">
              <div className={`${cardClass} p-3`}>
                <div className="text-xs text-slate-500">Health</div>
                <div
                  className={`mt-1 text-2xl font-bold ${
                    healthScore >= 80
                      ? "text-green-500"
                      : healthScore >= 60
                        ? "text-amber-500"
                        : "text-red-500"
                  }`}
                >
                  {healthScore}%
                </div>
                <div className="text-xs text-slate-500">
                  Status: {healthLabel}
                </div>
              </div>

              <div className={`${cardClass} p-3`}>
                <div className="text-xs text-slate-500">Delivery Risk</div>
                <div
                  className={`mt-1 text-2xl font-bold ${
                    riskLevel === "High"
                      ? "text-red-500"
                      : riskLevel === "Medium"
                        ? "text-orange-500"
                        : "text-green-500"
                  }`}
                >
                  {riskLevel}
                </div>
                <div className="text-xs text-slate-500">
                  Risk Score: {deliveryRisk}
                </div>
              </div>

              <div className={`${cardClass} p-3 col-span-2`}>
                <div className="text-xs text-slate-500">On-Time Rate</div>
                <div
                  className={`mt-1 text-2xl font-bold ${
                    onTimeRate >= 80
                      ? "text-green-500"
                      : onTimeRate >= 60
                        ? "text-orange-500"
                        : "text-red-500"
                  }`}
                >
                  {onTimeRate}%
                </div>
              </div>
            </div>

            {/* PROGRESS */}
            <div
              className={`${cardClass} p-3 col-span-3 bg-brand-blue! text-white! dark:bg-brand-deep/50!`}
            >
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h3 className="font-semibold text-sm">Project Progress</h3>
                  <p className="text-xs text-slate-300">
                    Overall completion and delivery health
                  </p>
                </div>

                <div className="text-3xl font-bold text-white">
                  {dashboard.summary.progress_percentage ?? 0}%
                </div>
              </div>

              <div className="h-3 rounded-full overflow-hidden bg-white/25">
                <div
                  className="h-full bg-white transition-all"
                  style={{
                    width: `${dashboard.summary.progress_percentage ?? 0}%`,
                  }}
                />
              </div>

              <div className="grid md:grid-cols-4 gap-4 mt-5">
                <div>
                  <div className="text-xs text-slate-300">Open On Track</div>
                  <div className="font-semibold text-green-300">
                    {dashboard.timeliness_stats.open_on_track}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-300">Open Delayed</div>
                  <div className="font-semibold text-red-300">
                    {dashboard.timeliness_stats.open_delayed}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-300">
                    Completed On Time
                  </div>
                  <div className="font-semibold text-green-300">
                    {dashboard.timeliness_stats.completed_on_time}
                  </div>
                </div>

                <div>
                  <div className="text-xs text-slate-300">Completed Late</div>
                  <div className="font-semibold text-orange-300">
                    {dashboard.timeliness_stats.completed_late}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ANALYTICS */}

          <div className="grid grid-cols-5 gap-4">
            {/* TREND */}
            <div className={`${cardClass} p-3 col-span-4`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-sm">Delivery Trend</h3>

                  <p className="text-xs text-slate-500">Created vs Completed</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setZoomLevel("month")}
                    className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                      zoomLevel === "month"
                        ? "bg-[#00338d] text-white"
                        : "bg-slate-100 dark:bg-slate-800"
                    }`}
                  >
                    Monthly
                  </button>

                  <button
                    onClick={() => setZoomLevel("day")}
                    className={`px-2 py-1 rounded text-xs font-medium cursor-pointer ${
                      zoomLevel === "day"
                        ? "bg-[#00338d] text-white"
                        : "bg-slate-100 dark:bg-slate-800"
                    }`}
                  >
                    Daily
                  </button>

                  <TrendingUp className="w-4 h-4 text-[#00338d]" />
                </div>
              </div>
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.15)"
                    />

                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      minTickGap={20}
                    />

                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                    />

                    <ChartTooltip labelFormatter={(value) => String(value)} />

                    <Line
                      type="monotone"
                      dataKey="created"
                      name="Created"
                      stroke="#00338d"
                      strokeWidth={3}
                    />

                    <Line
                      type="monotone"
                      dataKey="completed"
                      name="Completed"
                      stroke="#16a34a"
                      strokeWidth={3}
                    />

                    <Brush
                      dataKey="label"
                      height={28}
                      stroke="#00338d"
                      travellerWidth={10}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* PROJECT HEALTH */}
            <div
              className={`${cardClass} col-span-1 border! border-red-200! dark:border-red-900! bg-red-50/40! dark:bg-red-950/10! p-3`}
            >
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                <span className="font-semibold text-red-600 text-sm">
                  Project Risks
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <div className="text-xl font-bold text-red-500">
                    {dashboard.summary.delayed_tasks}
                  </div>

                  <div className="text-xs text-slate-500">Delayed</div>
                </div>

                <div>
                  <div className="text-xl font-bold text-orange-500">
                    {dashboard.summary.open_tasks}
                  </div>

                  <div className="text-xs text-slate-500">Open</div>
                </div>

                <div>
                  <div className="text-xl font-bold text-red-500">
                    {dashboard.testing_failed}
                  </div>

                  <div className="text-xs text-slate-500">Testing Failed</div>
                </div>

                <div>
                  <div className="text-xl font-bold text-amber-500">
                    {dashboard.stuck_in_testing}
                  </div>

                  <div className="text-xs text-slate-500">In Review</div>
                </div>
              </div>
            </div>
          </div>

          {/* WEEKLY GLANCE */}
          <div className={`${cardClass} p-4`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-sm">Weekly Snapshot</h3>
                <p className="text-xs text-slate-500">Last 7 days activity</p>
              </div>

              <div
                className={`px-2 py-1 rounded-full text-[11px] font-medium ${
                  dashboard.weekly_glance.net_backlog > 0
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                    : "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300"
                }`}
              >
                {dashboard.weekly_glance.net_backlog > 0
                  ? `+${dashboard.weekly_glance.net_backlog} backlog`
                  : "Healthy"}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="rounded-lg border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/20 p-3">
                <div className="text-xs text-blue-600 dark:text-blue-400">
                  Added
                </div>

                <div className="text-2xl font-bold text-blue-700 dark:text-blue-300 mt-1">
                  {dashboard.weekly_glance.added}
                </div>

                <div className="text-[11px] text-slate-500 mt-1">
                  New tasks created
                </div>
              </div>

              <div className="rounded-lg border border-green-200 dark:border-green-900/50 bg-green-50/70 dark:bg-green-950/20 p-3">
                <div className="text-xs text-green-600 dark:text-green-400">
                  Completed
                </div>

                <div className="text-2xl font-bold text-green-700 dark:text-green-300 mt-1">
                  {dashboard.weekly_glance.completed}
                </div>

                <div className="text-[11px] text-slate-500 mt-1">
                  Closed this week
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-3">
                <div className="text-xs text-amber-600 dark:text-amber-400">
                  Backlog Change
                </div>

                <div
                  className={`text-2xl font-bold mt-1 ${
                    dashboard.weekly_glance.net_backlog > 0
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-green-700 dark:text-green-300"
                  }`}
                >
                  {dashboard.weekly_glance.net_backlog > 0
                    ? `+${dashboard.weekly_glance.net_backlog}`
                    : dashboard.weekly_glance.net_backlog}
                </div>

                <div className="text-[11px] text-slate-500 mt-1">
                  Net task growth
                </div>
              </div>

              <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/20 p-3">
                <div className="text-xs text-red-600 dark:text-red-400">
                  Delayed
                </div>

                <div className="text-2xl font-bold text-red-700 dark:text-red-300 mt-1">
                  {dashboard.weekly_glance.currently_delayed}
                </div>

                <div className="text-[11px] text-slate-500 mt-1">
                  Missed target dates
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Completion Efficiency</span>

                <span className="font-semibold text-green-600">
                  {dashboard.weekly_glance.added > 0
                    ? Math.round(
                        (dashboard.weekly_glance.completed /
                          dashboard.weekly_glance.added) *
                          100,
                      )
                    : 0}
                  %
                </span>
              </div>

              <div className="mt-2 h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-green-500 to-emerald-400"
                  style={{
                    width: `${
                      dashboard.weekly_glance.added > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (dashboard.weekly_glance.completed /
                                dashboard.weekly_glance.added) *
                                100,
                            ),
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* TEAM */}
          {(dashboard.employee_distribution || []).length > 0 && (
            <div className={`${cardClass} p-4`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-sm">Team Performance</h3>
                  <p className="text-xs text-slate-500">
                    Productivity and delivery metrics
                  </p>
                </div>

                <div className="text-xs px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(dashboard.employee_distribution || []).length} Members
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="max-h-[420px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">#</th>
                        <th className="text-left px-3 py-2 font-semibold">
                          Member
                        </th>
                        <th className="text-center px-3 py-2 font-semibold">
                          Assigned
                        </th>
                        <th className="text-center px-3 py-2 font-semibold">
                          Completed
                        </th>
                        <th className="text-center px-3 py-2 font-semibold">
                          Delayed
                        </th>
                        <th className="text-center px-3 py-2 font-semibold">
                          Score
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {[...(dashboard.employee_distribution || [])]
                        .sort(
                          (a: any, b: any) =>
                            (b.performance || 0) - (a.performance || 0),
                        )
                        .map((user: any, index: number) => (
                          <tr
                            key={user.id}
                            className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors"
                          >
                            <td className="px-3 py-3">
                              {index < 3 ? (
                                <span
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                                    index === 0
                                      ? "bg-yellow-100 text-yellow-700"
                                      : index === 1
                                        ? "bg-slate-200 text-slate-700"
                                        : "bg-orange-100 text-orange-700"
                                  }`}
                                >
                                  {index + 1}
                                </span>
                              ) : (
                                <span className="text-slate-500">
                                  {index + 1}
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3">
                              <div className="font-medium">{user.name}</div>
                            </td>

                            <td className="px-3 py-3 text-center font-medium">
                              {user.total_assigned}
                            </td>

                            <td className="px-3 py-3 text-center">
                              <span className="text-green-600 font-semibold">
                                {user.completed}
                              </span>
                            </td>

                            <td className="px-3 py-3 text-center">
                              <span
                                className={`font-semibold ${
                                  user.delayed > 0
                                    ? "text-red-500"
                                    : "text-green-500"
                                }`}
                              >
                                {user.delayed}
                              </span>
                            </td>

                            <td className="px-3 py-3 min-w-[180px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700">
                                  <div
                                    className={`h-full ${
                                      user.performance >= 80
                                        ? "bg-green-500"
                                        : user.performance >= 60
                                          ? "bg-amber-500"
                                          : "bg-red-500"
                                    }`}
                                    style={{
                                      width: `${Math.min(
                                        100,
                                        user.performance || 0,
                                      )}%`,
                                    }}
                                  />
                                </div>

                                <span
                                  className={`font-bold text-xs w-10 text-right ${
                                    user.performance >= 80
                                      ? "text-green-500"
                                      : user.performance >= 60
                                        ? "text-amber-500"
                                        : "text-red-500"
                                  }`}
                                >
                                  {user.performance}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-[#000828] p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <input
            value={filterText}
            onChange={(e) => {
              setFilterText(e.target.value);
              setCurrentPage(1);
            }}
            className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white"
            placeholder="Search tasks..."
          />
          <select
            value={filterPriority}
            onChange={(e) => {
              setFilterPriority(e.target.value);
              setCurrentPage(1);
            }}
            className="text-sm border border-slate-300 rounded-lg px-2 py-1.5 bg-white cursor-pointer"
          >
            <option value="">All Priorities</option>
            {PRIORITY_OPTIONS.map((item) => (
              <option
                key={item.value}
                value={item.value}
                className="bg-white dark:bg-slate-900 text-slate-800
                dark:text-slate-100"
              >
                {item.label}
              </option>
            ))}
          </select>
          <div className="ml-auto flex items-center gap-2">
            {canDeleteTasks && localTasks.length > 0 && (
              <button
                onClick={() => setShowDeleteAllModal(true)}
                className="flex items-center gap-1.5 bg-red-700 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-red-800 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete All
              </button>
            )}
            {canDeleteTasks && selectedTaskIds.size > 0 && (
              <button
                onClick={() => setShowBulkDeleteModal(true)}
                className="flex items-center gap-1.5 bg-red-600 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete Selected ({selectedTaskIds.size})
              </button>
            )}
            <button
              onClick={() => {
                setPageLoading(true);
                router.push(`/tasks/add`);
              }}
              disabled={!permissions.canCreateTask}
              className="flex items-center cursor-pointer gap-1.5 bg-[#00338d] text-white text-sm font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#002266]"
            >
              <Plus className="h-4 w-4" /> New Task
            </button>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={paged as unknown as Record<string, unknown>[]}
          currentPage={currentPage}
          pageSize={pageSize}
          totalRecords={sortedRows.length}
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={handleSort}
          onPageChange={setCurrentPage}
          onPageSizeChange={handlePageSizeChange}
        />
      </div>

      {modal?.type === "delegate" && modal.task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-800 dark:text-white">
                Manage Observers
              </h2>
              <button
                onClick={() => setModal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Manage observers for:{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {modal.task.title}
                </strong>
              </p>
              <MultiSelect
                options={users
                  .filter((u) => {
                    // Guard against modal.task being undefined
                    if (!modal?.task) return false;

                    // 1. Exclude Super Admins
                    const normalizedRole = (u.role || "")
                      .toUpperCase()
                      .replace(/[\s_-]/g, "");
                    const isNotSuperAdmin = normalizedRole !== "SUPERADMIN";

                    // 2. Gather all current assignees and reviewers for this task
                    const currentAssignees =
                      modal.task.assigneeIds &&
                      modal.task.assigneeIds.length > 0
                        ? modal.task.assigneeIds
                        : [];

                    const currentReviewers = modal.task.reviewerIds || [];

                    // 3. Check if user is already an assignee or a reviewer
                    const isAlreadyAssigned = currentAssignees.some(
                      (id) => String(id) === String(u.id),
                    );
                    const isAlreadyReviewer = currentReviewers.some(
                      (id) => String(id) === String(u.id),
                    );

                    return (
                      isNotSuperAdmin &&
                      !isAlreadyAssigned &&
                      !isAlreadyReviewer
                    );
                  })
                  .map((u) => ({
                    id: u.id,
                    label: `${u.name} • ${u.role} • ${u.email}`,
                  }))}
                preSelectedIds={delegatedUsers}
                onChange={(selected) => setDelegatedUsers(selected.map(String))}
              />
              <button
                onClick={() => confirmDelegateTask(modal.task as Task)}
                disabled={!permissions.canDelegateTask}
                className="w-full bg-amber-600 text-white font-semibold py-2 rounded-lg hover:bg-amber-750 disabled:opacity-40 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-red-600 dark:text-red-400">
                Error
              </h2>
              <button
                onClick={() => setError(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">
              {error}
            </p>
            <button
              onClick={() => setError(null)}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold py-2 rounded-lg cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {validationPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="font-bold text-red-600 dark:text-red-400 mb-2">
              Validation Error
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 mb-4">
              {validationPopup}
            </p>
            <button
              onClick={() => setValidationPopup(null)}
              className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {(loading || pageLoading) && <LoadingOverlay />}
      {confirmModal?.isOpen && (
        <ConfirmationModal
          isOpen={confirmModal.isOpen}
          heading={confirmModal.heading}
          statement={confirmModal.statement}
          confirmText={confirmModal.confirmText}
          confirmColor={confirmModal.confirmColor}
          onClose={async (confirmed) => {
            if (confirmed) {
              await confirmModal.onConfirm();
            }

            setConfirmModal(null);
          }}
        />
      )}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
      <DeleteModal
        isDeleteModalOpen={showDeleteModal}
        message={`Are you sure you want to delete ${taskToDelete?.title}?`}
        onClose={() => {
          setShowDeleteModal(false);
          setTaskToDelete(null);
        }}
        onConfirm={async () => {
          if (!taskToDelete) return;

          await deleteTask(taskToDelete);

          setShowDeleteModal(false);
          setTaskToDelete(null);
        }}
      />
      <BulkDeleteModal
        show={showBulkDeleteModal}
        count={selectedTaskIds.size}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirm={applyBulkDelete}
      />
      <DeleteAllModal
        show={showDeleteAllModal}
        onClose={() => setShowDeleteAllModal(false)}
        onConfirm={deleteAllTasks}
      />
    </div>
  );
}
