"use client";

import { X } from "lucide-react";

type BulkDeleteUsersModalProps = {
  show: boolean;
  count: number;
  onClose: () => void;
  onConfirm: () => void;
};

const BulkDeleteUsersModal: React.FC<BulkDeleteUsersModalProps> = ({
  show,
  count,
  onClose,
  onConfirm,
}) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="relative w-[500px] max-w-full rounded-lg shadow-lg bg-white border border-gray-300 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">
            Delete Selected Items
          </h2>

          <X
            size={18}
            className="cursor-pointer text-gray-500"
            onClick={onClose}
          />
        </div>

        <p className="text-sm text-gray-700 mb-6">
          Are you sure you want to delete{" "}
          <span className="font-semibold">{count}</span> item?
          This action cannot be undone.
        </p>

        <div className="flex justify-end gap-4">
          <button
            onClick={onClose}
            className="cursor-pointer px-4 py-2 bg-gray-300 text-gray-800 rounded text-sm"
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

export default BulkDeleteUsersModal;