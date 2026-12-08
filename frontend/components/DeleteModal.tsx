"use client";
import { X, Trash2 } from "lucide-react";

interface DeleteModalProps {
  isDeleteModalOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  message?: string;
}

const DeleteModal: React.FC<DeleteModalProps> = ({
  isDeleteModalOpen,
  onClose,
  onConfirm,
  message = "Are you sure you want to delete this item?",
}) => {
  if (!isDeleteModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E293B] w-full max-w-[420px] mx-4 overflow-hidden flex flex-col shadow-2xl rounded-2xl">
        <div className="bg-blue-50 dark:bg-blue-900/20 px-5 py-4 border-b border-blue-100 dark:border-blue-900 flex items-center justify-between">
          <h3 className="text-[13px] font-bold text-brand-blue dark:text-blue-400">
            Are you sure ?
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
            {message}
          </p>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-1.5 text-[12px] font-bold rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:-translate-y-0.5 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="px-8 py-1.5 text-[12px] font-bold rounded-md bg-red-600 hover:-translate-y-0.5 text-white transition-all cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteModal;
