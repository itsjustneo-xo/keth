"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { callBackend } from "@/lib/helpers";
import {
  mapTask,
  mapUser,
  type BackendTask,
  type BackendUser,
} from "@/lib/api";
import { useRole } from "@/lib/RoleContext";
import {
  CATEGORY_OPTIONS,
  PRIORITY_OPTIONS,
  type AppUser,
  type Task,
} from "@/lib/types";
import MultiSelect from "@/components/MultiselectDropdown";
import LoadingOverlay from "@/components/LoadingOverlay";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmModal";

interface TaskEditFormData {
  title: string;
  description: string;
  priority: Task["priority"];
  category: Task["category"];
  assigneeIds: string[];
  reviewerIds: string[];
  plannedCompletionDate: string;
  remarks: string;
}

export default function EditTaskPage() {
  const router = useRouter();
  const params = useParams<{ taskId: string }>();

  const taskId = Array.isArray(params.taskId)
    ? params.taskId[0]
    : params.taskId;

  const { currentUser } = useRole();

  const canEditPlannedCompletionDate =
    currentUser.role === "Project Manager" ||
    currentUser.role === "Super Admin";

  const today = new Date().toISOString().slice(0, 10);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [task, setTask] = useState<Task | null>(null);
  const [users, setUsers] = useState<AppUser[]>([]);

  const [validationPopup, setValidationPopup] = useState<string | null>(null);

  const [taskEditForm, setTaskEditForm] = useState<TaskEditFormData>({
    title: "",
    description: "",
    priority: "MEDIUM",
    category: "REWORK",
    assigneeIds: [],
    reviewerIds: [],
    plannedCompletionDate: "",
    remarks: "",
  });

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

  useEffect(() => {
    async function loadData() {
      const [{ data: taskData }, { data: userData }] = await Promise.all([
        callBackend(`tasks/${taskId}/`),
        callBackend("users/assignable/"),
      ]);

      if (taskData.status) {
        const mappedTask = mapTask(taskData.data as BackendTask);

        setTask(mappedTask);

        setTaskEditForm({
          title: mappedTask.title,
          description: mappedTask.description,
          priority: mappedTask.priority,
          category: mappedTask.category,
          assigneeIds: mappedTask.assigneeIds ?? [],
          reviewerIds: mappedTask.reviewerIds ?? [],
          plannedCompletionDate: mappedTask.plannedCompletionDate || "",
          remarks: "",
        });
      }

      if (userData.status) {
        setUsers(((userData.data as BackendUser[]) || []).map(mapUser));
      }

      setLoading(false);
    }

    void loadData();
  }, [taskId]);

  async function saveTask() {
    if (!task) return;

    const normalizedAssigneeIds = Array.from(
      new Set(taskEditForm.assigneeIds),
    ).filter(Boolean);

    const issues: string[] = [];

    if (!taskEditForm.remarks.trim()) {
      issues.push("Update Comments");
    }

    if (!taskEditForm.title.trim()) {
      issues.push("Task Title");
    }

    if (normalizedAssigneeIds.length === 0) {
      issues.push("Assignees");
    }

    if (canEditPlannedCompletionDate && !taskEditForm.plannedCompletionDate) {
      issues.push("Planned Completion Date");
    }

    if (issues.length > 0) {
      setValidationPopup(
        `Please fill the mandatory fields or fix invalid values: ${issues.join(
          ", ",
        )}`,
      );

      return;
    }

    setSaving(true);

    try {
      const normalizedAssigneeIds = Array.from(
        new Set(taskEditForm.assigneeIds),
      ).filter(Boolean);

      const normalizedReviewerIds = Array.from(
        new Set(
          taskEditForm.reviewerIds.length > 0
            ? taskEditForm.reviewerIds
            : taskEditForm.assigneeIds,
        ),
      ).filter(Boolean);

      const payload: Record<string, any> = {
        title: taskEditForm.title.trim(),
        description: taskEditForm.description.trim(),
        category: taskEditForm.category,
        priority: taskEditForm.priority,
        assignee_ids: normalizedAssigneeIds.map(Number),
        reviewer_ids: normalizedReviewerIds.map(Number),
        remarks: taskEditForm.remarks.trim(),
      };

      if (canEditPlannedCompletionDate) {
        payload.planned_completion_date = taskEditForm.plannedCompletionDate;
      }

      const { data } = await callBackend(`tasks/${task.id}/`, "PATCH", payload);

      if (!data?.status) {
        setToast({
          type: "error",
          message: data?.error || data?.message || "Failed to update task",
        });
        return;
      }

      setToast({
        type: "success",
        message: `${taskEditForm.title} is edited successfully`,
      });

      setTimeout(() => {
        router.push(`/tasks`);
      }, 3000);
    } catch (error: any) {
      setToast({
        type: "error",
        message:
          error?.response?.data?.error ||
          error?.message ||
          "Something went wrong while saving the task",
      });
    } finally {
      setSaving(false);
    }
  }

  function confirmSaveChanges() {
    if (!task) return;

    setConfirmModal({
      isOpen: true,
      heading: "Save Changes",
      statement: `Are you sure you want to proceed with the changes in ${taskEditForm.title}?`,
      confirmText: "Save",
      confirmColor: "green",

      onConfirm: async () => {
        await saveTask();
      },
    });
  }

  if (loading) {
    return <div className="p-6">Loading task...</div>;
  }

  if (!task) {
    return <div className="p-6 text-red-600">Task not found</div>;
  }

  const userOptions = users
    .filter(
      (user) =>
        user.role !== "Super Admin" ||
        taskEditForm.assigneeIds.includes(user.id) ||
        taskEditForm.reviewerIds.includes(user.id),
    )
    .map((user) => ({
      id: user.id,
      label: user.name,
    }));

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Tasks", href: "/tasks" },
          { label: task.title },
        ]}
      />

      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white">
          Edit Task
        </h1>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Task Title *
            </label>

            <input
              value={taskEditForm.title}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  title: e.target.value,
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Category
            </label>

            <select
              value={taskEditForm.category}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  category: e.target.value as TaskEditFormData["category"],
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500"
            >
              {CATEGORY_OPTIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>

            <textarea
              rows={4}
              value={taskEditForm.description}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Priority
            </label>

            <select
              value={taskEditForm.priority}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  priority: e.target.value as Task["priority"],
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500"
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

          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Planned Completion Date *
            </label>

            <input
              type="date"
              value={taskEditForm.plannedCompletionDate}
              min={today}
              disabled={!canEditPlannedCompletionDate}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  plannedCompletionDate: e.target.value,
                }))
              }
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500 disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-500 dark:disabled:text-slate-400 disabled:cursor-not-allowed"
            />

            {!canEditPlannedCompletionDate && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                You cannot edit the planned completion date. Please contact your
                Project Manager if this date needs to be changed.
              </p>
            )}
          </div>

          {/* Assignee */}
          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Assignees *
            </label>

            <MultiSelect
              options={userOptions}
              preSelectedIds={taskEditForm.assigneeIds}
              onChange={(selected) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  assigneeIds: selected.map(String),
                }))
              }
            />
          </div>

          {/* Reviewers */}
          <div>
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Reviewers
            </label>

            <MultiSelect
              options={userOptions}
              preSelectedIds={taskEditForm.reviewerIds}
              onChange={(selected) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  reviewerIds: selected.map(String),
                }))
              }
            />

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 ml-1">
              If no reviewers are selected, assignees will automatically be used
              as reviewers.
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
              Update Comments *
            </label>

            <textarea
              rows={3}
              value={taskEditForm.remarks}
              onChange={(e) =>
                setTaskEditForm((prev) => ({
                  ...prev,
                  remarks: e.target.value,
                }))
              }
              placeholder="Enter update comments..."
              className="w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => router.back()}
            className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg font-medium cursor-pointer"
          >
            Cancel
          </button>

          <button
            disabled={saving}
            onClick={confirmSaveChanges}
            className="px-4 py-2 bg-[#00338d] text-white rounded-lg cursor-pointer font-semibold hover:bg-[#002266]"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {validationPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl p-6 max-w-sm w-full">
            <h3 className="font-bold text-red-600 mb-2">Validation Error</h3>

            <p className="mb-4 text-slate-700 dark:text-slate-300 text-sm">
              {validationPopup}
            </p>

            <button
              onClick={() => setValidationPopup(null)}
              className="w-full bg-[#00338d] text-white py-2 rounded-lg hover:bg-[#002266] cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {saving && <LoadingOverlay />}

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
          onClose={() => {
            setToast(null);
          }}
        />
      )}
    </div>
  );
}
