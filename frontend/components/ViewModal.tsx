"use client";
import { X } from "@deemlol/next-icons";
import React from "react";

interface ModalProps {
  title?: string;
  onClose: () => void;
  rows: [string, string | number | boolean | null][];
}

export default function ViewModal({ title, onClose, rows }: ModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 bg-opacity-50">
      <div className="m-2 bg-white dark:bg-neutral-900 dark:border-1 dark:border-neutral-800 rounded-lg shadow-lg w-fit max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-neutral-700">
          <h2 className="text-lg font-semibold text-black dark:text-white">
            {title || "Details"}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 cursor-pointer hover:text-gray-700 dark:hover:text-white"
          >
            <X className="size-5 cursor-pointer" />
          </button>
        </div>

        <div className="text-[13px] p-4 flex flex-col w-auto">
          {rows.map(([label, value], i) => (
            <div
              key={label}
              className={
                i % 2 === 0
                  ? "bg-gray-50 dark:bg-neutral-800"
                  : "bg-white dark:bg-neutral-900"
              }
            >
              <div className="w-full px-4 py-2 grid grid-cols-[8rem_1fr] md:gap-x-4 min-w-0">
                <span className="font-bold text-black dark:text-white">
                  {label}:
                </span>
                <span className="min-w-0 break-words text-black dark:text-white">
                  {value ?? "-"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
