"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Download, Pencil, X } from "lucide-react";
import Tooltip from "./Tooltip";
import { useRole } from "@/lib/RoleContext";

interface ProfilePopupProps {
  isOpen: boolean;
  onClose: () => void;
  onError: (error: string) => void;
}

function formatLocalDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

export default function ProfilePopup({ isOpen, onClose }: ProfilePopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const { role, currentUser } = useRole();
  const [isEditMode, setIsEditMode] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [lastLogin, setLastLogin] = useState(new Date().toISOString());

  const nameParts = currentUser.name.split(" ");
  const initialFirstName = nameParts[0] ?? "";
  const initialLastName = nameParts.slice(1).join(" ") || "-";

  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [designation, setDesignation] = useState<string>(currentUser.role);

  const [editFirstName, setEditFirstName] = useState(initialFirstName);
  const [editLastName, setEditLastName] = useState(initialLastName);
  const [editDesignation, setEditDesignation] = useState<string>(
    currentUser.role,
  );

  useEffect(() => {
    const nextNameParts = currentUser.name.split(" ");
    const nextFirstName =
      globalThis.localStorage?.getItem("first_name") ?? nextNameParts[0] ?? "";
    const nextLastName =
      globalThis.localStorage?.getItem("last_name") ??
      (nextNameParts.slice(1).join(" ") || "-");
    const nextDesignation =
      globalThis.localStorage?.getItem("designation") ?? currentUser.role;
    const nextLastLogin =
      globalThis.localStorage?.getItem("last_login") ??
      new Date().toISOString();

    setFirstName(nextFirstName);
    setLastName(nextLastName);
    setDesignation(nextDesignation);
    setLastLogin(nextLastLogin);
    setEditFirstName(nextFirstName);
    setEditLastName(nextLastName);
    setEditDesignation(nextDesignation);
  }, [currentUser]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target as Node)
      ) {
        setIsEditMode(false);
        onClose();
      }
    }

    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, onClose]);

  function cancelEdit() {
    setEditFirstName(firstName);
    setEditLastName(lastName);
    setEditDesignation(designation);
    setIsEditMode(false);
  }

  async function updateData() {
    setIsUpdating(true);

    try {
      globalThis.localStorage?.setItem("first_name", editFirstName);
      globalThis.localStorage?.setItem("last_name", editLastName);
      globalThis.localStorage?.setItem("designation", editDesignation);
      globalThis.localStorage?.setItem("last_login", new Date().toISOString());

      setFirstName(editFirstName);
      setLastName(editLastName);
      setDesignation(editDesignation);
      setLastLogin(
        globalThis.localStorage?.getItem("last_login") ??
          new Date().toISOString(),
      );
      setIsEditMode(false);
    } finally {
      setIsUpdating(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div
      ref={popupRef}
      className="fixed right-4 top-[65px] z-50 flex w-80 flex-col overflow-hidden rounded-xl border-l-[5px] border-blue-600 bg-white shadow-2xl transition-all duration-300 dark:border-blue-500 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-[13px] font-bold tracking-tight text-brand-blue dark:text-blue-400">
          Profile Details
        </h2>
        <div className="flex items-center gap-1.5">
          {!isEditMode && (
            <Tooltip text="Edit">
              <button
                onClick={() => setIsEditMode(true)}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-all hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-blue-900/30"
              >
                <Pencil className="size-3.5" />
              </button>
            </Tooltip>
          )}
          {isEditMode && (
            <>
              <Tooltip text="Save">
                <button
                  onClick={() => void updateData()}
                  disabled={isUpdating}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-green-50 text-green-600 transition-all hover:bg-green-100 disabled:opacity-50 dark:bg-green-900/30"
                >
                  <Check className="size-3.5" />
                </button>
              </Tooltip>
              <Tooltip text="Cancel">
                <button
                  onClick={cancelEdit}
                  disabled={isUpdating}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50 text-red-600 transition-all hover:bg-red-100 disabled:opacity-50 dark:bg-red-900/30"
                >
                  <X className="size-3.5" />
                </button>
              </Tooltip>
            </>
          )}
          <Tooltip text="Close">
            <button
              onClick={() => {
                if (isEditMode) cancelEdit();
                onClose();
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-400 transition-all hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </Tooltip>
        </div>
      </div>

      <div className="p-3">
        <div className="overflow-hidden rounded-lg shadow-sm">
          {[
            {
              label: "First Name:",
              value: firstName,
              editValue: editFirstName,
              setValue: setEditFirstName,
              editable: true,
            },
            {
              label: "Last Name:",
              value: lastName,
              editValue: editLastName,
              setValue: setEditLastName,
              editable: true,
            },
            { label: "Email:", value: currentUser.email, editable: false },
            { label: "Current Role:", value: role, editable: false },
            {
              label: "Designation:",
              value: designation,
              editValue: editDesignation,
              setValue: setEditDesignation,
              editable: true,
            },
            {
              label: "Last Login:",
              value: formatLocalDateTime(lastLogin),
              editable: false,
            },
          ].map((field, index) => (
            <div
              key={field.label}
              className={`flex items-center justify-between gap-2 px-3 py-1.5 transition-colors ${
                index % 2 === 0
                  ? "bg-white dark:bg-slate-900"
                  : "bg-slate-50/40 dark:bg-slate-800/20"
              }`}
            >
              <p className="shrink-0 text-[13px] font-bold text-slate-700 dark:text-slate-300">
                {field.label}
              </p>

              {isEditMode && field.editable ? (
                <input
                  type="text"
                  value={field.editValue || ""}
                  onChange={(event) => field.setValue?.(event.target.value)}
                  className="w-3/5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-[11px] text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  disabled={isUpdating}
                />
              ) : (
                <p className="truncate pl-2 text-right text-[13px] font-medium text-slate-700 dark:text-slate-200">
                  {field.value ?? "-"}
                </p>
              )}
            </div>
          ))}
        </div>

        {role?.toLowerCase() !== "super admin" && (
          <div className="mt-1 border-t border-slate-100 pt-2 dark:border-slate-800">
            <Link
              href={`/docs/KETH Technical User Guide (${role}).pdf`}
              target="_blank"
              className="flex items-center justify-center gap-2 rounded-md bg-blue-100/70 py-1.5 text-[10px] font-bold text-blue-600 transition-all dark:bg-blue-900/30 dark:text-blue-400"
            >
              <Download className="size-3" />
              <span>Download documentation</span>
            </Link>
          </div>
        )}

        <div className="mt-1 border-t border-slate-100 pt-2 dark:border-slate-800">
          <Link
            href="/dashboard"
            className="flex items-center justify-center rounded-md bg-blue-100/70 py-1.5 text-[10px] font-bold text-blue-600 transition-all dark:bg-blue-900/30 dark:text-blue-400"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>

      {isUpdating && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-white/60 dark:bg-slate-900/60">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
        </div>
      )}
    </div>
  );
}
