"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import Breadcrumbs from "@/components/Breadcrumbs";
import DataTable, { type TableColumn } from "@/components/DataTable";
import LoadingOverlay from "@/components/LoadingOverlay";

import { callBackend } from "@/lib/helpers";
import { TaskUser } from "@/lib/types";

export default function ReviewersPage() {
  const params = useParams();

  const taskId = Array.isArray(params.taskId)
    ? params.taskId[0]
    : params.taskId;

  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<TaskUser[]>([]);

  const [page, setPage] = useState(1);

  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    async function loadReviewers() {
      try {
        const response = await callBackend(`tasks/${taskId}/reviewers/`);

        let d: any = response?.data;
        while (d && typeof d === "object" && !Array.isArray(d) && "data" in d) {
          d = d.data;
        }

        const list = Array.isArray(d)
          ? d
          : d && Array.isArray(d.results)
            ? d.results
            : [];

        setUsers(list as TaskUser[]);
      } finally {
        setLoading(false);
      }
    }

    void loadReviewers();
  }, [taskId]);

  const columns: TableColumn[] = [
    {
      key: "full_name",
      label: "Name",
    },
    {
      key: "role",
      label: "Role",
      render: (value) => {
        switch (value) {
          case "SUPER_ADMIN":
            return "Super Admin";

          case "PROJECT_MANAGER":
            return "Project Manager";

          default:
            return "Resource";
        }
      },
    },
    {
      key: "email",
      label: "Email ID",
    },
  ];

  const pagedRows = users.slice((page - 1) * pageSize, page * pageSize);

  if (loading) {
    return <LoadingOverlay />;
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          {
            label: "Dashboard",
            href: "/dashboard",
          },
          {
            label: "Task Reviewers",
          },
        ]}
      />

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-800 dark:text-white mb-4">
          Task Reviewers
        </h1>

        <DataTable
          columns={columns}
          rows={pagedRows as unknown as Record<string, unknown>[]}
          currentPage={page}
          pageSize={pageSize}
          totalRecords={users.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>
    </div>
  );
}
