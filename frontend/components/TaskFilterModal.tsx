"use client";

import React, { useEffect, useMemo, useState } from "react";
import Select from "react-select";
import Tooltip from "./Tooltip";
import { X } from "lucide-react";
import type { AppUser } from "@/lib/types";
import { formatStatusLabel } from "@/lib/helpers";

export type TaskFilterState = {
  projects: string[];
  assignees: string[];
  reviewers: string[];
  statuses: string[];
  priorities: string[];
  overdue?: boolean | null;
};

type TaskFilterModalProps = {
  open: boolean;
  projects: {
    id: string;
    name: string;
  }[];
  tasks?: {
    projectId?: string | number;
    projectName?: string;
    [key: string]: any;
  }[];
  users: AppUser[];
  appliedFilters: TaskFilterState;
  onApply: (filters: TaskFilterState) => void;
  onClose: () => void;
};

const STATUS_OPTIONS = [
  "NEW",
  "IN_PROGRESS",
  "REVIEW_PENDING",
  "REVIEW_IN_PROGRESS",
  "TESTING_FAILED",
  "DEPLOYMENT_PENDING",
  "COMPLETED",
  "CLOSED",
  "ON_HOLD",
  "CANCELLED",
];

const PRIORITY_OPTIONS = ["Low", "Medium", "High", "Critical"];

const selectStyles = {
  control: (base: any) => ({
    ...base,
    minHeight: 40,
    borderRadius: 8,
    borderColor: "#D8E1F0",
    boxShadow: "none",
    backgroundColor: "var(--select-bg)",

    "&:hover": {
      borderColor: "#243E7D",
    },
  }),

  menu: (base: any) => ({
    ...base,
    backgroundColor: "var(--select-bg)",
    color: "var(--select-text)",
  }),

  option: (base: any, state: any) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "#00338d"
      : state.isFocused
        ? "rgba(0,51,141,0.15)"
        : "transparent",

    color: state.isSelected ? "#FFFFFF" : "var(--select-text)",
  }),

  singleValue: (base: any) => ({
    ...base,
    color: "var(--select-text)",
  }),

  input: (base: any) => ({
    ...base,
    color: "var(--select-text)",
  }),

  placeholder: (base: any) => ({
    ...base,
    fontSize: 14,
    color: "#8A94A6",
  }),

  multiValue: (base: any) => ({
    ...base,
    backgroundColor: "#00338d",
    borderRadius: 6,
  }),

  multiValueLabel: (base: any) => ({
    ...base,
    color: "white",
    fontSize: 12,
  }),

  multiValueRemove: (base: any) => ({
    ...base,
    color: "white",

    ":hover": {
      backgroundColor: "#002266",
      color: "white",
    },
  }),
};

export default function TaskFilterModal({
  open,
  projects,
  users,
  tasks = [],
  appliedFilters,
  onApply,
  onClose,
}: TaskFilterModalProps) {
  const [filters, setFilters] = useState<TaskFilterState>(appliedFilters);

  useEffect(() => {
    setFilters(appliedFilters);
  }, [appliedFilters, open]);

  const mapValue = (values: string[]) =>
    values.map((v) => ({
      label: v,
      value: v,
    }));

  const projectOptions = useMemo(() => {
    if (projects && projects.length > 0) {
      return projects.map((project) => ({
        label: project.name,
        value: String(project.id),
      }));
    }

    if (tasks && tasks.length > 0) {
      const uniqueProjects = new Map<string, string>();

      tasks.forEach((t: any) => {
        const idVal = t.projectId || t.project || t.project_id;
        if (idVal) {
          const idStr = String(idVal);

          const nameStr =
            t.projectName || t.project_name || `Project #${idStr}`;

          if (!uniqueProjects.has(idStr)) {
            uniqueProjects.set(idStr, nameStr);
          }
        }
      });

      return Array.from(uniqueProjects.entries()).map(([id, name]) => ({
        label: name,
        value: id,
      }));
    }

    return [];
  }, [projects, tasks]);

  const userOptions = useMemo(
    () =>
      users
        .filter((user) => {
          const normalizedRole = (user.role || "")
            .toUpperCase()
            .replace(/[\s_-]/g, "");
          return normalizedRole !== "SUPERADMIN";
        })
        .map((user) => ({
          label: user.name,
          value: user.id,
        })),
    [users],
  );

  const statusOptions = useMemo(
    () =>
      STATUS_OPTIONS.map((item) => ({
        label: formatStatusLabel(item),
        value: item,
      })),
    [],
  );

  const priorityOptions = useMemo(
    () =>
      PRIORITY_OPTIONS.map((item) => ({
        label: item,
        value: item,
      })),
    [],
  );

  const handleApply = () => {
    onApply(filters);
    onClose();
  };

  const handleReset = () => {
    const cleared: TaskFilterState = {
      projects: [],
      assignees: [],
      reviewers: [],
      statuses: [],
      priorities: [],
      overdue: null,
    };

    setFilters(cleared);
    onApply(cleared);
    onClose();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 ${
          open ? "bg-black/30 backdrop-blur-[2px]" : "pointer-events-none"
        }`}
        onClick={onClose}
      />

      <div
        className={`fixed top-15 ${open ? "right-0" : "-right-full"} z-50
p-4
h-[calc(100vh-3.75rem)]
w-full
max-w-md
bg-white
dark:bg-neutral-800
border-l
border-slate-200
dark:border-gray-600
shadow-xl
flex
flex-col
transition-all`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-gray-600">
          <div className="flex justify-between items-start">
            <h2 className="text-2xl font-semibold text-[#00338d] dark:text-white">
              Task Filters
            </h2>

            <Tooltip text="Close" classes="w-fit">
              <button
                onClick={onClose}
                className="text-slate-600 dark:text-gray-300 cursor-pointer"
              >
                <X size={24} />
              </button>
            </Tooltip>
          </div>
        </div>

        <div className="flex-1 flex flex-col gap-4 overflow-y-auto p-4">
          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Projects
            </label>

            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Projects"
              options={projectOptions}
              value={projectOptions.filter((item) =>
                filters.projects.map(String).includes(String(item.value)),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  projects: opts?.map((o) => String(o.value)) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Assignees
            </label>

            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Assignees"
              options={userOptions}
              value={userOptions.filter((item) =>
                filters.assignees.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  assignees: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Reviewers
            </label>

            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Reviewers"
              options={userOptions}
              value={userOptions.filter((item) =>
                filters.reviewers.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  reviewers: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Status
            </label>

            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Statuses"
              options={statusOptions}
              value={statusOptions.filter((item) =>
                filters.statuses.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  statuses: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Priority
            </label>

            <Select
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Priorities"
              options={priorityOptions}
              value={priorityOptions.filter((item) =>
                filters.priorities.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  priorities: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>
        </div>

        <div className="px-6 py-5 border-t flex gap-4">
          <button
            onClick={handleReset}
            className="cursor-pointer
flex-1
py-3
rounded
border
border-slate-400
dark:border-gray-600
bg-white
dark:bg-neutral-800
text-slate-500
dark:text-gray-300
font-semibold
hover:bg-slate-50
dark:hover:bg-gray-800"
          >
            Reset
          </button>

          <button
            onClick={handleApply}
            className="cursor-pointer
flex-1
py-3
rounded
bg-[#00338d]
hover:bg-[#002266]
font-semibold
text-white"
          >
            Apply filters
          </button>
        </div>
      </div>
    </>
  );
}
