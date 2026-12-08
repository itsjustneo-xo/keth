"use client";

import React from "react";

export default function Avatar({
  name,
  size = "md",
  role,
}: {
  name: string;
  size?: "sm" | "md";
  role?: "assignee" | "reviewer" | "observer" | "projectManager";
}) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const colors = [
    "bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border-blue-200 dark:border-blue-800/80",
    "bg-teal-100 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300 border-teal-200 dark:border-teal-800/80",
    "bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-800/80",
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/80",
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80",
    "bg-sky-100 text-sky-700 dark:bg-sky-950/80 dark:text-sky-300 border-sky-200 dark:border-sky-800/80",
  ];

  const hash = name
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const colorClass = colors[hash % colors.length];
  const sizeClass = size === "sm" ? "w-7 h-7 text-[10px]" : "w-8 h-8 text-xs";

  return (
    <div className="relative inline-block shrink-0">
      <div
        className={`inline-flex items-center justify-center rounded-full font-bold border select-none ${sizeClass} ${colorClass}`}
      >
        {initials}
      </div>
      {role === "assignee" && (
        <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#00338d] dark:bg-blue-600 border border-white dark:border-slate-900 flex items-center justify-center shadow-sm select-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="w-2.5 h-2.5 text-white"
          >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>
      )}
      {role === "reviewer" && (
        <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-600 dark:bg-emerald-500 border border-white dark:border-slate-900 flex items-center justify-center shadow-sm select-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            className="w-2.5 h-2.5 text-white"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
      )}
      {role === "observer" && (
        <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-amber-500 dark:bg-amber-400 border border-white dark:border-slate-900 flex items-center justify-center shadow-sm select-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="w-2.5 h-2.5 text-white"
          >
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </div>
      )}
      {role === "projectManager" && (
        <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-purple-600 dark:bg-purple-500 border border-white dark:border-slate-900 flex items-center justify-center shadow-sm select-none">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="w-2.5 h-2.5 text-white"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="10" cy="7" r="4" />
            <path d="M19 8v6" />
            <path d="M16 11h6" />
          </svg>
        </div>
      )}
    </div>
  );
}
