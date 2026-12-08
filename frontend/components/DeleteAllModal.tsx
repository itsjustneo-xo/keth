import React from "react";
import { X } from "lucide-react";

type DeleteAllModalProps = {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
  selected?: boolean;
};

const DeleteAllModal: React.FC<DeleteAllModalProps> = ({
  show,
  onClose,
  onConfirm,
  selected = false,
}) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="relative w-[500px] max-w-full rounded-lg shadow-lg bg-white dark:bg-neutral-900 border border-gray-300 dark:border-neutral-700 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
            Delete all {selected ? "selected " : ""} findings
          </h2>
          <X
            size={18}
            className="text-gray-500 dark:text-gray-300 cursor-pointer"
            onClick={onClose}
          />
        </div>

        {/* Message */}
        <p className="text-sm text-gray-700 dark:text-gray-300 mb-6">
          Are you sure you want to delete all {selected ? "selected " : ""}{" "}
          findings? This action is irreversible and all data will be permanently
          removed.
        </p>

        {/* Action Buttons */}
        <div className="flex justify-end gap-4">
          <button
            onClick={onClose}
            className="cursor-pointer px-4 py-2 bg-gray-300 dark:bg-gray-700 text-gray-800 dark:text-white rounded text-sm"
          >
            No
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="cursor-pointer px-4 py-2 bg-red-600 text-white rounded text-sm"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteAllModal;
