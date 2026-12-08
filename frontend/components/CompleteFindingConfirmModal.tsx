import React from "react";
import { X, TriangleAlert } from "lucide-react";

interface Props {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const CompleteFindingConfirmModal: React.FC<Props> = ({ show, onClose, onConfirm }) => {
  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E293B] w-full max-w-[420px] mx-4 overflow-hidden flex flex-col shadow-2xl rounded-2xl">
        <div className="bg-blue-50 dark:bg-blue-900/40 px-5 py-4 border-b border-blue-100 dark:border-blue-800 flex items-center justify-between">
          <h3 className="text-[13px] font-bold text-[#00338D] dark:text-blue-400">
            Complete finding review
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div className="flex items-start gap-3 rounded-xl px-4 py-3">
            <p className="text-[13px] text-slate-700 dark:text-slate-300">
              Are you sure you want to complete finding review?
            </p>
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button" onClick={onClose}
              className="px-4 py-1.5 text-[13px] hover:-translate-y-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button" onClick={onConfirm}
              className="bg-submit-btn hover:-translate-y-0.5 flex gap-2 items-center text-white px-4 py-1.5 rounded-lg text-[13px] transition-all shadow-lg cursor-pointer"
            >
              Yes, do it!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CompleteFindingConfirmModal;