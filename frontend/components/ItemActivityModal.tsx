"use client";

import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { callBackend } from "@/lib/helpers";
import { History, X, ChevronLeft, ChevronRight } from "lucide-react";

interface ActivityLogItem {
  id: number;
  actor_name?: string;
  entity_type?: string;
  action_type?: string;
  description?: string;
  changes?: Record<string, any>;
  created_at_display?: string;
  role_display?: string;
}

interface ItemActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  entityId: number | null;
  entityType: "projects" | "tasks";
  entityTitle?: string;
}

const getRoleBadge = (role?: string) => {
  switch (role) {
    case "Project Manager":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
          Project Manager
        </span>
      );

    case "Reviewer":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
          Reviewer
        </span>
      );

    case "Assignee":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
          Assignee
        </span>
      );

    case "Super Admin":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300">
          Super Admin
        </span>
      );

    case "User":
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300">
          User
        </span>
      );

    default:
      return (
        <span className="inline-flex items-center rounded-full px-2 py-1 text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          -
        </span>
      );
  }
};

const findLogArray = (payload: any): ActivityLogItem[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.data?.data?.data)) return payload.data.data.data;
  if (Array.isArray(payload.data?.data)) return payload.data.data;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.results)) return payload.results;
  return [];
};

const actionColors: Record<string, string> = {
  CREATE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  UPDATE: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  DELETE: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
  DELEGATE:
    "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
};

const roleColors: Record<string, string> = {
  Assignee:
    "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  Reviewer: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300",
  "Project Manager":
    "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300",
};

export default function ItemActivityModal({
  isOpen,
  onClose,
  entityId,
  entityType,
  entityTitle,
}: ItemActivityModalProps) {
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 5; // Display 5 logs per page to fit modal view nicely

  useEffect(() => {
    if (isOpen && entityId) {
      setCurrentPage(1); // Reset to page 1 when modal opens
      void fetchLogs();
    } else {
      setLogs([]);
    }
  }, [isOpen, entityId, entityType]);

  const fetchLogs = async () => {
    if (!entityId) return;
    try {
      setLoading(true);
      const res = await callBackend(`${entityType}/${entityId}/logs/`);
      const items = findLogArray(res);
      setLogs(items);
    } catch (error) {
      const err_msg = `Failed to load logs for ${entityType}/${entityId}:`;
      console.error(err_msg, error);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  // Pagination Calculations
  const totalPages = Math.ceil(logs.length / pageSize) || 1;
  const paginatedLogs = logs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  if (!isOpen || !entityId) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-5xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#00072D] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 p-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00338d]/10 text-[#00338d] dark:bg-blue-900/30 dark:text-blue-400">
              <History className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Activity History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {entityType === "projects" ? "Project" : "Task"}:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {entityTitle || `#${entityId}`}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Activity Table */}
        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Loading audit trail...
            </div>
          ) : logs.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No activity history found.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">User</th>
                  <th className="px-3 py-2 text-left font-semibold">Role</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Activity
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">Change</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Previous
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">Current</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Updated On
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginatedLogs.flatMap((log) => {
                  const changes: [string, any][] =
                    log.changes && Object.keys(log.changes).length > 0
                      ? (Object.entries(log.changes) as [string, any][])
                      : [["-", { old: "-", new: "-" }]];

                  return changes.map(([field, diff], idx) => (
                    <tr
                      key={`${log.id}-${field}-${idx}`}
                      className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/30"
                    >
                      <td className="px-3 py-2 align-top">
                        {idx === 0 && (
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {log.actor_name || "System"}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2 align-top">
                        {idx === 0 && getRoleBadge(log.role_display)}
                      </td>

                      <td className="px-3 py-2 align-top">
                        {idx === 0 && (
                          <span
                            className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${
                              log.action_type === "CREATE"
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                : log.action_type === "UPDATE"
                                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                                  : log.action_type === "DELETE"
                                    ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                                    : log.action_type === "DELEGATE"
                                      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {log.action_type}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2 font-medium whitespace-nowrap capitalize">
                        {field.replaceAll("_", " ")}
                      </td>

                      <td className="px-3 py-2 max-w-[220px]">
                        {typeof diff === "object" && diff?.old !== undefined ? (
                          <span className="text-red-600 dark:text-red-400 whitespace-nowrap">
                            {String(diff.old ?? "-")}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>

                      <td className="px-3 py-2 max-w-[220px]">
                        {typeof diff === "object" && diff?.new !== undefined ? (
                          <span className="font-medium text-green-600 dark:text-green-400 whitespace-nowrap">
                            {String(diff.new ?? "-")}
                          </span>
                        ) : (
                          String(diff ?? "-")
                        )}
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                        {idx === 0 && log.created_at_display}
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer with Pagination and Actions */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-3 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between shrink-0">
          {/* Pagination Controls */}
          <div className="flex items-center">
            {logs.length > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block mr-1">
                  Showing {(currentPage - 1) * pageSize + 1} to{" "}
                  {Math.min(currentPage * pageSize, logs.length)} of{" "}
                  {logs.length}
                </span>

                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                  title="Previous Page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 px-1">
                  {currentPage} / {totalPages}
                </span>

                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                  title="Next Page"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div /> // Empty div to preserve flex-between layout when no logs exist
            )}
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
