"use client";
import React from "react";
import ReactDOM from "react-dom";

interface ConfirmationModalProps {
  isOpen: boolean;
  heading: string;
  statement: string;
  confirmText?: string;
  cancelText?: string;
  onClose: (confirmed: boolean) => void;
  confirmColor?: "red" | "green";
}

export default function ConfirmationModal({
  isOpen,
  heading,
  statement,
  confirmText = "Block",
  cancelText = "Cancel",
  onClose,
  confirmColor = "red",
}: ConfirmationModalProps) {
  if (!isOpen) return null;

  const confirmClasses =
    confirmColor === "green"
      ? "bg-green-600 hover:bg-green-700"
      : "bg-red-600 hover:bg-red-700";

  return ReactDOM.createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/80 bg-opacity-50 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl w-full max-w-sm p-6 mx-4">
        <div className="text-center">
          <h1 className="text-lg font-medium text-black dark:text-white mb-4">
            {heading}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-8 leading-relaxed px-2">
            {statement}
          </p>
        </div>
        
        <div className="flex gap-3">
          <button
            onClick={() => onClose(false)}
            className="flex-1 px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-full hover:bg-gray-200 cursor-pointer transition-colors"
          >
            {cancelText}
          </button>
          <button 
            onClick={() => onClose(true)} 
            className={`flex-1 px-6 py-2 text-sm font-medium text-white rounded-full cursor-pointer transition-colors ${confirmClasses}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}