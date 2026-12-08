import React from "react";
import { Save, X } from "lucide-react";

interface Props {
  show: boolean;
  status: string;
  comment: string;
  setComment: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

const CommentModal: React.FC<Props> = ({ show, status, comment, setComment, onClose, onSubmit }) => {
  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E293B] w-full max-w-[500px] mx-4 overflow-hidden flex flex-col shadow-2xl rounded-2xl">
        <div className="bg-blue-50 dark:bg-blue-900/40 px-5 py-4 border-b border-blue-100 dark:border-blue-800 flex items-center justify-between">
          <h3 className="text-[13px] font-bold text-[#00338D] dark:text-blue-400">
            Please provide comments
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-bold text-slate-700 dark:text-slate-300 tracking-tight block">
              Your response
            </label>
            <div className="inline-flex items-center ml-3 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-[#334155] text-[13px] font-medium text-slate-700 dark:text-slate-200">
              {status ? status.charAt(0).toUpperCase() + status.slice(1) : "No response selected"}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[13px] font-bold text-slate-700 dark:text-slate-300 tracking-tight block">
              Comments
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Please provide your comments..."
              rows={3}
              className="w-full px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-[13px] text-slate-800 dark:text-slate-100 placeholder-slate-400 bg-white dark:bg-[#1E293B] focus:outline-none focus:border-[#00338D] dark:focus:border-blue-400 transition-all resize-none"
            />
          </div>
          <div className="bg-[#EFF6FF] dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl px-4 py-3">
            <p className="text-[11px] text-[#00338D] dark:text-blue-300 leading-relaxed">
              <span className="font-bold">Note: </span>
              For findings where Residual Risk has not yet been selected, Residual Risk will be populated with Overall Risk. Once bulk update is complete, please review Residual Risk column to determine if changes are required.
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
              type="button" onClick={onSubmit}
              className="bg-submit-btn hover:-translate-y-0.5 flex gap-2 items-center text-white px-4 py-1.5 rounded-lg text-[13px] transition-all shadow-lg cursor-pointer"
            >
              <Save className="size-4"/>
              Submit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CommentModal;