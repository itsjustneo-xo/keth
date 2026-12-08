"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { callBackend } from "@/lib/helpers";
import { useRole } from "@/lib/RoleContext";
import { mapUser, type BackendUser } from "@/lib/api";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  Task,
  type AppUser,
} from "@/lib/types";
import MultiSelect from "@/components/MultiselectDropdown";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";

interface CreateTaskForm {
  title: string;
  description: string;
  projectId: string;
  priority: Task["priority"];
  category: Task["category"];
  assigneeIds: string[];
  reviewerIds: string[];
  plannedCompletionDate: string;
}

const DEFAULT_CREATE_FORM: CreateTaskForm = {
  title: "",
  description: "",
  projectId: "",
  category: "NEW_DEVELOPMENT",
  priority: "HIGH",
  assigneeIds: [],
  reviewerIds: [],
  plannedCompletionDate: "",
};

export default function AddTaskPage() {
  const router = useRouter();
  const { permissions, currentUser } = useRole();
  const isResource = currentUser?.role === "Resource";

  const today = new Date().toISOString().slice(0, 10);

  const [users, setUsers] = useState<AppUser[]>([]);
  const [projectOptions, setProjectOptions] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const [loading, setLoading] = useState(false);
  const [createForm, setCreateForm] =
    useState<CreateTaskForm>(DEFAULT_CREATE_FORM);
  const [createErrors, setCreateErrors] = useState<Record<string, boolean>>({});
  const [validationPopup, setValidationPopup] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  useEffect(() => {
    async function load() {
      const [{ data: userData }, { data: projectData }] = await Promise.all([
        callBackend("users/assignable/"),
        callBackend("projects/"),
      ]);

      if (userData.status) {
        setUsers(((userData.data as BackendUser[]) || []).map(mapUser));
      }

      let projectsList: Array<{ id: string; name: string }> = [];

      if (projectData.status && projectData.data) {
        const projects =
          (projectData.data as Array<{
            id: number;
            name: string;
            status: string;
          }>) || [];

        projectsList = projects
          .filter((project) => project.status !== "COMPLETED")
          .map((project) => ({
            id: String(project.id),
            name: project.name,
          }));
      }

      setProjectOptions(projectsList);
    }

    void load();
  }, [isResource]);

  if (!permissions.canCreateTask) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold text-red-600">Access Denied</h2>
        <p>You do not have permission to create tasks.</p>
      </div>
    );
  }

  function fieldClass(field: string, extra = "") {
    const validationClass = createErrors[field]
      ? "border-red-500 bg-red-50 dark:bg-red-950/20 text-red-900 dark:text-red-200"
      : "border-slate-300 dark:border-slate-700";

    return `
      w-full
      border
      rounded-lg
      px-3
      py-2
      text-sm
      bg-white
      dark:bg-slate-900
      text-slate-800
      dark:text-slate-100
      ${validationClass}
      ${extra}
    `;
  }

  async function createTask() {
    const normalizedAssigneeIds = Array.from(
      new Set(createForm.assigneeIds),
    ).filter(Boolean);

    const normalizedReviewerIds = Array.from(
      new Set(createForm.reviewerIds),
    ).filter(Boolean);

    const effectiveReviewerIds =
      normalizedReviewerIds.length > 0
        ? normalizedReviewerIds
        : normalizedAssigneeIds;

    const errors: Record<string, boolean> = {};
    const issues: string[] = [];

    if (!createForm.title.trim()) {
      errors.title = true;
      issues.push("Task Title");
    }

    if (!createForm.projectId) {
      errors.projectId = true;
      issues.push("Project");
    }

    if (normalizedAssigneeIds.length === 0) {
      errors.assigneeIds = true;
      issues.push("Assignees");
    }

    if (!createForm.plannedCompletionDate) {
      errors.plannedCompletionDate = true;
      issues.push("Planned Completion Date");
    } else if (createForm.plannedCompletionDate < today) {
      errors.plannedCompletionDate = true;
      issues.push("Planned Completion Date cannot be less than today");
    }

    if (issues.length > 0) {
      setCreateErrors(errors);

      setValidationPopup(
        `Please fill the mandatory fields or fix invalid values: ${issues.join(
          ", ",
        )}`,
      );

      return;
    }

    setCreateErrors({});
    setLoading(true);

    try {
      const { data } = await callBackend("tasks/", "POST", {
        title: createForm.title.trim(),
        description: createForm.description.trim(),
        project: Number(createForm.projectId),
        category: createForm.category,
        priority: createForm.priority,
        assignee_ids: normalizedAssigneeIds.map(Number),
        reviewer_ids: effectiveReviewerIds.map(Number),
        planned_completion_date: createForm.plannedCompletionDate,
      });

      if (data.status) {
        setToast({
          type: "success",
          message: `${createForm.title.trim()} created successfully`,
        });
      } else {
        setValidationPopup(data.error || "Failed to create task");
      }
    } finally {
      setLoading(false);
    }
  }

  const assignableUsers = users.filter((user) => {
    const normalizedRole = (user.role || "")
      .toUpperCase()
      .replace(/[\s_-]/g, "");
    return normalizedRole !== "SUPERADMIN";
  });

  const assigneeOptions = assignableUsers.map((user) => ({
    id: user.id,
    label: user.name,
  }));

  const reviewerOptions = assignableUsers.map((user) => ({
    id: user.id,
    label: user.name,
  }));

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Tasks", href: "/tasks" },
          { label: "New Task" },
        ]}
      />

      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
          Create New Task
        </h1>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Task Title *
            </label>

            <input
              value={createForm.title}
              onChange={(e) => {
                setCreateForm((prev) => ({
                  ...prev,
                  title: e.target.value,
                }));
                setCreateErrors((prev) => ({
                  ...prev,
                  title: false,
                }));
              }}
              placeholder="Enter task title..."
              className={fieldClass(
                "title",
                "focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500",
              )}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Project *
            </label>

            <select
              value={createForm.projectId}
              disabled={projectOptions.length === 0}
              onChange={(e) => {
                setCreateForm((prev) => ({
                  ...prev,
                  projectId: e.target.value,
                }));
                setCreateErrors((prev) => ({
                  ...prev,
                  projectId: false,
                }));
              }}
              className={fieldClass(
                "projectId",
                "focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:cursor-not-allowed",
              )}
            >
              <option value="">
                {projectOptions.length === 0
                  ? "No assigned projects available..."
                  : "Select project..."}
              </option>

              {projectOptions.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            {isResource && projectOptions.length === 0 && (
              <p className="text-amber-600 dark:text-amber-400 text-xs mt-1">
                You can only create tasks for projects where you have existing
                assignments.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Category
            </label>

            <select
              value={createForm.category}
              onChange={(e) =>
                setCreateForm((prev) => ({
                  ...prev,
                  category: e.target.value as CreateTaskForm["category"],
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500 rounded-lg px-3 py-2 text-sm"
            >
              {CATEGORY_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Assignees *
            </label>

            <MultiSelect
              options={assigneeOptions}
              preSelectedIds={createForm.assigneeIds}
              onChange={(selected) => {
                setCreateForm((prev) => ({
                  ...prev,
                  assigneeIds: selected.map(String),
                }));
                setCreateErrors((prev) => ({
                  ...prev,
                  assigneeIds: false,
                }));
              }}
            />

            {createErrors.assigneeIds && (
              <p className="text-red-500 text-xs mt-1">
                Please select at least one assignee
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Reviewers
            </label>

            <MultiSelect
              options={reviewerOptions}
              preSelectedIds={createForm.reviewerIds}
              onChange={(selected) => {
                setCreateForm((prev) => ({
                  ...prev,
                  reviewerIds: selected.map(String),
                }));
                setCreateErrors((prev) => ({
                  ...prev,
                  reviewerIds: false,
                }));
              }}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 ml-1">
              If no reviewers are selected, assignees will automatically be used
              as reviewers.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Planned Completion Date *
            </label>

            <input
              type="date"
              min={today}
              value={createForm.plannedCompletionDate}
              onChange={(e) => {
                setCreateForm((prev) => ({
                  ...prev,
                  plannedCompletionDate: e.target.value,
                }));
                setCreateErrors((prev) => ({
                  ...prev,
                  plannedCompletionDate: false,
                }));
              }}
              className={fieldClass(
                "plannedCompletionDate",
                "focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500",
              )}
            />

            {createErrors.plannedCompletionDate && (
              <p className="text-red-500 text-xs mt-1">
                Please select a planned completion date
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Priority
            </label>

            <select
              value={createForm.priority}
              onChange={(e) =>
                setCreateForm((prev) => ({
                  ...prev,
                  priority: e.target.value as CreateTaskForm["priority"],
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500 rounded-lg px-3 py-2 text-sm"
            >
              {PRIORITY_OPTIONS.map((item) => (
                <option
                  key={item.value}
                  value={item.value}
                  className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>

            <textarea
              rows={4}
              value={createForm.description}
              onChange={(e) =>
                setCreateForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Enter description..."
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => router.push("/tasks")}
            className="px-5 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg font-medium cursor-pointer"
          >
            Cancel
          </button>

          <button
            onClick={() => void createTask()}
            disabled={loading || (isResource && projectOptions.length === 0)}
            className="px-5 py-2 bg-[#00338d] text-white rounded-lg font-semibold hover:bg-[#002266] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? "Creating..." : "Create Task"}
          </button>
        </div>
      </div>

      {validationPopup && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="font-bold text-red-600 mb-2">Validation Error</h3>

            <p className="text-sm text-slate-700 dark:text-slate-300">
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

      {loading && <LoadingOverlay />}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => {
            setToast(null);
            router.push("/tasks");
          }}
        />
      )}
    </div>
  );
}
