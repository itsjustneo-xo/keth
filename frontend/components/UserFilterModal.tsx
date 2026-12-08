"use client";

import React, { useEffect, useMemo, useState } from "react";
import Select from "react-select";
import { X } from "lucide-react";
import Tooltip from "./Tooltip";
import type { AppUser } from "@/lib/types";

export type UserFilterState = {
  users: string[];
  roles: string[];
};

type UsersFilterModalProps = {
  open: boolean;
  users: AppUser[];
  appliedFilters: UserFilterState;
  onApply: (filters: UserFilterState) => void;
  onClose: () => void;
};

const USER_ROLES = ["Resource", "Project Manager", "Super Admin"];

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

export default function UsersFilterModal({
  open,
  users,
  appliedFilters,
  onApply,
  onClose,
}: UsersFilterModalProps) {
  const [filters, setFilters] = useState<UserFilterState>(appliedFilters);

  useEffect(() => {
    setFilters(appliedFilters);
  }, [appliedFilters, open]);

  const userOptions = useMemo(
    () =>
      users.map((user) => ({
        label: user.name,
        value: user.id,
      })),
    [users],
  );

  const roleOptions = useMemo(
    () =>
      USER_ROLES.map((role) => ({
        label: role,
        value: role,
      })),
    [],
  );

  const handleApply = () => {
    onApply(filters);
    onClose();
  };

  const handleReset = () => {
    const cleared: UserFilterState = {
      users: [],
      roles: [],
    };

    setFilters(cleared);
    onApply(cleared);
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 z-40 ${
          open ? "bg-black/30 backdrop-blur-[2px]" : "pointer-events-none"
        }`}
        onClick={onClose}
      />

      {/* Drawer */}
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
        {/* Header */}
        <div className="p-4 border-b border-slate-200 dark:border-gray-600">
          <div className="flex justify-between items-start">
            <h2 className="text-2xl font-semibold text-[#00338d] dark:text-white">
              User Filters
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

        {/* Body */}
        <div className="flex-1 flex flex-col gap-4 overflow-y-auto p-4">
          {/* Users */}
          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Users
            </label>

            <Select
              instanceId="user-name-filter"
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Users"
              options={userOptions}
              value={userOptions.filter((item) =>
                filters.users.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  users: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          {/* Roles */}
          <div>
            <label className="block mb-2 font-semibold text-[#00338d] dark:text-gray-200">
              Roles
            </label>

            <Select
              instanceId="user-role-filter"
              isMulti
              isClearable
              styles={selectStyles}
              placeholder="All Roles"
              options={roleOptions}
              value={roleOptions.filter((item) =>
                filters.roles.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  roles: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-5 border-t flex gap-4">
          <button
            onClick={handleReset}
            className="cursor-pointer flex-1 py-3 rounded border border-slate-400 dark:border-gray-600 bg-white dark:bg-neutral-800 text-slate-500 dark:text-gray-300 font-semibold hover:bg-slate-50 dark:hover:bg-gray-800"
          >
            Reset
          </button>

          <button
            onClick={handleApply}
            className="cursor-pointer flex-1 py-3 rounded bg-[#00338d] hover:bg-[#002266] font-semibold text-white"
          >
            Apply filters
          </button>
        </div>
      </div>
    </>
  );
}
