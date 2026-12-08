"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useRole } from "@/lib/RoleContext";
import Breadcrumbs from "@/components/Breadcrumbs";
import Avatar from "@/components/Avatar";
import LoadingOverlay from "@/components/LoadingOverlay";
import { callBackend } from "@/lib/helpers";
import {
  History,
  ShieldAlert,
  Search,
  ChevronDown,
  ChevronUp,
  FolderGit2,
  CheckSquare,
  User,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ActivityLogItem {
  id: number;
  actor?: number;
  actor_name?: string;
  entity_type?: "PROJECT" | "TASK" | "USER" | "OTHER" | string;
  action_type?: string;
  description?: string;
  changes?: Record<string, any>;
  created_at_display?: string;
  role?: string;
  role_display?: string;
  project?: number | null;
  task?: number | null;
}

const findLogArray = (payload: any): ActivityLogItem[] => {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.results)) return payload.results;

  if (payload.data && typeof payload.data === "object") {
    if (Array.isArray(payload.data.data)) return payload.data.data;
    if (Array.isArray(payload.data.results)) return payload.data.results;
  }

  return [];
};

export default function GlobalActivityLogsPage() {
  const router = useRouter();
  const { currentUser, isReady } = useRole();

  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedEntity, setSelectedEntity] = useState<string>("ALL");

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 10; // Number of logs per page

  const isSuperAdmin = currentUser?.role === "Super Admin";

  useEffect(() => {
    if (isReady && currentUser && !isSuperAdmin) {
      router.replace("/dashboard");
    }
  }, [isReady, currentUser, isSuperAdmin, router]);

  const loadLogs = async () => {
    try {
      setLoading(true);
      const res = await callBackend("activity-logs/");

      const raw = res as any;
      let items: ActivityLogItem[] = [];

      if (Array.isArray(raw?.data?.data?.data)) {
        items = raw.data.data.data;
      } else if (Array.isArray(raw?.data?.data)) {
        items = raw.data.data;
      } else if (Array.isArray(raw?.data)) {
        items = raw.data;
      }

      setLogs(items);
    } catch (error) {
      console.error("Failed to load global activity logs:", error);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isReady && isSuperAdmin) {
      void loadLogs();
    }
  }, [isReady, isSuperAdmin]);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedEntity]);

  const filteredLogs = useMemo(() => {
    if (!Array.isArray(logs)) return [];

    return logs.filter((log) => {
      const description = (log.description || "").toLowerCase();
      const actorName = (log.actor_name || "").toLowerCase();
      const actionType = (log.action_type || "").toLowerCase();
      const entityType = (log.entity_type || "").toUpperCase();
      const query = searchQuery.trim().toLowerCase();

      const matchesSearch =
        query === "" ||
        description.includes(query) ||
        actorName.includes(query) ||
        actionType.includes(query);

      const matchesEntity =
        selectedEntity === "ALL" ||
        (selectedEntity === "PROJECT" && entityType === "PROJECT") ||
        (selectedEntity === "TASK" && entityType === "TASK") ||
        (selectedEntity === "USER" && entityType === "USER");

      return matchesSearch && matchesEntity;
    });
  }, [logs, searchQuery, selectedEntity]);

  // Pagination Calculations
  const totalPages = Math.ceil(filteredLogs.length / pageSize);
  const paginatedLogs = filteredLogs.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  const getEntityBadge = (type?: string) => {
    const normalized = (type || "").toUpperCase();
    switch (normalized) {
      case "PROJECT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
            <FolderGit2 className="h-3 w-3" /> Project
          </span>
        );
      case "TASK":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            <CheckSquare className="h-3 w-3" /> Task
          </span>
        );
      case "USER":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
            <User className="h-3 w-3" /> User
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            System
          </span>
        );
    }
  };

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "PROJECT_MANAGER":
      case "Project Manager":
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300">
            Project Manager
          </span>
        );

      case "REVIEWER":
      case "Reviewer":
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-300">
            Reviewer
          </span>
        );

      case "ASSIGNEE":
      case "Assignee":
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
            Assignee
          </span>
        );

      case "SUPER_ADMIN":
      case "Super Admin":
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300">
            Super Admin
          </span>
        );

      case "USER":
      case "User":
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-300">
            User
          </span>
        );

      default:
        return (
          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            -
          </span>
        );
    }
  };

  if (!isReady || !currentUser) {
    return <LoadingOverlay />;
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShieldAlert className="h-12 w-12 text-red-500 mb-3" />
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Access Denied
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Only Super Admins can view the global activity log.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Activity Log" },
        ]}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#00072D] p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00338d]/10 text-[#00338d] dark:bg-blue-900/30 dark:text-blue-400">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Global Activity Log</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              System-wide audit trail tracking all project, task, and user state
              changes
            </p>
          </div>
        </div>

        <button
          onClick={() => void loadLogs()}
          className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Feed
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#00072D] p-3 shadow-sm">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: "ALL", label: "All Activity" },
            { id: "PROJECT", label: "Projects" },
            { id: "TASK", label: "Tasks" },
            { id: "USER", label: "Users" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSelectedEntity(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                selectedEntity === tab.id
                  ? "bg-[#00338d] text-white dark:bg-blue-600"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by actor, action, or details..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#00338d]"
          />
        </div>
      </div>

      {/* Activity Log Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#00072D] shadow-sm overflow-hidden">
        {paginatedLogs.length === 0 && !loading ? (
          <div className="text-center py-16 text-slate-400 dark:text-slate-500 text-sm">
            No activity logs found matching your filters.
          </div>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold">User</th>
                  <th className="px-3 py-2 text-left font-semibold">Entity</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Action As
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">Action</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Description
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">Field</th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Old Value
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">
                    New Value
                  </th>
                  <th className="px-3 py-2 text-left font-semibold">
                    Timestamp
                  </th>
                </tr>
              </thead>

              <tbody>
                {paginatedLogs.flatMap((log) => {
                  const changes: [string, any][] =
                    log.changes && Object.keys(log.changes).length > 0
                      ? (Object.entries(log.changes) as [string, any][])
                      : [["-", { old: "-", new: "-" }]];

                  return changes.map(([field, diff], index) => (
                    <tr
                      key={`${log.id}-${field}-${index}`}
                      className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/30"
                    >
                      <td className="px-3 py-2 align-top">
                        {index === 0 && (
                          <div className="flex items-center gap-2">
                            <Avatar
                              name={log.actor_name || "System"}
                              size="sm"
                            />
                            <span className="font-medium">
                              {log.actor_name || "System"}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2 align-top">
                        {index === 0 && getEntityBadge(log.entity_type)}
                      </td>

                      <td className="px-3 py-2 align-top">
                        {index === 0 && getRoleBadge(log.role_display)}
                      </td>

                      <td className="px-3 py-2 align-top">
                        {index === 0 && (
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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

                      <td className="px-3 py-2 max-w-[350px] text-slate-600 dark:text-slate-300">
                        {index === 0 && (
                          <div className="line-clamp-2">{log.description}</div>
                        )}
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap font-medium capitalize">
                        {field.replaceAll("_", " ")}
                      </td>

                      <td className="px-3 py-2 min-w-[180px] max-w-[300px]">
                        {typeof diff === "object" && diff?.old !== undefined ? (
                          <span className="text-red-600 dark:text-red-400 break-words">
                            {String(diff.old ?? "-")}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>

                      <td className="px-3 py-2 min-w-[180px] max-w-[300px]">
                        {typeof diff === "object" && diff?.new !== undefined ? (
                          <span className="font-medium text-green-600 dark:text-green-400 break-words">
                            {String(diff.new ?? "-")}
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>

                      <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                        {index === 0 && log.created_at_display}
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-900/30">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Showing {(currentPage - 1) * pageSize + 1} to{" "}
              {Math.min(currentPage * pageSize, filteredLogs.length)} of{" "}
              {filteredLogs.length} entries
            </span>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                title="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 px-2">
                Page {currentPage} of {totalPages}
              </span>

              <button
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                title="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && <LoadingOverlay />}
    </div>
  );
}
