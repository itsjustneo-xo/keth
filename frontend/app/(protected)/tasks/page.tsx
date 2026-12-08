"use client";

import { useEffect, useMemo, useState, Suspense, useRef } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { TableColumn } from "@/components/DataTable";
import {
  mapTask,
  type BackendTask,
  type BackendUser,
  mapUser,
} from "@/lib/api";
import {
  callBackend,
  formatTaskCategory,
  formatDate,
  formatStatusLabel,
} from "@/lib/helpers";
import { useRole } from "@/lib/RoleContext";
import type { AppUser, Task } from "@/lib/types";
import { Plus, Trash2, X, MoreVertical, Filter, Search } from "lucide-react";
import Tooltip from "@/components/Tooltip";
import { useRouter, useSearchParams } from "next/navigation";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import MultiSelect from "@/components/MultiselectDropdown";
import ConfirmationModal from "@/components/ConfirmModal";
import TaskFilterModal, { TaskFilterState } from "@/components/TaskFilterModal";
import ItemActivityModal from "@/components/ItemActivityModal";
import { createPortal } from "react-dom";
import Badge from "@/components/Badge";
import Avatar from "@/components/Avatar";

function CombinedAvatarGroup({
  ids,
  getUserById,
  role,
}: {
  ids: string[];
  getUserById: (id: string) => AppUser | undefined;
  role: "assignee" | "reviewer" | "observer" | "projectManager";
}) {
  const users = ids
    .map((id) => getUserById(id))
    .filter((u): u is AppUser => Boolean(u));

  if (users.length === 0) return null;

  return (
    <div className="flex -space-x-1.5 overflow-visible py-0.5">
      {users.slice(0, 3).map((user, i) => (
        <Tooltip key={user.id} text={user.name}>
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
  observerIds,
  projectManagerIds,
  getUserById,
}: {
  assigneeIds: string[];
  reviewerIds: string[];
  observerIds: string[];
  projectManagerIds: string[];
  getUserById: (id: string) => AppUser | undefined;
}) {
  const hasAssignees = assigneeIds.some((id) => Boolean(getUserById(id)));
  const hasReviewers = reviewerIds.some((id) => Boolean(getUserById(id)));
  const hasObservers = observerIds.some((id) => Boolean(getUserById(id)));
  const hasProjectManagers = projectManagerIds.some((id) =>
    Boolean(getUserById(id)),
  );

  if (!hasAssignees && !hasReviewers && !hasObservers && !hasProjectManagers) {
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
      <CombinedAvatarGroup
        ids={observerIds}
        getUserById={getUserById}
        role="observer"
      />
      <CombinedAvatarGroup
        ids={projectManagerIds}
        getUserById={getUserById}
        role="projectManager"
      />
    </div>
  );
}

function TasksPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { permissions, currentUser } = useRole();
  const [sortColumn, setSortColumn] = useState("updatedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);

  const [filterText, setFilterText] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);

  const [users, setUsers] = useState<AppUser[]>([]);
  const [projectOptions, setProjectOptions] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const getUserById = (userId: string) =>
    users.find((user) => user.id === userId);
  const getProjectById = (projectId: string) =>
    projectOptions.find((project) => project.id === projectId);

  const [modal, setModal] = useState<null | {
    type: "edit-status" | "delegate" | "close" | "remarks" | "delete-confirm";
    task?: Task;
  }>(null);
  const [taskRemarks, setTaskRemarks] = useState("");

  const [selectedStatus, setSelectedStatus] = useState<Task["status"] | "">("");

  const [statusRemarks, setStatusRemarks] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [closureDate, setClosureDate] = useState("");

  const [localTasks, setLocalTasks] = useState<Task[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(
    new Set(),
  );
  const [totalRecords, setTotalRecords] = useState(0);
  const [validationPopup, setValidationPopup] = useState<string | null>(null);
  const [pageLoading, setPageLoading] = useState(false);
  const [delegatedUsers, setDelegatedUsers] = useState<string[]>([]);

  const [toastData, setToastData] = useState<{
    type: "error" | "success" | "info" | "warning";
    message: string;
  } | null>(null);

  const [mounted, setMounted] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    heading: string;
    statement: string;
    confirmText: string;
    confirmColor?: "red" | "green";
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const [showFilterModal, setShowFilterModal] = useState(false);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedLogTask, setSelectedLogTask] = useState<{
    id: string;
    title: string;
  } | null>(null);

  const initialStatuses = searchParams.getAll("status");
  const initialPriorities = searchParams.getAll("priority");
  const initialAssignees = searchParams.getAll("assignee");

  const initialOverdue = searchParams.get("overdue");

  const [taskFilters, setTaskFilters] = useState<TaskFilterState>({
    projects: [],
    assignees: initialAssignees,
    reviewers: [],
    statuses: initialStatuses,
    priorities: initialPriorities,
    overdue:
      initialOverdue === "true"
        ? true
        : initialOverdue === "false"
          ? false
          : null,
  });

  function canManageTask(task: Task, currentUser: AppUser): boolean {
    return (
      currentUser.role === "Super Admin" ||
      task.delegatedTo.includes(currentUser.id) ||
      task.projectManagers?.includes(currentUser.id)
    );
  }

  function getAllowedStatuses(
    task: Task,
    currentUser: AppUser,
  ): Task["status"][] {
    const currentStatus = task.status;
    const isAssignee = task.assigneeIds.includes(currentUser.id);
    const isReviewer = task.reviewerIds.includes(currentUser.id);

    if (canManageTask(task, currentUser)) {
      switch (currentStatus) {
        case "NEW":
          return ["IN_PROGRESS", "ON_HOLD", "CANCELLED"];

        case "IN_PROGRESS":
          return ["REVIEW_PENDING", "ON_HOLD", "CANCELLED"];

        case "REVIEW_PENDING":
          return [
            "REVIEW_IN_PROGRESS",
            "TESTING_FAILED",
            "ON_HOLD",
            "CANCELLED",
          ];

        case "REVIEW_IN_PROGRESS":
          return [
            "DEPLOYMENT_PENDING",
            "COMPLETED",
            "TESTING_FAILED",
            "ON_HOLD",
            "CANCELLED",
          ];

        case "TESTING_FAILED":
          return ["IN_PROGRESS", "ON_HOLD", "CANCELLED"];

        case "DEPLOYMENT_PENDING":
          return ["COMPLETED", "ON_HOLD", "CANCELLED"];

        case "COMPLETED":
          return ["CLOSED", "TESTING_FAILED"];

        case "ON_HOLD":
          return task.previousStatus
            ? [task.previousStatus as Task["status"], "CANCELLED"]
            : ["CANCELLED"];

        default:
          return [];
      }
    }

    const allowed = new Set<Task["status"]>();

    // Assignee transitions
    if (isAssignee) {
      if (currentStatus === "NEW") {
        allowed.add("IN_PROGRESS");
      }

      if (currentStatus === "IN_PROGRESS") {
        allowed.add("REVIEW_PENDING");
      }

      if (currentStatus === "TESTING_FAILED") {
        allowed.add("IN_PROGRESS");
      }

      if (currentStatus === "DEPLOYMENT_PENDING") {
        allowed.add("COMPLETED");
      }
    }

    // Reviewer transitions
    if (isReviewer) {
      if (currentStatus === "REVIEW_PENDING") {
        allowed.add("REVIEW_IN_PROGRESS");
        allowed.add("TESTING_FAILED");
      }

      if (currentStatus === "REVIEW_IN_PROGRESS") {
        allowed.add("DEPLOYMENT_PENDING");
        allowed.add("COMPLETED");
        allowed.add("TESTING_FAILED");
      }
    }

    return Array.from(allowed);
  }

  const hasActiveFilters = useMemo(() => {
    return (
      (taskFilters.projects?.length ?? 0) > 0 ||
      (taskFilters.assignees?.length ?? 0) > 0 ||
      (taskFilters.reviewers?.length ?? 0) > 0 ||
      (taskFilters.statuses?.length ?? 0) > 0 ||
      (taskFilters.priorities?.length ?? 0) > 0 ||
      taskFilters.overdue !== null
    );
  }, [taskFilters]);

  const activeFiltersCount = useMemo(() => {
    return (
      (taskFilters.projects?.length ?? 0) +
      (taskFilters.assignees?.length ?? 0) +
      (taskFilters.reviewers?.length ?? 0) +
      (taskFilters.statuses?.length ?? 0) +
      (taskFilters.priorities?.length ?? 0) +
      (taskFilters.overdue !== null ? 1 : 0)
    );
  }, [taskFilters]);

  const handleClearAllFilters = () => {
    setTaskFilters({
      projects: [],
      assignees: [],
      reviewers: [],
      statuses: [],
      priorities: [],
      overdue: null,
    });
    setCurrentPage(1);
  };

  const removeFilterItem = (
    key: keyof TaskFilterState,
    valueToRemove: string,
  ) => {
    setTaskFilters((prev) => ({
      ...prev,
      [key]: ((prev[key] as string[]) || []).filter(
        (val) => val !== valueToRemove,
      ),
    }));
    setCurrentPage(1);
  };

  const activeFilterChips = useMemo(() => {
    const chips: React.ReactNode[] = [];

    // Projects
    (taskFilters.projects || []).forEach((projId) => {
      // const projName = getProjectById(projId)?.name || projId;
      const matchingTask = localTasks.find(
        (t: any) =>
          String(t.projectId || t.project || t.project_id) === String(projId),
      );

      const projName =
        getProjectById(projId)?.name ||
        (matchingTask as any)?.projectName ||
        (matchingTask as any)?.project_name ||
        `Project #${projId}`;
      chips.push(
        <span
          key={`project-${projId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Project: {projName}
          <button
            onClick={() => removeFilterItem("projects", projId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Assignees
    (taskFilters.assignees || []).forEach((assigneeId) => {
      const assigneeName = getUserById(assigneeId)?.name || assigneeId;
      chips.push(
        <span
          key={`assignee-${assigneeId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Assignee: {assigneeName}
          <button
            onClick={() => removeFilterItem("assignees", assigneeId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Reviewers
    (taskFilters.reviewers || []).forEach((reviewerId) => {
      const reviewerName = getUserById(reviewerId)?.name || reviewerId;
      chips.push(
        <span
          key={`reviewer-${reviewerId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Reviewer: {reviewerName}
          <button
            onClick={() => removeFilterItem("reviewers", reviewerId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Statuses
    (taskFilters.statuses || []).forEach((status) => {
      chips.push(
        <span
          key={`status-${status}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Status: {formatStatusLabel(status)}
          <button
            onClick={() => removeFilterItem("statuses", status)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Priorities
    (taskFilters.priorities || []).forEach((priority) => {
      chips.push(
        <span
          key={`priority-${priority}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Priority: {priority}
          <button
            onClick={() => removeFilterItem("priorities", priority)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Overdue
    if (taskFilters.overdue !== null) {
      chips.push(
        <span
          key="overdue-filter"
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Overdue: {taskFilters.overdue ? "Yes" : "No"}
          <button
            onClick={() =>
              setTaskFilters((prev) => ({
                ...prev,
                overdue: null,
              }))
            }
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    }
    return chips;
  }, [taskFilters, users, projectOptions]);

  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement>(null);

  const [activeTask, setActiveTask] = useState<Task | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    async function load() {
      const [{ data: userData }, { data: projectData }] = await Promise.all([
        callBackend("users/assignable/"),
        callBackend("projects/"),
      ]);

      if (userData.status) {
        setUsers(((userData.data as BackendUser[]) || []).map(mapUser));
      }
      if (projectData.status) {
        const projects =
          (projectData.data as Array<{ id: number; name: string }>) || [];
        setProjectOptions(
          projects.map((item) => ({ id: String(item.id), name: item.name })),
        );
      }
    }

    void load();
  }, []);

  useEffect(() => {
    void reloadTasks();
  }, [
    filterText,
    currentPage,
    pageSize,
    taskFilters.projects,
    taskFilters.assignees,
    taskFilters.reviewers,
    taskFilters.statuses,
    taskFilters.priorities,
    taskFilters.overdue,
    sortColumn,
    sortOrder,
  ]);

  useEffect(() => {
    const statuses = searchParams.getAll("status");
    const priorities = searchParams.getAll("priority");
    const assignees = searchParams.getAll("assignee");

    const overdue = searchParams.get("overdue");

    setTaskFilters((prev) => ({
      ...prev,
      statuses,
      priorities,
      assignees,
      overdue: overdue === "true" ? true : overdue === "false" ? false : null,
    }));
  }, [searchParams]);

  const paged = localTasks;
  const selectablePaged = paged.filter(
    (task) => !["COMPLETED", "CLOSED", "CANCELLED"].includes(task.status),
  );

  const allPagedSelected =
    selectablePaged.length > 0 &&
    selectablePaged.every((task) => selectedTaskIds.has(task.id));

  const handleEditTask = (task: Task) => {
    setPageLoading(true);
    router.push(`/tasks/${task.id}/edit`);
  };

  async function delegateTask(task: Task) {
    const { data } = await callBackend(`tasks/${task.id}/delegate/`, "POST", {
      user_ids: delegatedUsers.map(Number),
    });

    if (!data.status) {
      setToastData({
        type: "error",
        message: "Failed to update observers",
      });
      return;
    }

    await reloadTasks();
    setModal(null);

    setToastData({
      type: "success",
      message: "Observers updated successfully",
    });
  }

  function confirmDelegateTask(task: Task) {
    setConfirmModal({
      isOpen: true,
      heading: "Manage Observers",
      statement: "Are you sure you want to update the observer list?",
      confirmText: "Save",
      confirmColor: "green",

      onConfirm: async () => {
        try {
          setPageLoading(true);

          await delegateTask(task);
        } finally {
          setPageLoading(false);
        }
      },
    });
  }

  const handleDelegateTask = (task: Task) => {
    setDelegatedUsers((task.delegatedTo || []).map(String));

    setModal({
      type: "delegate",
      task,
    });
  };

  const handleUpdateStatus = (task: Task) => {
    setSelectedStatus("");
    setStatusRemarks("");
    setHoldReason("");
    setCancelReason("");
    setClosureDate(task.closureDate || "");

    setModal({
      type: "edit-status",
      task,
    });
  };

  const handleCloseTask = (task: Task) => {
    setModal({
      type: "close",
      task,
    });
  };

  async function reloadTasks() {
    const params = new URLSearchParams();

    if (filterText.trim()) {
      params.append("search", filterText.trim());
    }

    taskFilters.assignees.forEach((id) => {
      params.append("assignee", id);
    });

    taskFilters.reviewers.forEach((id) => {
      params.append("reviewer", id);
    });

    taskFilters.statuses.forEach((status) => {
      params.append("status", status);
    });

    taskFilters.priorities.forEach((priority) => {
      params.append("priority", priority.toUpperCase());
    });

    taskFilters.projects.forEach((project) => {
      params.append("project", project);
    });

    if (taskFilters.overdue !== null && taskFilters.overdue !== undefined) {
      params.append("overdue", String(taskFilters.overdue));
    }

    params.append("page", String(currentPage));
    params.append("page_size", String(pageSize));
    params.append("sort", String(sortColumn));
    params.append("order", String(sortOrder));

    const { data } = await callBackend(`tasks/?${params.toString()}`);

    if (data?.status) {
      const paginatedData = data.data as {
        count: number;
        results: BackendTask[];
      };

      setLocalTasks((paginatedData.results || []).map(mapTask));

      setTotalRecords(paginatedData.count || 0);
    }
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

  function toggleSelectTask(taskId: string) {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  function toggleSelectAllPaged() {
    if (allPagedSelected) {
      setSelectedTaskIds((prev) => {
        const next = new Set(prev);
        // paged.forEach((task) => next.delete(task.id));
        selectablePaged.forEach((task) => next.delete(task.id));
        return next;
      });
      return;
    }

    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      // paged.forEach((task) => next.add(task.id));
      selectablePaged.forEach((task) => next.add(task.id));
      return next;
    });
  }

  async function applyStatusUpdate() {
    if (!modal?.task) return;

    if (!selectedStatus) {
      setToastData({
        type: "error",
        message: "Please select a status",
      });
      return;
    }

    if (selectedStatus === "ON_HOLD" && !holdReason.trim()) {
      setToastData({
        type: "error",
        message: "Please provide a hold reason",
      });
      return;
    }

    if (selectedStatus === "CANCELLED" && !cancelReason.trim()) {
      setToastData({
        type: "error",
        message: "Please provide a cancellation reason",
      });
      return;
    }

    if (
      !["ON_HOLD", "CANCELLED"].includes(selectedStatus) &&
      !statusRemarks.trim()
    ) {
      setToastData({
        type: "error",
        message: "Please provide remarks",
      });
      return;
    }

    const response = await callBackend(
      `tasks/${modal.task?.id}/transition/`,
      "POST",
      {
        status: selectedStatus,
        remarks: statusRemarks,
        hold_reason: selectedStatus === "ON_HOLD" ? holdReason : undefined,
        cancel_reason:
          selectedStatus === "CANCELLED" ? cancelReason : undefined,
        closure_date:
          selectedStatus === "CLOSED" && closureDate ? closureDate : undefined,
      },
    );

    setStatusRemarks("");
    setHoldReason("");
    setCancelReason("");

    if (!response.data.status) {
      setToastData({
        type: "error",
        message:
          response.data.message || response.data.error || "Operation failed",
      });
      return;
    }

    await reloadTasks();
    setToastData({
      type: "success",
      message: "Task status updated successfully",
    });
    setModal(null);
  }

  async function applyCancel(remarks = "") {
    if (!modal?.task) return;

    const response = await callBackend(
      `tasks/${modal.task.id}/transition/`,
      "POST",
      {
        status: "CANCELLED",
        cancel_reason: remarks,
      },
    );

    if (!response.data.status) {
      setToastData({
        type: "error",
        message:
          response.data.message || response.data.error || "Operation failed",
      });
      return;
    }

    await reloadTasks();
    setTaskRemarks("");
    setModal(null);
  }

  async function applyBulkDelete() {
    const ids = Array.from(selectedTaskIds);
    setModal(null);
    setSelectedTaskIds(new Set());

    const deletableTasks = localTasks.filter(
      (task) =>
        ids.includes(task.id) &&
        !["CLOSED", "COMPLETED", "CANCELLED"].includes(task.status),
    );

    await Promise.all(
      deletableTasks.map((task) => callBackend(`tasks/${task.id}/`, "DELETE")),
    );

    const blockedCount = ids.length - deletableTasks.length;

    if (blockedCount > 0) {
      setToastData({
        type: "warning",
        message: `${blockedCount} task(s) were skipped because completed, closed or cancelled tasks cannot be deleted.`,
      });
    }

    await reloadTasks();
  }

  const columns: TableColumn[] = [
    ...(permissions.canDeleteTask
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
            align: "center" as const,
            render: (_value: unknown, row: Record<string, unknown>) => {
              const task = row as unknown as Task;
              if (
                task.status === "CLOSED" ||
                task.status === "COMPLETED" ||
                task.status === "CANCELLED"
              ) {
                return null;
              }
              return (
                <input
                  type="checkbox"
                  checked={selectedTaskIds.has(task.id)}
                  onChange={() => toggleSelectTask(task.id)}
                  className="h-4 w-4 cursor-pointer accent-[#00338d]"
                />
              );
            },
          },
        ]
      : []),
    {
      key: "title",
      label: "Task / Project",
      sortable: true,
      render: (value, row) => {
        const task = row as unknown as Task;
        return (
          <div className="flex flex-col min-w-[200px]">
            <button
              onClick={() => router.push(`/tasks/${task.id}`)}
              className="text-blue-600 hover:underline font-semibold cursor-pointer text-left text-sm"
            >
              {String(value)}
            </button>
            <span className="text-[12px] text-slate-800 dark:text-slate-400 font-normal mt-0.5 leading-tight">
              {task.project_name || "-"}
            </span>
          </div>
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
            observerIds={[]}
            projectManagerIds={[]}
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
            observerIds={[]}
            projectManagerIds={[]}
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
        const observerIds = task.delegatedTo;
        return (
          <PeopleCell
            assigneeIds={[]}
            reviewerIds={[]}
            observerIds={observerIds}
            projectManagerIds={[]}
            getUserById={getUserById}
          />
        );
      },
    },
    {
      key: "projectManagers",
      label: "Managers",
      align: "center",
      render: (_, row) => {
        const task = row as unknown as Task;
        const projectManagerIds = task.projectManagers;
        return (
          <PeopleCell
            assigneeIds={[]}
            reviewerIds={[]}
            observerIds={[]}
            projectManagerIds={projectManagerIds}
            getUserById={getUserById}
          />
        );
      },
    },
    // {
    //   key: "delegatedTo",
    //   label: "Observers",
    //   align: "center",
    //   render: (_, row) => {
    //     const task = row as unknown as Task;
    //     const names = task.delegatedToNames || [];
    //     if (names.length === 0) {
    //       return (
    //         <span className="text-xs text-slate-700 dark:text-slate-300">
    //           -
    //         </span>
    //       );
    //     }
    //     const tooltipText = names.join(", ");
    //     return (
    //       <Tooltip text={tooltipText}>
    //         <div className="flex -space-x-1.5 overflow-visible py-0.5 justify-center">
    //           {names.slice(0, 3).map((name, idx) => (
    //             <div key={idx} className="relative cursor-pointer">
    //               <Avatar name={name} size="sm" />
    //             </div>
    //           ))}
    //           {names.length > 3 && (
    //             <div
    //               className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[10px] border border-white dark:border-slate-800 shrink-0 select-none cursor-pointer relative"
    //               style={{ zIndex: 0 }}
    //             >
    //               +{names.length - 3}
    //             </div>
    //           )}
    //         </div>
    //       </Tooltip>
    //     );
    //   },
    // },
    {
      key: "category",
      label: "Category",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {formatTaskCategory(String(value))}
        </span>
      ),
    },
    {
      key: "priority",
      label: "Priority",
      sortable: true,
      align: "center",
      render: (value) => (
        <Badge variant="priority" value={String(value)} context="task" />
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      align: "center",
      render: (value) => (
        <Badge variant="status" value={String(value)} context="task" />
      ),
    },
    {
      key: "createdAt",
      label: "Assigned On",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">
          {value ? formatDate(String(value)) : "-"}
        </span>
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

        if (
          !task.plannedCompletionDate ||
          task.status === "CANCELLED" ||
          task.status === "ON_HOLD"
        ) {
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
      key: "remarks",
      label: "Remarks",
      render: (value) => {
        const text = value ? String(value) : "-";

        return (
          <Tooltip text={text}>
            <span className="line-clamp-2 text-xs text-slate-700 dark:text-slate-300">
              {text}
            </span>
          </Tooltip>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      sticky: "right",
      render: (_value, row) => {
        const task = row as unknown as Task;

        return (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={(e) => {
                e.stopPropagation();

                const rect = e.currentTarget.getBoundingClientRect();

                const MENU_WIDTH = 176;
                const VIEWPORT_PADDING = 8;

                const menuHeight = menuRef.current?.offsetHeight ?? 220;

                let left = rect.right - MENU_WIDTH;
                let top = rect.bottom;

                // Keep inside viewport horizontally
                left = Math.max(
                  VIEWPORT_PADDING,
                  Math.min(
                    left,
                    window.innerWidth - MENU_WIDTH - VIEWPORT_PADDING,
                  ),
                );

                // Keep inside viewport vertically
                top = Math.max(
                  VIEWPORT_PADDING,
                  Math.min(
                    top,
                    window.innerHeight - menuHeight - VIEWPORT_PADDING,
                  ),
                );

                setMenuPosition({
                  top,
                  left,
                });

                setActiveTask(task);

                setOpenActionMenu(openActionMenu === task.id ? null : task.id);

                setActiveTask(task);
                setOpenActionMenu(openActionMenu === task.id ? null : task.id);
              }}
              className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <MoreVertical className="h-5 w-5 text-slate-600 dark:text-slate-200" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Tasks" }]}
      />

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-[#00072D] p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          {/* Left Section */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Tooltip text="Apply filters">
              <button
                suppressHydrationWarning
                onClick={() => setShowFilterModal(true)}
                className="relative flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg w-9 h-9 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer text-slate-700 dark:text-white"
              >
                <Filter className="h-4 w-4" />
                {activeFiltersCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-blue-500"></span>
                )}
              </button>
            </Tooltip>
          </div>

          {/* Center Section */}
          <div className="flex-1 min-w-[280px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => {
                setFilterText(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search task..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700/80 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00338d] dark:focus:ring-blue-500"
            />
          </div>

          {/* Right Section */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {permissions.canDeleteTask && selectedTaskIds.size > 0 && (
              <button
                onClick={() => setModal({ type: "delete-confirm" })}
                className="bg-red-600 dark:bg-red-800 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Delete Selected ({selectedTaskIds.size})
              </button>
            )}
            <Tooltip text="Create a new task">
              <button
                onClick={() => {
                  setPageLoading(true);
                  router.push("/tasks/add");
                }}
                className="flex items-center gap-1.5 bg-[#00338d] text-white text-sm font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#002266] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> New Task
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Active Filters row */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-900 pt-2 mt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                Apply filters{" "}
                <span className="bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-bold text-[10px] leading-none">
                  {activeFiltersCount}
                </span>
                :
              </span>
              {activeFilterChips}
            </div>
            <button
              onClick={handleClearAllFilters}
              className="flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear all
            </button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={paged as unknown as Record<string, unknown>[]}
        currentPage={currentPage}
        pageSize={pageSize}
        totalRecords={totalRecords}
        sortColumn={sortColumn}
        sortOrder={sortOrder}
        onSort={handleSort}
        onPageChange={setCurrentPage}
        onPageSizeChange={handlePageSizeChange}
        dense={true}
      />

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 !m-0">
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full p-6 max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-800 dark:text-slate-100">
                {modal.type === "edit-status" && "Update Task Status"}
                {modal.type === "delegate" && "Manage Observers"}
                {modal.type === "delete-confirm" && "Delete Tasks"}
              </h2>
              <button
                onClick={() => {
                  setModal(null);
                }}
                className="text-slate-400 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal.type === "edit-status" && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Task: <strong>{modal.task?.title}</strong>
                </p>
                <select
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as Task["status"] | "")
                  }
                  className="cursor-pointer w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                >
                  <option value="">Please select</option>
                  {modal.task &&
                    getAllowedStatuses(modal.task, currentUser).map((item) => (
                      <option key={item} value={item}>
                        {formatStatusLabel(item)}
                      </option>
                    ))}
                </select>

                {selectedStatus === "CLOSED" && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Closure Date
                    </label>

                    <input
                      type="date"
                      value={closureDate}
                      onChange={(e) => setClosureDate(e.target.value)}
                      className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                    />

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Defaults to the task's completed date.
                      <br />
                      Change only if required.
                    </p>
                  </div>
                )}

                {!["ON_HOLD", "CANCELLED"].includes(selectedStatus) && (
                  <textarea
                    rows={3}
                    value={statusRemarks}
                    onChange={(e) => setStatusRemarks(e.target.value)}
                    placeholder="Remarks"
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                  />
                )}

                {selectedStatus === "ON_HOLD" && (
                  <textarea
                    rows={3}
                    value={holdReason}
                    onChange={(e) => setHoldReason(e.target.value)}
                    placeholder="Reason for putting task on hold"
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                  />
                )}

                {selectedStatus === "CANCELLED" && (
                  <textarea
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation"
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                  />
                )}

                <button
                  onClick={() => void applyStatusUpdate()}
                  className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
                >
                  Save Status
                </button>
              </div>
            )}

            {modal?.type === "delegate" && modal.task && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-bold text-slate-800 dark:text-slate-100">
                      Manage Observers
                    </h2>
                    <button
                      onClick={() => setModal(null)}
                      className="text-slate-400 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Manage observers for: <strong>{modal.task.title}</strong>
                    </p>

                    <MultiSelect
                      options={users
                        .filter((u) => {
                          if (!modal?.task) return false;

                          // 1. Exclude Super Admins
                          const normalizedRole = (u.role || "")
                            .toUpperCase()
                            .replace(/[\s_-]/g, "");
                          const isNotSuperAdmin =
                            normalizedRole !== "SUPERADMIN";

                          return isNotSuperAdmin;
                        })
                        .map((u) => ({
                          id: u.id,
                          label: u.name,
                        }))}
                      preSelectedIds={delegatedUsers}
                      onChange={(selected) =>
                        setDelegatedUsers(selected.map(String))
                      }
                    />

                    <button
                      onClick={() => confirmDelegateTask(modal.task as Task)}
                      className="w-full bg-amber-600 text-white font-semibold py-2 rounded-lg hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            )}

            {modal.type === "close" && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Close task: <strong>{modal.task?.title}</strong>?
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setModal(null)}
                    className="cursor-pointer flex-1 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() =>
                      setModal({
                        type: "remarks",
                        task: modal.task,
                      })
                    }
                    className="cursor-pointer flex-1 bg-green-600 text-white font-semibold py-2 rounded-lg hover:bg-green-700"
                  >
                    Confirm Close
                  </button>
                </div>
              </div>
            )}

            {modal.type === "remarks" && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Provide remarks for task:
                  <strong>{modal.task?.title}</strong>
                </p>

                <textarea
                  value={taskRemarks}
                  onChange={(e) => setTaskRemarks(e.target.value)}
                  rows={4}
                  placeholder="Enter remarks..."
                  className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                />

                <div className="flex gap-2">
                  <button
                    onClick={() => applyCancel("")}
                    className="flex-1 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg cursor-pointer py-2 text-sm"
                  >
                    Continue without remarks
                  </button>

                  <button
                    disabled={!taskRemarks.trim()}
                    onClick={() => applyCancel(taskRemarks)}
                    className="flex-1 bg-green-600 text-white cursor-pointer rounded-lg py-2 text-sm font-semibold hover:bg-green-700 disabled:opacity-40"
                  >
                    Continue with remarks
                  </button>
                </div>
              </div>
            )}

            {modal.type === "delete-confirm" && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Are you sure you want to delete{" "}
                  <strong>{selectedTaskIds.size}</strong> task
                  {selectedTaskIds.size > 1 ? "s" : ""}? This action cannot be
                  undone.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setModal(null)}
                    className="flex-1 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => void applyBulkDelete()}
                    className="flex-1 bg-red-600 text-white font-semibold py-2 rounded-lg hover:bg-red-700 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {validationPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="font-bold text-red-600 mb-2">Validation Error</h3>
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
      {pageLoading && <LoadingOverlay />}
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
      {mounted && (
        <TaskFilterModal
          open={showFilterModal}
          projects={projectOptions}
          tasks={localTasks}
          users={users}
          appliedFilters={taskFilters}
          onApply={(filters) => {
            setTaskFilters(filters);
            setCurrentPage(1);
          }}
          onClose={() => setShowFilterModal(false)}
        />
      )}
      {toastData && (
        <Toast
          type={toastData.type}
          message={toastData.message}
          onClose={() => setToastData(null)}
        />
      )}
      {openActionMenu &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998]"
              onClick={() => setOpenActionMenu(null)}
            />

            <div
              ref={menuRef}
              className="fixed z-[9999] w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-xl dark:shadow-slate-900 overflow-y-auto"
              style={{
                top: menuPosition.top,
                left: menuPosition.left,
                maxHeight: "calc(100vh - 16px)",
              }}
            >
              {activeTask && (
                <>
                  {(canManageTask(activeTask, currentUser) ||
                    activeTask.createdById === currentUser.id) &&
                    activeTask.status != "CLOSED" &&
                    activeTask.status != "COMPLETED" &&
                    activeTask.status != "CANCELLED" && (
                      <button
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleEditTask(activeTask);
                        }}
                        className="cursor-pointer w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        Edit
                      </button>
                    )}

                  <button
                    onClick={() => {
                      setOpenActionMenu(null);
                      setSelectedLogTask({
                        id: activeTask.id,
                        title: activeTask.title,
                      });
                      setLogModalOpen(true);
                    }}
                    className="cursor-pointer w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    View Activity Logs
                  </button>

                  {permissions.canUpdateTaskStatus &&
                    activeTask.status !== "CLOSED" &&
                    activeTask.status !== "CANCELLED" &&
                    !(
                      activeTask.status === "COMPLETED" &&
                      !canManageTask(activeTask, currentUser)
                    ) && (
                      <button
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleUpdateStatus(activeTask);
                        }}
                        className="cursor-pointer w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        Update Status
                      </button>
                    )}

                  {canManageTask(activeTask, currentUser) &&
                    activeTask.status !== "CLOSED" &&
                    activeTask.status !== "CANCELLED" && (
                      <button
                        onClick={() => {
                          setOpenActionMenu(null);
                          handleDelegateTask(activeTask);
                        }}
                        className="cursor-pointer w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        Manage Observers
                      </button>
                    )}
                </>
              )}
            </div>
          </>,
          document.body,
        )}
      <ItemActivityModal
        isOpen={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setSelectedLogTask(null);
        }}
        entityId={selectedLogTask ? Number(selectedLogTask.id) : null}
        entityType="tasks"
        entityTitle={selectedLogTask?.title}
      />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense>
      <TasksPageInner />
    </Suspense>
  );
}
