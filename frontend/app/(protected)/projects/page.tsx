"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { TableColumn } from "@/components/DataTable";
import {
  mapProject,
  mapUser,
  type BackendProject,
  type BackendUser,
} from "@/lib/api";
import { callBackend, formatDate } from "@/lib/helpers";
import Avatar from "@/components/Avatar";
import { useRole } from "@/lib/RoleContext";
import type { AppUser, Project } from "@/lib/types";
import {
  Plus,
  X,
  MoreVertical,
  Filter,
  Search,
  Archive,
  Trash2,
} from "lucide-react";
import Tooltip from "@/components/Tooltip";
import { useRouter } from "next/navigation";
import MultiSelect from "@/components/MultiselectDropdown";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmModal";
import DeleteModal from "@/components/DeleteModal";
import BulkDeleteModal from "@/components/BulkDeleteModal";
import DeleteAllModal from "@/components/DeleteAllModal";
import ItemActivityModal from "@/components/ItemActivityModal";
import ProjectFilterModal, {
  ProjectFilterState,
} from "@/components/ProjectFilterModal";
import { createPortal } from "react-dom";
import Badge from "@/components/Badge";

// const PROJECT_STATUSES = ["Active", "Completed"] as const;
const PROJECT_STATUSES = ["Active", "On Hold", "Revoked", "Completed"] as const;

const statusColor: Record<string, string> = {
  Active:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",

  "On Hold":
    "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",

  Revoked: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",

  Completed:
    "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
};

function projectStatusToApi(
  status: Project["status"],
): "ACTIVE" | "ON_HOLD" | "REVOKED" | "COMPLETED" {
  if (status === "Completed") return "COMPLETED";
  if (status === "On Hold") return "ON_HOLD";
  if (status === "Revoked") return "REVOKED";
  return "ACTIVE";
}

export default function ProjectsPage() {
  const router = useRouter();
  const { permissions, currentUser } = useRole();
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState("code");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [pageSize, setPageSize] = useState(20);

  const [users, setUsers] = useState<AppUser[]>([]);
  const getUserById = (userId: string) =>
    users.find((user) => user.id === userId);
  const [localProjects, setLocalProjects] = useState<Project[]>([]);
  const [filterText, setFilterText] = useState("");
  const [filterStatus, setFilterStatus] = useState<"" | Project["status"]>("");
  const [filterOwnerId, setFilterOwnerId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<null | {
    type: "create" | "edit" | "update" | "delegate" | "addMembers";
    project?: Project;
  }>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    status: "Active" as Project["status"],
    teamSize: 1,
    delegateToIds: [] as string[],
    assignedAdminId: "",
  });
  const [validationPopup, setValidationPopup] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{
    name?: boolean;
    description?: boolean;
    assignedAdminId?: boolean;
  }>({});
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [selectedProjectIds, setSelectedProjectIds] = useState<Set<string>>(
    new Set(),
  );

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);

  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);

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

  const [showFilterModal, setShowFilterModal] = useState(false);

  const [menuPosition, setMenuPosition] = useState({
    top: 0,
    left: 0,
  });

  const menuRef = useRef<HTMLDivElement>(null);

  const [openActionMenu, setOpenActionMenu] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<Project | null>(null);

  const [projectFilters, setProjectFilters] = useState<ProjectFilterState>({
    projects: [],
    statuses: [],
    owners: [],
    delegatedUsers: [],
  });
  const [showArchived, setShowArchived] = useState(false);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedLogProject, setSelectedLogProject] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  const projectManagerOptions = users
    .filter((user) => {
      // Only include Project Managers (excluding Super Admin & Resources)
      const normalizedRole = (user.role || "")
        .toUpperCase()
        .replace(/[\s_-]/g, "");
      const isProjectManager = normalizedRole === "PROJECTMANAGER";

      // Exclude the person who is already the owner of this project
      const isCurrentOwner =
        modal?.project?.ownerId &&
        String(user.id) === String(modal.project.ownerId);

      return isProjectManager && !isCurrentOwner;
    })
    .map((user) => ({
      id: user.id,
      label: user.name,
    }));

  // Live copy of the project shown in the modal, so the members list
  // refreshes automatically after reloadProjects().
  const modalProject = modal?.project
    ? (localProjects.find((p) => p.id === modal.project!.id) ?? modal.project)
    : null;
  const existingMembers: AppUser[] = modalProject?.members ?? [];

  useEffect(() => {
    async function load() {
      const [{ data: projectData }, { data: userData }] = await Promise.all([
        callBackend(showArchived ? "projects/archived/" : "projects/"),
        callBackend("users/assignable/"),
      ]);

      if (projectData.status) {
        const payload = (projectData.data as BackendProject[]) || [];
        setLocalProjects(payload.map(mapProject));
      }

      if (userData.status) {
        const payload = (userData.data as BackendUser[]) || [];
        setUsers(payload.map(mapUser));
      }
    }

    void load();
  }, [showArchived]);

  const sortedRows = useMemo(() => {
    const normalizedFilterText = filterText.trim().toLowerCase();
    const mutable = localProjects.filter((project) => {
      const ownerName =
        getUserById(String(project.ownerId))?.name?.toLowerCase() ?? "";
      const delegatedNames =
        project.delegatedToNames?.map((n) => n.toLowerCase()) ?? [];
      const matchesText =
        normalizedFilterText.length === 0 ||
        project.name.toLowerCase().includes(normalizedFilterText) ||
        project.code.toLowerCase().includes(normalizedFilterText) ||
        project.description.toLowerCase().includes(normalizedFilterText) ||
        ownerName.includes(normalizedFilterText) ||
        delegatedNames.some((name) => name.includes(normalizedFilterText));
      // const matchesStatus = !filterStatus || project.status === filterStatus;
      // const matchesOwner = !filterOwnerId || project.ownerId === filterOwnerId;
      const matchesProject =
        projectFilters.projects.length === 0 ||
        projectFilters.projects.includes(project.id);
      const matchesStatus =
        projectFilters.statuses.length === 0 ||
        projectFilters.statuses.includes(project.status);

      const matchesOwner =
        projectFilters.owners.length === 0 ||
        projectFilters.owners.includes(project.ownerId);

      const matchesDelegated =
        projectFilters.delegatedUsers.length === 0 ||
        project.delegatedToIds?.some((id) =>
          projectFilters.delegatedUsers.includes(id),
        );
      return (
        matchesText &&
        matchesStatus &&
        matchesOwner &&
        matchesDelegated &&
        matchesProject
      );
    });
    mutable.sort((a, b) => {
      const l = String(a[sortColumn as keyof Project] ?? "");
      const r = String(b[sortColumn as keyof Project] ?? "");
      if (l < r) return sortOrder === "asc" ? -1 : 1;
      if (l > r) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
    return mutable;
  }, [
    localProjects,
    sortColumn,
    sortOrder,
    filterText,
    filterStatus,
    filterOwnerId,
    projectFilters,
  ]);

  const paged = sortedRows.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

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

  function toggleSelectProject(projectId: string) {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);

      if (next.has(projectId)) {
        next.delete(projectId);
      } else {
        next.add(projectId);
      }

      return next;
    });
  }

  const allPagedSelected =
    paged.length > 0 &&
    paged.every((project) => selectedProjectIds.has(project.id));

  function toggleSelectAllPaged() {
    setSelectedProjectIds((prev) => {
      const next = new Set(prev);

      if (allPagedSelected) {
        paged.forEach((project) => next.delete(project.id));
      } else {
        paged.forEach((project) => next.add(project.id));
      }

      return next;
    });
  }

  function navigateToProject(projectId: string) {
    setPageLoading(true);
    router.push(`/projects/${projectId}`);
  }

  function navigateToProjectLogs(projectId: string) {
    setPageLoading(true);
    router.push(`/projects/${projectId}/logs`);
  }

  function navigateToNewTaskPage() {
    setPageLoading(true);
    router.push(`/tasks/add`);
  }

  async function reloadProjects() {
    const endpoint = showArchived ? "projects/archived/" : "projects/";

    const { data } = await callBackend(endpoint);

    if (data.status) {
      setLocalProjects(((data.data as BackendProject[]) || []).map(mapProject));
    }
  }

  async function applyCreate() {
    const errors: { name?: boolean; assignedAdminId?: boolean } = {};
    const missing: string[] = [];

    if (!form.name.trim()) {
      errors.name = true;
      missing.push("Project Name");
    }

    if (currentUser.role === "Super Admin" && !form.assignedAdminId) {
      errors.assignedAdminId = true;
      missing.push("Project Manager");
    }

    if (missing.length > 0) {
      setFormErrors(errors);
      setValidationPopup(
        `The following fields are mandatory and cannot be blank: ${missing.join(", ")}`,
      );
      return;
    }

    try {
      setLoading(true);

      const payload: any = {
        name: form.name.trim(),
        description: form.description.trim(),
        status: projectStatusToApi(form.status),
        team_size: form.teamSize,
      };

      if (form.assignedAdminId) {
        payload.lead_id = Number(form.assignedAdminId);
      }

      const { data } = await callBackend("projects/", "POST", payload);

      const rawData = data as any;
      const isSuccess = rawData.status === true || rawData.id;

      if (isSuccess) {
        await reloadProjects();

        setForm({
          name: "",
          description: "",
          status: "Active",
          teamSize: 1,
          delegateToIds: [],
          assignedAdminId: "",
        });

        setFormErrors({});
        setModal(null);

        setToast({
          type: "success",
          message: "Project created successfully",
        });
      } else {
        setValidationPopup(
          rawData.message || rawData.error || "Failed to create project",
        );
      }
    } catch (err) {
      setValidationPopup("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }

  async function applyUpdate() {
    if (!modal?.project) return;
    if (form.status === "Completed") {
      await callBackend(`projects/${modal.project.id}/complete/`, "POST", {});
    } else if (form.status === "On Hold") {
      await callBackend(`projects/${modal.project.id}/hold/`, "POST", {});
    } else if (form.status === "Revoked") {
      await callBackend(`projects/${modal.project.id}/revoked/`, "POST", {});
    } else {
      await callBackend(`projects/${modal.project.id}/reopen/`, "POST", {});
    }
    await callBackend(`projects/${modal.project.id}/`, "PATCH", {
      status: projectStatusToApi(form.status),
    });
    await reloadProjects();
    setModal(null);
  }

  async function applyEdit() {
    if (!modal?.project) return;
    const errors: { name?: boolean } = {};
    const missing: string[] = [];
    if (!form.name.trim()) {
      errors.name = true;
      missing.push("Project Name");
    }
    if (missing.length > 0) {
      setFormErrors(errors);
      setValidationPopup(
        `The following fields are mandatory and cannot be blank: ${missing.join(", ")}`,
      );
      return;
    }
    setFormErrors({});
    const { data } = await callBackend(
      `projects/${modal.project.id}/`,
      "PATCH",
      {
        name: form.name.trim(),
        description: form.description.trim(),
        team_size: form.teamSize,
      },
    );
    if (!data.status) return;
    await reloadProjects();
    setModal(null);
  }

  async function confirmEditAndSave() {
    if (!modal?.project) return;

    setConfirmModal({
      isOpen: true,
      heading: "Confirm Changes",
      statement: "Do you want to save changes?",
      confirmText: "Confirm",
      confirmColor: "green",
      onConfirm: async () => {
        try {
          setLoading(true);

          await applyEdit();

          setToast({
            type: "success",
            message: `${form.name} is edited successfully`,
          });
        } finally {
          setLoading(false);
        }
      },
    });
  }

  async function applyDelegate() {
    if (!modal?.project || !form.delegateToIds) return;

    await callBackend(`projects/${modal.project.id}/delegate/`, "POST", {
      user_ids: form.delegateToIds.map(Number),
    });
  }

  async function confirmDelegateAndSave() {
    if (!modal?.project) return;

    setConfirmModal({
      isOpen: true,
      heading: "Delegate Project",
      statement:
        "Are you sure you want to move forward and delegate this project to the selected users?",
      confirmText: "Delegate",
      confirmColor: "green",
      onConfirm: async () => {
        try {
          setLoading(true);

          await applyDelegate();

          await reloadProjects();

          setModal(null);

          setToast({
            type: "success",
            message: "Project delegated successfully",
          });
        } finally {
          setLoading(false);
        }
      },
    });
  }

  async function applyAddMembers() {
    if (!modal?.project || selectedMemberIds.length === 0) return;

    try {
      setLoading(true);

      const results = await Promise.all(
        selectedMemberIds.map((userId) =>
          callBackend(`projects/${modal.project!.id}/add_member/`, "POST", {
            user_id: Number(userId),
          }),
        ),
      );

      const failed = results.filter(
        ({ data, res }) => !(data as any)?.status || res?.status !== 200,
      );

      if (failed.length > 0) {
        setToast({
          type: "warning",
          message: `${failed.length} member(s) could not be added.`,
        });
      } else {
        setToast({
          type: "success",
          message: "Members added successfully.",
        });
      }

      await reloadProjects();
      setSelectedMemberIds([]);
    } catch {
      setToast({
        type: "error",
        message: "Failed to add members.",
      });
    } finally {
      setLoading(false);
    }
  }

  function confirmRemoveMember(member: AppUser) {
    if (!modal?.project) return;
    const projectId = modal.project.id;

    setConfirmModal({
      isOpen: true,
      heading: "Remove Member",
      statement: `Are you sure you want to remove ${member.name} from this project?`,
      confirmText: "Remove",
      confirmColor: "red",
      onConfirm: async () => {
        try {
          setLoading(true);

          const { data } = await callBackend(
            `projects/${projectId}/remove_member/`,
            "POST",
            { user_id: Number(member.id) },
          );

          const raw = data as any;

          if (!raw?.status) {
            setToast({
              type: "error",
              message: raw?.detail || "Failed to remove member.",
            });
            return;
          }

          await reloadProjects();

          setToast({
            type: "success",
            message: `${member.name} removed.`,
          });
        } catch {
          setToast({
            type: "error",
            message: "Failed to remove member.",
          });
        } finally {
          setLoading(false);
        }
      },
    });
  }

  async function deleteProject(project: Project) {
    if (project.status === "Completed") {
      setToast({
        type: "warning",
        message: "Completed projects cannot be deleted",
      });
      return;
    }
    try {
      setLoading(true);

      const { data } = await callBackend(`projects/${project.id}/`, "DELETE");

      if (!data.status) {
        setError(data.error || "Failed to delete project");
        return;
      }

      await reloadProjects();

      setToast({
        type: "success",
        message: `${project.name} deleted successfully`,
      });
    } finally {
      setLoading(false);
    }
  }

  async function deleteSelectedProjects() {
    try {
      setLoading(true);
      const deletableProjects = localProjects.filter(
        (project) =>
          selectedProjectIds.has(project.id) && project.status !== "Completed",
      );

      await Promise.all(
        deletableProjects.map((project) =>
          callBackend(`projects/${project.id}/`, "DELETE"),
        ),
      );

      const blockedCount =
        [...selectedProjectIds].length - deletableProjects.length;

      if (blockedCount > 0) {
        setToast({
          type: "warning",
          message: `${blockedCount} completed project(s) were skipped because completed projects cannot be deleted.`,
        });
      }

      await reloadProjects();

      setSelectedProjectIds(new Set());

      setToast({
        type: "success",
        message: "Selected projects deleted successfully",
      });
    } finally {
      setLoading(false);
    }
  }

  async function deleteAllProjects() {
    try {
      setLoading(true);
      await Promise.all(
        localProjects
          .filter((project) => project.status !== "Completed")
          .map((project) => callBackend(`projects/${project.id}/`, "DELETE")),
      );

      await reloadProjects();

      setSelectedProjectIds(new Set());

      setToast({
        type: "success",
        message: "All projects deleted successfully",
      });
    } finally {
      setLoading(false);
    }
  }

  const columns: TableColumn[] = [
    ...(permissions.canDeleteProject ||
    currentUser.role === "Super Admin" ||
    currentUser.role === "Project Manager"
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
              const project = row as unknown as Project;

              if (project.status === "Completed") {
                return null;
              }

              return (
                <input
                  type="checkbox"
                  checked={selectedProjectIds.has(project.id)}
                  onChange={() => toggleSelectProject(project.id)}
                  className="h-4 w-4 cursor-pointer accent-[#00338d]"
                />
              );
            },
          },
        ]
      : []),
    { key: "code", label: "Code", sortable: true, align: "center" },
    {
      key: "name",
      label: "Name",
      sortable: true,
      render: (value, row) => {
        const project = row as unknown as Project;
        const projectId = String(project.id ?? "");
        return (
          <div className="flex flex-col gap-0.5">
            <button
              onClick={() => {
                if (!projectId) return;
                navigateToProject(projectId);
              }}
              className="text-blue-600 hover:underline font-medium cursor-pointer text-left w-fit"
            >
              {String(value)}
            </button>
            {project.description && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal leading-normal max-w-xs break-words">
                {project.description}
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: "ownerId",
      label: "Owner",
      render: (value) => {
        const ownerName = getUserById(String(value))?.name;
        if (!ownerName) return "-";
        return (
          <Tooltip text={`Owner: ${ownerName}`}>
            <div className="flex items-center gap-2 cursor-pointer">
              <Avatar name={ownerName} size="sm" />
              <span className="text-xs">{ownerName}</span>
            </div>
          </Tooltip>
        );
      },
    },
    {
      key: "delegatedTo",
      label: "Delegated To",
      render: (_, row) => {
        const project = row as unknown as Project;
        const names = project.delegatedToNames || [];
        if (names.length === 0) {
          return "-";
        }
        const tooltipText = names.join(", ");
        return (
          <Tooltip text={tooltipText}>
            <div className="flex -space-x-1.5 overflow-visible py-0.5">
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
      key: "status",
      label: "Status",
      sortable: true,
      align: "center",
      render: (value) => (
        <Badge variant="status" value={String(value)} context="project" />
      ),
    },
    {
      key: "createdAt",
      label: "Created",
      sortable: true,
      align: "center",
      render: (value) => (
        <span className="text-xs">{formatDate(String(value))}</span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      render: (_, row) => {
        const project = row as unknown as Project;

        return (
          <div
            className="relative overflow-visible"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();

                const MENU_WIDTH = 176;
                const VIEWPORT_PADDING = 8;

                const menuHeight = menuRef.current?.offsetHeight ?? 300;

                let left = rect.right - MENU_WIDTH;
                let top = rect.bottom;

                // Horizontal bounds
                left = Math.max(
                  VIEWPORT_PADDING,
                  Math.min(
                    left,
                    window.innerWidth - MENU_WIDTH - VIEWPORT_PADDING,
                  ),
                );

                // Vertical bounds
                top = Math.min(
                  top,
                  window.innerHeight - menuHeight - VIEWPORT_PADDING,
                );

                top = Math.max(top, VIEWPORT_PADDING);

                setMenuPosition({ top, left });

                setActiveProject(project);

                setOpenActionMenu(
                  openActionMenu === project.id ? null : project.id,
                );
              }}
              className="p-2 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              <MoreVertical className="h-5 w-5 text-slate-600" />
            </button>
          </div>
        );
      },
    },
  ];

  const hasActiveFilters = useMemo(() => {
    return (
      (projectFilters.projects?.length ?? 0) > 0 ||
      (projectFilters.statuses?.length ?? 0) > 0 ||
      (projectFilters.owners?.length ?? 0) > 0 ||
      (projectFilters.delegatedUsers?.length ?? 0) > 0
    );
  }, [projectFilters]);

  const activeFiltersCount = useMemo(() => {
    return (
      (projectFilters.projects?.length ?? 0) +
      (projectFilters.statuses?.length ?? 0) +
      (projectFilters.owners?.length ?? 0) +
      (projectFilters.delegatedUsers?.length ?? 0)
    );
  }, [projectFilters]);

  const handleClearAllFilters = () => {
    setProjectFilters({
      projects: [],
      statuses: [],
      owners: [],
      delegatedUsers: [],
    });
    setCurrentPage(1);
  };

  const removeFilterItem = (
    key: keyof ProjectFilterState,
    valueToRemove: string,
  ) => {
    setProjectFilters((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((val) => val !== valueToRemove),
    }));
    setCurrentPage(1);
  };

  const activeFilterChips = useMemo(() => {
    const chips: React.ReactNode[] = [];

    // Projects
    (projectFilters.projects || []).forEach((projId) => {
      const projName =
        localProjects.find((p) => p.id === projId)?.name || projId;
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

    // Statuses
    (projectFilters.statuses || []).forEach((status) => {
      chips.push(
        <span
          key={`status-${status}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Status: {status}
          <button
            onClick={() => removeFilterItem("statuses", status)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Owners
    (projectFilters.owners || []).forEach((ownerId) => {
      const ownerName = getUserById(ownerId)?.name || ownerId;
      chips.push(
        <span
          key={`owner-${ownerId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Owner: {ownerName}
          <button
            onClick={() => removeFilterItem("owners", ownerId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    // Delegated Users
    (projectFilters.delegatedUsers || []).forEach((userId) => {
      const userName = getUserById(userId)?.name || userId;
      chips.push(
        <span
          key={`delegated-${userId}`}
          className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 px-2.5 py-1 rounded-md font-medium text-xs shadow-sm"
        >
          Delegated To: {userName}
          <button
            onClick={() => removeFilterItem("delegatedUsers", userId)}
            className="hover:text-red-500 font-bold focus:outline-none cursor-pointer ml-1 text-slate-400"
          >
            ×
          </button>
        </span>,
      );
    });

    return chips;
  }, [projectFilters, localProjects, users]);

  const isResource = currentUser?.role === "Resource";

  if (isResource) {
    return null;
  }

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Projects" },
        ]}
      />

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-950 bg-white dark:bg-[#00072D] p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          {/* Left Section */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <Tooltip text="Apply filters">
              <button
                onClick={() => setShowFilterModal(true)}
                className="relative flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg w-9 h-9 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer text-slate-700 dark:text-white"
              >
                <Filter className="h-4 w-4" />
                {activeFiltersCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 flex h-2 w-2 rounded-full bg-blue-500"></span>
                )}
              </button>
            </Tooltip>
            <Tooltip
              text={
                showArchived ? "View Active Projects" : "View Archived Projects"
              }
            >
              <button
                onClick={() => setShowArchived(!showArchived)}
                className="flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg w-9 h-9 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer text-slate-700 dark:text-white"
              >
                <Archive className="h-4 w-4" />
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
              placeholder="Search projects by name, code, owner or team..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-700/80 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00338d] dark:focus:ring-blue-500"
            />
          </div>

          {/* Right Section */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {selectedProjectIds.size > 0 &&
              (currentUser.role === "Super Admin" ||
                currentUser.role === "Project Manager") && (
                <button
                  onClick={() => setShowBulkDeleteModal(true)}
                  className="bg-red-600 dark:bg-red-800 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-red-700 cursor-pointer"
                >
                  Delete Selected ({selectedProjectIds.size})
                </button>
              )}
            {permissions.canCreateProject && (
              <Tooltip text={"Create new project"}>
                <button
                  disabled={!permissions.canCreateProject}
                  onClick={() => {
                    setForm({
                      name: "",
                      description: "",
                      status: "Active",
                      teamSize: 1,
                      delegateToIds: [] as string[],
                      assignedAdminId: "",
                    });
                    setFormErrors({});
                    setModal({ type: "create" });
                  }}
                  className="flex items-center cursor-pointer gap-1.5 bg-[#00338d] text-white text-sm font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#002266]"
                >
                  <Plus className="h-4 w-4" /> New Project
                </button>
              </Tooltip>
            )}
            <Tooltip text={"Create a new task"}>
              <button
                onClick={navigateToNewTaskPage}
                className="flex items-center cursor-pointer gap-1.5 bg-[#00338d] text-white text-sm font-semibold px-3 py-1.5 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#002266]"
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

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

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

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md p-6 relative">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-slate-800 dark:text-slate-100">
                {modal.type === "create" && "New Project"}
                {modal.type === "edit" && "Edit Project"}
                {modal.type === "update" && "Update Project"}
                {modal.type === "delegate" && "Delegate Project"}
                {modal.type === "addMembers" && "Manage Project Members"}
              </h2>
              <button
                onClick={() => {
                  setModal(null);
                  setFormErrors({});
                  setSelectedMemberIds([]);
                }}
                className="text-slate-400 dark:text-slate-300 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {modal.type === "create" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project Name *
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }));
                      setFormErrors((prev) => ({ ...prev, name: false }));
                    }}
                    placeholder="Enter project name..."
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.name ? "border-red-500 bg-red-50" : "border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"}`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Description
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }));
                    }}
                    placeholder="Enter project description..."
                    rows={3}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.description ? "border-red-500 bg-red-50" : "border-slate-300 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"}`}
                  />
                </div>
                {currentUser?.role === "Super Admin" && (
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Assign Project Manager{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={form.assignedAdminId}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          assignedAdminId: e.target.value,
                        }));
                        setFormErrors((prev) => ({
                          ...prev,
                          assignedAdminId: false,
                        })); // Clear error on change
                      }}
                      className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${
                        formErrors.assignedAdminId
                          ? "border-red-500 bg-red-50 dark:bg-red-950/30"
                          : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <option value="">Select a Project Manager...</option>
                      {projectManagerOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  onClick={() => void applyCreate()}
                  className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
                >
                  Create
                </button>
              </div>
            )}

            {modal.type === "update" && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Project: <strong>{modal.project?.name}</strong>
                </p>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as Project["status"],
                      }))
                    }
                    className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d]"
                  >
                    {PROJECT_STATUSES.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => void applyUpdate()}
                  className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}

            {modal.type === "edit" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project Name *
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, name: e.target.value }));
                      setFormErrors((prev) => ({ ...prev, name: false }));
                    }}
                    placeholder="Enter project name..."
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.name ? "border-red-500 bg-red-50 dark:bg-red-950/30" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"}`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Description
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) => {
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }));
                    }}
                    placeholder="Enter project description..."
                    rows={3}
                    className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] ${formErrors.description ? "border-red-500 bg-red-50 dark:bg-red-950/30" : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"}`}
                  />
                </div>
                <button
                  onClick={() => void confirmEditAndSave()}
                  className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}

            {modal.type === "delegate" && (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Reassign owner of: <strong>{modal.project?.name}</strong>
                </p>
                <MultiSelect
                  options={projectManagerOptions}
                  preSelectedIds={form.delegateToIds}
                  onChange={(selected) =>
                    setForm((prev) => ({
                      ...prev,
                      delegateToIds: selected.map(String),
                    }))
                  }
                />
                <button
                  onClick={() => void confirmDelegateAndSave()}
                  className="w-full bg-amber-600 text-white font-semibold py-2 rounded-lg hover:bg-amber-700 disabled:opacity-40 cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}

            {modal.type === "addMembers" && (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Manage team members of:
                  <strong className="ml-1">{modal.project?.name}</strong>
                </p>

                {/* Current members */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Current Members ({existingMembers.length})
                  </label>
                  <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800">
                    {existingMembers.length === 0 ? (
                      <p className="px-3 py-3 text-xs text-slate-500">
                        No members yet.
                      </p>
                    ) : (
                      existingMembers.map((member) => {
                        const isLead =
                          String(member.id) === String(modalProject?.ownerId);
                        const isDelegated = (modalProject?.delegatedToIds ?? [])
                          .map(String)
                          .includes(String(member.id));
                        const canRemove = !isLead && !isDelegated;

                        return (
                          <div
                            key={member.id}
                            className="flex items-center justify-between gap-2 px-3 py-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar name={member.name} size="sm" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {member.name}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {member.role} • {member.email}
                                </p>
                              </div>
                            </div>
                            {canRemove ? (
                              <Tooltip text="Remove member">
                                <button
                                  onClick={() => confirmRemoveMember(member)}
                                  disabled={loading}
                                  className="p-1.5 rounded-md text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </Tooltip>
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-400">
                                {isLead ? "Lead" : "Delegated"}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Add new members */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Add Members
                  </label>

                  <MultiSelect
                    key={`${modalProject?.id}-${existingMembers.length}`}
                    options={users
                      .filter(
                        (u) =>
                          !existingMembers.some(
                            (m) => String(m.id) === String(u.id),
                          ),
                      )
                      .map((user) => ({
                        id: user.id,
                        label: `${user.name} • ${user.role} • ${user.email}`,
                      }))}
                    preSelectedIds={selectedMemberIds}
                    onChange={(selected) =>
                      setSelectedMemberIds(selected.map(String))
                    }
                  />
                </div>

                <button
                  onClick={() => void applyAddMembers()}
                  disabled={selectedMemberIds.length === 0 || loading}
                  className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Add Members ({selectedMemberIds.length})
                </button>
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
              className="w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266]"
            >
              OK
            </button>
          </div>
        </div>
      )}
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
      {(loading || pageLoading) && <LoadingOverlay />}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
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
              className="fixed z-[9999] w-44 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-y-auto"
              style={{
                top: menuPosition.top,
                left: menuPosition.left,
                maxHeight: "calc(100vh - 16px)",
              }}
            >
              {activeProject && (
                <>
                  <button
                    onClick={() => {
                      navigateToProject(activeProject.id);
                      setOpenActionMenu(null);
                    }}
                    className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    View Insights
                  </button>

                  {permissions.canUpdateProject &&
                    !showArchived &&
                    activeProject.status !== "Completed" && (
                      <button
                        onClick={() => {
                          setSelectedMemberIds([]);

                          setModal({
                            type: "addMembers",
                            project: activeProject,
                          });

                          setOpenActionMenu(null);
                        }}
                        className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        Manage Members
                      </button>
                    )}

                  {permissions.canUpdateProject && (
                    <button
                      onClick={() => {
                        setSelectedLogProject({
                          id: activeProject.id,
                          name: activeProject.name,
                        });
                        setLogModalOpen(true);
                        setOpenActionMenu(null);
                      }}
                      className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      View logs
                    </button>
                  )}

                  {permissions.canUpdateProject && (
                    <button
                      onClick={() => {
                        setForm({
                          name: activeProject.name,
                          description: activeProject.description,
                          status: activeProject.status,
                          teamSize: activeProject.teamSize,
                          delegateToIds: [],
                          assignedAdminId: "",
                        });

                        setModal({
                          type: "edit",
                          project: activeProject,
                        });

                        setOpenActionMenu(null);
                      }}
                      className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Edit project
                    </button>
                  )}

                  {permissions.canUpdateProject && (
                    <button
                      onClick={() => {
                        setForm({
                          name: activeProject.name,
                          description: activeProject.description,
                          status: activeProject.status,
                          teamSize: activeProject.teamSize,
                          delegateToIds: [],
                          assignedAdminId: "",
                        });

                        setModal({
                          type: "update",
                          project: activeProject,
                        });

                        setOpenActionMenu(null);
                      }}
                      className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Update status
                    </button>
                  )}

                  {permissions.canDelegateProject && (
                    <button
                      onClick={() => {
                        setForm({
                          name: "",
                          description: "",
                          status: "Active",
                          teamSize: activeProject.teamSize,
                          delegateToIds: activeProject.delegatedToIds ?? [],
                          assignedAdminId: "",
                        });

                        setModal({
                          type: "delegate",
                          project: activeProject,
                        });

                        setOpenActionMenu(null);
                      }}
                      className="cursor-pointer w-full text-left px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Delegate
                    </button>
                  )}

                  {showArchived && (
                    <button
                      onClick={async () => {
                        await callBackend(
                          `projects/${activeProject.id}/restore/`,
                          "POST",
                        );

                        await reloadProjects();

                        setToast({
                          type: "success",
                          message: "Project restored successfully",
                        });

                        setOpenActionMenu(null);
                      }}
                      className="cursor-pointer w-full text-left px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                    >
                      Restore
                    </button>
                  )}

                  {!showArchived &&
                    (permissions.canDeleteProject ||
                      currentUser.role === "Super Admin" ||
                      currentUser.role === "Project Manager") &&
                    activeProject.status !== "Completed" && (
                      <button
                        onClick={() => {
                          setProjectToDelete(activeProject);

                          setShowDeleteModal(true);

                          setOpenActionMenu(null);
                        }}
                        className="cursor-pointer w-full text-left px-4 py-2 text-sm text-red-700 hover:bg-red-50 dark:text-red-500 dark:hover:bg-red-200"
                      >
                        Delete
                      </button>
                    )}
                </>
              )}
            </div>
          </>,
          document.body,
        )}
      <DeleteModal
        isDeleteModalOpen={showDeleteModal}
        message={`Are you sure you want to delete ${projectToDelete?.name}?`}
        onClose={() => {
          setShowDeleteModal(false);
          setProjectToDelete(null);
        }}
        onConfirm={async () => {
          if (!projectToDelete) return;

          await deleteProject(projectToDelete);

          setShowDeleteModal(false);
          setProjectToDelete(null);
        }}
      />
      <BulkDeleteModal
        show={showBulkDeleteModal}
        count={selectedProjectIds.size}
        onClose={() => setShowBulkDeleteModal(false)}
        onConfirm={deleteSelectedProjects}
      />
      <DeleteAllModal
        show={showDeleteAllModal}
        onClose={() => setShowDeleteAllModal(false)}
        onConfirm={deleteAllProjects}
      />
      <ProjectFilterModal
        open={showFilterModal}
        users={users}
        projects={localProjects.map((project) => ({
          id: project.id,
          name: project.name,
        }))}
        appliedFilters={projectFilters}
        onApply={(filters) => {
          setProjectFilters(filters);
          setCurrentPage(1);
        }}
        onClose={() => setShowFilterModal(false)}
      />
      <ItemActivityModal
        isOpen={logModalOpen}
        onClose={() => {
          setLogModalOpen(false);
          setSelectedLogProject(null);
        }}
        entityId={selectedLogProject ? Number(selectedLogProject.id) : null}
        entityType="projects"
        entityTitle={selectedLogProject?.name}
      />
    </div>
  );
}
