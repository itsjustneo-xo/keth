"use client";

import { useEffect, useState } from "react";
import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { TableColumn } from "@/components/DataTable";
import { callBackend } from "@/lib/helpers";
import { BackendTask, mapTask } from "@/lib/api";
import type { Task } from "@/lib/types";
import Toast from "@/components/Toast";
import ConfirmationModal from "@/components/ConfirmModal";
import { useRole } from "@/lib/RoleContext";

import { useRouter } from "next/navigation";

export default function ArchivedTasksPage() {
  const router = useRouter();
  const { permissions, currentUser } = useRole();

  const [tasks, setTasks] = useState<Task[]>([]);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "warning" | "info";
    message: string;
  } | null>(null);

  const [restoreTask, setRestoreTask] = useState<Task | null>(null);

  async function loadTasks() {
    const { data } = await callBackend("tasks/archived/");

    if (data.status) {
      setTasks(((data.data || []) as BackendTask[]).map(mapTask));
    }
  }

  useEffect(() => {
    void loadTasks();
  }, []);

  async function handleRestore(task: Task) {
    const response = await callBackend(`tasks/${task.id}/restore/`, "POST");

    if (response.data.status === false) {
      setToast({
        type: "error",
        message: response.data.message || "Unable to restore task",
      });

      return;
    }

    setToast({
      type: "success",
      message: "Task restored successfully. Redirecting...",
    });

    setTimeout(() => {
      router.push("/tasks");
    }, 1000);
  }

  const columns: TableColumn[] = [
    {
      key: "id",
      label: "ID",
    },
    {
      key: "title",
      label: "Task",
    },
    {
      key: "status",
      label: "Status",
    },
    {
      key: "actions",
      label: "Actions",

      render: (_value, row) => {
        const task = row as unknown as Task;

        return (
          <div>
            {(currentUser.role === "Super Admin" ||
              currentUser.role === "Project Manager") && (
              <button
                onClick={() => setRestoreTask(task)}
                className="
                px-3
                py-1
                text-sm
                rounded
                bg-green-600
                text-white
                hover:bg-green-700
                "
              >
                Restore
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          {
            label: "Dashboard",
            href: "/dashboard",
          },
          {
            label: "Tasks",
            href: "/tasks",
          },
          {
            label: "Archived Tasks",
          },
        ]}
      />

      <div
        className="
        bg-white
        dark:bg-[#00072d]
        border
        border-slate-200
        dark:border-slate-950
        rounded-xl
        p-4
        "
      >
        <h2
          className="
          text-lg
          font-semibold
          mb-4
          dark:text-white
          "
        >
          Archived Tasks
        </h2>

        <DataTable
          columns={columns}
          rows={tasks as unknown as Record<string, unknown>[]}
          currentPage={1}
          pageSize={20}
          totalRecords={tasks.length}
          sortColumn="id"
          sortOrder="desc"
          onSort={() => {}}
          onPageChange={() => {}}
          onPageSizeChange={() => {}}
        />
      </div>

      {restoreTask && (
        <ConfirmationModal
          isOpen
          heading="Restore Task"
          statement={`Are you sure you want to restore "${restoreTask.title}" ?`}
          confirmText="Restore"
          confirmColor="green"
          onClose={async (confirmed) => {
            if (confirmed) {
              await handleRestore(restoreTask);
            }

            setRestoreTask(null);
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
    </div>
  );
}
