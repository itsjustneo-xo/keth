"use client";

import { useEffect, useState, use } from "react";
import { useParams, useRouter } from "next/navigation";
import Breadcrumbs from "@/components/Breadcrumbs";
import { callBackend } from "@/lib/helpers";
import Avatar from "@/components/Avatar";
import LoadingOverlay from "@/components/LoadingOverlay";
import { History, ArrowLeft } from "lucide-react";

interface ActivityLogItem {
  id: number;
  actor_name: string;
  description: string;
  changes: Record<string, any>;
  created_at_display: string;
}

export default function ProjectLogsPage() {
  const router = useRouter();
  const params = useParams();

  // ✅ Safely grabs either [id] or [projectId] from the URL path
  const projectId = params?.id || params?.projectId;

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [projectName, setProjectName] = useState("");

  useEffect(() => {
    if (!projectId) return;

    async function loadData() {
      try {
        setLoading(true);

        // 1. Fetch project details
        const { data: projectData } = await callBackend(
          `projects/${projectId}/`,
        );
        if (projectData?.status) {
          setProjectName(
            (projectData.data as any).name || `Project #${projectId}`,
          );
        }

        // 2. Safely extract array from logs endpoint
        const { data: logsData } = await callBackend(
          `projects/${projectId}/logs/`,
        );

        if (logsData?.status) {
          const payload = logsData.data as any;

          // ✅ Safely checks if payload is an Array, or nested under .results (Django pagination)
          if (Array.isArray(payload)) {
            setLogs(payload);
          } else if (payload && Array.isArray(payload.results)) {
            setLogs(payload.results);
          } else {
            setLogs([]);
          }
        } else {
          setLogs([]);
        }
      } catch (err) {
        console.error("Failed to load project logs:", err);
        setLogs([]);
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, [projectId]);

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Projects", href: "/projects" },
          { label: projectName || "Project", href: `/projects/${projectId}` },
          { label: "Activity Logs" },
        ]}
      />

      {/* Header Bar */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-600 dark:text-slate-300"
            title="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              <History className="h-5 w-5 text-[#00338d] dark:text-blue-400" />
              Activity Logs
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing all recorded changes and events for{" "}
              <strong>{projectName || `Project #${projectId}`}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Timeline Feed */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        {!Array.isArray(logs) || logs.length === 0 ? (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500 text-sm">
            No activity logs recorded for this project yet.
          </div>
        ) : (
          <div className="relative border-l border-slate-200 dark:border-slate-800 ml-4 space-y-6">
            {logs.map((log) => (
              <div key={log.id} className="relative pl-6">
                {/* Timeline dot */}
                <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-[#00338d] dark:bg-blue-500 ring-4 ring-white dark:ring-slate-900" />

                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Avatar name={log.actor_name} size="sm" />
                    <span className="font-semibold text-sm">
                      {log.actor_name}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 text-sm">
                      {log.description}
                    </span>
                  </div>

                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                    {log.created_at_display}
                  </span>

                  {/* Optional Diff Breakdown */}
                  {log.changes && Object.keys(log.changes).length > 0 && (
                    <div className="mt-2 bg-slate-50 dark:bg-slate-950/60 rounded-lg p-2.5 border border-slate-200/60 dark:border-slate-800/80 text-xs space-y-1 w-fit">
                      {Object.entries(log.changes).map(
                        ([field, diff]: [string, any]) => (
                          <div key={field} className="flex items-center gap-2">
                            <span className="font-semibold text-slate-500 dark:text-slate-400 capitalize">
                              {field}:
                            </span>
                            {diff &&
                            typeof diff === "object" &&
                            "old" in diff ? (
                              <>
                                <span className="line-through text-red-500">
                                  {String(diff.old || "None")}
                                </span>
                                <span>➔</span>
                                <span className="text-green-600 dark:text-green-400 font-semibold">
                                  {String(diff.new || "None")}
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-700 dark:text-slate-300">
                                {String(diff)}
                              </span>
                            )}
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {loading && <LoadingOverlay />}
    </div>
  );
}
