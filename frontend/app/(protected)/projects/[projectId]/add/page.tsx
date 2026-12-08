"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { callBackend } from "@/lib/helpers";
import { useRole } from "@/lib/RoleContext";
import { mapUser, type BackendUser } from "@/lib/api";
import type { AppUser, Task, Project } from "@/lib/types";
import { ArrowLeft } from "lucide-react";
import MultiSelect from "@/components/MultiselectDropdown";
import ActionConfirmDialog from "@/components/ActionConfirmDialogue";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import { useParams } from "next/navigation";

const PRIORITY_OPTIONS = [
  { label: "Low", value: "Low" },
  { label: "Medium", value: "Medium" },
  { label: "High", value: "High" },
  { label: "Critical", value: "Critical" },
] as const;

const CATEGORY_OPTIONS = [
  {
    label: "Bug",
    value: "BUG",
  },
  {
    label: "New Development",
    value: "NEW_DEVELOPMENT",
  },
  {
    label: "Rework",
    value: "REWORK",
  },
  {
    label: "Minor Change",
    value: "MINOR_CHANGE",
  },
  {
    label: "Proposal",
    value: "PROPOSAL",
  },
  {
    label: "Security Testing",
    value: "SECURITY_TESTING",
  },
  {
    label: "Reporting",
    value: "REPORTING",
  },
  {
    label: "Research",
    value: "RESEARCH",
  },
  {
    label: "Documentation",
    value: "DOCUMENTATION",
  },
  {
    label: "Design",
    value: "DESIGN",
  },
] as const;

interface CreateTaskForm {
  title: string;
  description: string;
  projectId: string;
  category:
    | "BUG"
    | "NEW_DEVELOPMENT"
    | "REWORK"
    | "MINOR_CHANGE"
    | "PROPOSAL"
    | "SECURITY_TESTING"
    | "REPORTING"
    | "RESEARCH"
    | "DOCUMENTATION"
    | "DESIGN";
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | Task["priority"];
  assigneeIds: string[];
  reviewerIds: string[];
  startDate: string;
  endDate: string;
}

const DEFAULT_CREATE_FORM: CreateTaskForm = {
  title: "",
  description: "",
  projectId: "",
  category: "NEW_DEVELOPMENT",
  priority: "HIGH",
  assigneeIds: [],
  reviewerIds: [],
  startDate: "",
  endDate: "",
};

export default function AddTaskPage() {
  const router = useRouter();
  const { permissions } = useRole();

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

  const [showCreatedDialog, setShowCreatedDialog] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  const [project, setProject] = useState<Project | null>(null);

  const params = useParams<{ projectId: string }>();

  const projectId = Array.isArray(params.projectId)
    ? params.projectId[0]
    : params.projectId;

  useEffect(() => {
    async function load() {
      const [
        { data: userData },
        { data: projectData },
        { data: currentProjectData },
      ] = await Promise.all([
        callBackend("users/assignable/"),
        callBackend("projects/"),
        callBackend(`projects/${projectId}/`),
      ]);

      if (userData.status) {
        setUsers(((userData.data as BackendUser[]) || []).map(mapUser));
      }

      if (projectData.status) {
        const projects =
          (projectData.data as Array<{
            id: number;
            name: string;
          }>) || [];

        setProjectOptions(
          projects.map((project) => ({
            id: String(project.id),
            name: project.name,
          })),
        );
      }
      if (currentProjectData.status) {
        const projectData = currentProjectData.data as Project;

        setProject(projectData);

        setCreateForm((prev) => ({
          ...prev,
          projectId,
        }));
      }
    }

    void load();
  }, []);

  if (!permissions.canCreateTask) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-semibold text-red-600">Access Denied</h2>
        <p>You do not have permission to create tasks.</p>
      </div>
    );
  }

  function fieldClass(field: string, extra = "") {
    const base = createErrors[field]
      ? "border-red-500 bg-red-50 dark:bg-red-950/20 text-red-900 dark:text-red-200"
      : "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100";

    return `w-full border rounded-lg px-3 py-2 text-sm ${base} ${extra}`;
  }

  async function createTask() {
    if (!createForm.projectId) {
      setValidationPopup(
        "Project information is missing. Please refresh and try again.",
      );

      return;
    }
    const normalizedAssigneeIds = Array.from(
      new Set(createForm.assigneeIds),
    ).filter(Boolean);

    const normalizedReviewerIds = Array.from(
      new Set(createForm.reviewerIds),
    ).filter(Boolean);

    const errors: Record<string, boolean> = {};
    const issues: string[] = [];

    if (!createForm.title.trim()) {
      errors.title = true;
      issues.push("Task Title");
    }

    if (normalizedAssigneeIds.length === 0) {
      errors.assigneeIds = true;
      issues.push("Assignees");
    }

    if (normalizedReviewerIds.length === 0) {
      errors.reviewerIds = true;
      issues.push("Reviewers");
    }

    if (!createForm.startDate) {
      errors.startDate = true;
      issues.push("Start Date");
    }

    if (!createForm.endDate) {
      errors.endDate = true;
      issues.push("End Date");
    }

    if (
      createForm.startDate &&
      createForm.endDate &&
      createForm.endDate < createForm.startDate
    ) {
      errors.startDate = true;
      errors.endDate = true;
      issues.push("End Date cannot be earlier than Start Date");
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
        priority: createForm.priority.toUpperCase(),
        assignee_id: normalizedAssigneeIds[0]
          ? Number(normalizedAssigneeIds[0])
          : null,
        assignee_ids: normalizedAssigneeIds.map(Number),
        reviewer_id: normalizedReviewerIds[0]
          ? Number(normalizedReviewerIds[0])
          : null,
        reviewer_ids: normalizedReviewerIds.map(Number),
        start_date: createForm.startDate,
        end_date: createForm.endDate,
      });

      if (data.status) {
        // setShowCreatedDialog(true);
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

  const userOptions = users
    .filter((user) => {
      const normalizedRole = (user.role || "")
        .toUpperCase()
        .replace(/[\s_-]/g, "");
      return normalizedRole !== "SUPERADMIN";
    })
    .map((user) => ({
      id: user.id,
      label: `${user.name} • ${user.role} • ${user.email}`,
    }));

  if (!project) {
    return <div className="p-6 text-red-600"></div>;
  }

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <Breadcrumbs
        items={[
          {
            label: "Dashboard",
            href: "/dashboard",
          },
          {
            label: "Projects",
            href: "/projects",
          },
          {
            label: project.name,
            href: `/projects/${project.id}`,
          },
          {
            label: "New Task",
          },
        ]}
      />

      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
          Create New Task
        </h1>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Task Title */}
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

          {/* 2. Project */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Project
            </label>

            <input
              type="text"
              value={project?.name ?? ""}
              disabled
              className="w-full border border-slate-300 dark:border-slate-700 dark:text-slate-400 focus:outline-none rounded-lg px-3 py-2 text-sm bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
            />
          </div>

          {/* 3. Category */}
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
              {CATEGORY_OPTIONS.map((category) => (
                <option
                  key={category.value}
                  value={category.value}
                  className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                >
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Assignees */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Assignees *
            </label>

            <MultiSelect
              options={userOptions}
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

          {/* 5. Reviewers */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Reviewers *
            </label>

            <MultiSelect
              options={userOptions}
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

            {createErrors.reviewerIds && (
              <p className="text-red-500 text-xs mt-1">
                Please select at least one reviewer
              </p>
            )}
          </div>

          {/* 6. Start Date */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Start Date *
            </label>

            <input
              type="date"
              value={createForm.startDate}
              onChange={(e) => {
                setCreateForm((prev) => ({
                  ...prev,
                  startDate: e.target.value,
                }));

                setCreateErrors((prev) => ({
                  ...prev,
                  startDate: false,
                }));
              }}
              className={fieldClass(
                "startDate",
                "focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500",
              )}
            />
          </div>

          {/* 7. End Date */}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              End Date *
            </label>

            <input
              type="date"
              min={createForm.startDate || today}
              value={createForm.endDate}
              onChange={(e) => {
                setCreateForm((prev) => ({
                  ...prev,
                  endDate: e.target.value,
                }));

                setCreateErrors((prev) => ({
                  ...prev,
                  endDate: false,
                }));
              }}
              className={fieldClass(
                "endDate",
                "focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500",
              )}
            />
          </div>

          {/* 8. Description */}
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

          {/* 9. Priority */}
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
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => router.push(`/projects/${projectId}`)}
            className="px-5 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg font-medium cursor-pointer"
          >
            Cancel
          </button>

          <button
            onClick={() => void createTask()}
            disabled={loading}
            className="px-5 py-2 bg-[#00338d] text-white rounded-lg font-semibold hover:bg-[#002266] disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Creating..." : "Create Task"}
          </button>
        </div>
      </div>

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
      {loading && <LoadingOverlay />}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => {
            setToast(null);
            // setLoading(true);

            router.push(`/projects/${projectId}`);
          }}
        />
      )}
    </div>
  );
}
